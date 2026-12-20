"use server";

import { after } from "next/server";
import { headers } from "next/headers";

import { escapeHtml, shell } from "@/lib/email/layout";
import { isEmailConfigured, sendEmail } from "@/lib/email/send";
import { STUDIO } from "@/lib/studio";

import { sql } from "@/lib/analytics/db";

/** From one address in an hour. A follow-up ("forgot to say my size") is normal; a
 * fourth is someone or something leaning on the button. */
const PER_SENDER_HOURLY = 3;
/** From everyone in an hour, so a script cannot fill the free database. */
const HOURLY_CEILING = 60;

/** Tells the studio a message is waiting, with Reply going straight to the customer.
 * The inbox in the admin is the record; this is the nudge to go and look. */
async function notifyStudio(input: { name: string; email: string; message: string }) {
  if (!isEmailConfigured) return;
  const name = escapeHtml(input.name);
  const body = escapeHtml(input.message).replace(/\n/g, "<br>");
  try {
    await sendEmail({
      to: STUDIO.email,
      replyTo: input.email,
      subject: `New message from ${input.name.replace(/[\r\n]+/g, " ").slice(0, 60)}`,
      html: shell({
        heading: "A message through the site",
        body:
          `<p style="margin:0 0 12px;"><strong>${name}</strong> &lt;${escapeHtml(input.email)}&gt; wrote:</p>` +
          `<p style="margin:0;">${body}</p>`,
        footnote:
          "Reply to this email to answer them directly. Mark it answered under Messages in the admin.",
      }),
      text: `${input.name} <${input.email}> wrote:\n\n${input.message}\n\nReply to this email to answer them.`,
    });
  } catch (error) {
    console.error("[contact] studio notification failed", error);
  }
}

export type ContactState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string; fields?: Record<string, string> };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function submitContactRequest(
  _previous: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const name = String(formData.get("name") ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim();
  const email = String(formData.get("email") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  // Bots fill every field they find; a human never sees this one. It used to be
  // called "company", which browsers autofill from a saved address card, so real
  // customers tripped it and their messages were thrown away while the page said
  // "thank you". Now a tripped trap is still saved, filed as spam, and not emailed:
  // a person can find it under Messages → Recently closed; nothing is lost.
  const trapped =
    String(formData.get("seda_hp") ?? "").length > 0 ||
    String(formData.get("company") ?? "").length > 0;

  const fields = { name, email, message };

  if (name.length < 1 || name.length > 120) {
    return { status: "error", message: "Tell us your name.", fields };
  }
  if (!EMAIL.test(email) || email.length > 254) {
    return { status: "error", message: "That email address does not look right.", fields };
  }
  if (message.length < 1 || message.length > 4000) {
    return {
      status: "error",
      message: message.length ? "That message is too long." : "Add a message.",
      fields,
    };
  }

  // Unlike analytics, a dropped message is a person who thinks they reached us and
  // did not. Say so rather than showing a false confirmation.
  if (!sql) {
    return {
      status: "error",
      message: `We could not send that. Email ${STUDIO.email} and we will reply.`,
      fields,
    };
  }

  try {
    const [load] = await sql<{ sender: string; everyone: string }[]>`
      select count(*) filter (where lower(email) = lower(${email})) as sender,
             count(*) as everyone
      from contact_requests
      where received_at >= now() - interval '1 hour'
    `;
    if (Number(load?.sender ?? 0) >= PER_SENDER_HOURLY) {
      return {
        status: "error",
        message: "We already have your messages and will reply soon. Email us if it is urgent.",
        fields,
      };
    }
    if (Number(load?.everyone ?? 0) >= HOURLY_CEILING) {
      return {
        status: "error",
        message: `We are getting a lot of messages right now. Email ${STUDIO.email} and we will reply.`,
        fields,
      };
    }

    const head = await headers();
    await sql`
      insert into contact_requests (name, email, message, status, country, user_agent)
      values (
        ${name},
        ${email},
        ${message},
        ${trapped ? "spam" : "new"},
        ${head.get("x-vercel-ip-country")},
        ${head.get("user-agent")?.slice(0, 512) ?? null}
      )
    `;
    if (trapped) {
      console.warn("[contact] hidden field filled; saved as spam", { email });
      return { status: "sent" };
    }
    // After the response: the shopper should not wait on a mail provider.
    after(() => notifyStudio({ name, email, message }));
    return { status: "sent" };
  } catch (error) {
    console.error("[contact] insert failed", error);
    return {
      status: "error",
      message: `We could not send that. Email ${STUDIO.email} and we will reply.`,
      fields,
    };
  }
}
