"use server";

import { headers } from "next/headers";

import { sql } from "@/lib/db";

export type NewsletterState =
  { status: "idle" } | { status: "joined" } | { status: "error"; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Which form a signup came from. Anything else is recorded as the footer's. */
const SOURCES = new Set(["footer", "popup"]);

/** Signups across the whole shop in an hour before the form stops taking them. A
 * launch day might bring a few dozen; a script brings thousands, and every row is
 * storage on the free database. */
const HOURLY_CEILING = 300;

export async function joinNewsletter(
  _previous: NewsletterState,
  formData: FormData,
): Promise<NewsletterState> {
  // Bots fill every field they find; a human never sees this one.
  // Named so no browser autofills it (a "website" or "company" field can be).
  if (String(formData.get("seda_hp") ?? "").length > 0) {
    console.warn("[newsletter] hidden field filled; not added");
    return { status: "joined" };
  }

  const email = String(formData.get("email") ?? "")
    .trim()
    .slice(0, 254);
  if (!EMAIL.test(email)) {
    return { status: "error", message: "That email address does not look right." };
  }

  if (!sql) {
    return { status: "error", message: "Signups are closed for the moment. Try again soon." };
  }

  try {
    const [recent] = await sql<{ count: string }[]>`
      select count(*) from newsletter_subscribers
      where subscribed_at >= now() - interval '1 hour'
    `;
    if (Number(recent?.count ?? 0) >= HOURLY_CEILING) {
      return { status: "error", message: "Signups are busy right now. Try again in a while." };
    }

    const head = await headers();
    const given = String(formData.get("source") ?? "");
    const source = SOURCES.has(given) ? given : "footer";
    // A second signup from the same address is a no-op, and one that had left the
    // list has now asked to rejoin it.
    await sql`
      insert into newsletter_subscribers (email, source, country)
      values (${email}, ${source}, ${head.get("x-vercel-ip-country")})
      on conflict ((lower(email))) do update set unsubscribed_at = null
    `;
    return { status: "joined" };
  } catch (error) {
    console.error("[newsletter] signup failed", error);
    return { status: "error", message: "We could not add you just now. Try again in a moment." };
  }
}
