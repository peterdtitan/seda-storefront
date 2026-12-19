import "server-only";

import { Resend } from "resend";

const apiKey = process.env.RESEND_API_KEY ?? "";
const from = process.env.EMAIL_FROM || "Șèdá <onboarding@resend.dev>";

export const isEmailConfigured = apiKey.length > 0;
export const isDevelopment = process.env.NODE_ENV !== "production";

/**
 * Resend's shared test sender. It only delivers to the address that owns the Resend
 * account, and refuses everyone else — so with it, the developer's own sign-in link
 * arrives and every other staff member, and every customer, gets nothing. That is
 * the one failure that looks fine from the developer's chair.
 */
export const isSandboxSender = /@resend\.dev>?\s*$/i.test(from);

if (!isDevelopment && isEmailConfigured && isSandboxSender) {
  console.error(
    "[email] EMAIL_FROM is unset or on resend.dev. Resend only delivers that to the account owner: staff sign-in links and customer emails to anyone else will be refused. Set EMAIL_FROM to an address on a domain verified in Resend.",
  );
}

/**
 * What Resend accepts: `Name <address@domain>` or a bare `address@domain`. A display
 * name on its own ("Piece of Seda") reads as plausible in an env file and is refused
 * by Resend with a 422, which Auth.js then reports to the person signing in as a
 * bare "Configuration" error. Checked here so the log names the actual problem.
 */
const ADDRESS = String.raw`[^\s<>@"]+@[^\s<>@"]+\.[^\s<>@"]+`;
const SENDER = new RegExp(String.raw`^(?:[^<>]*<\s*${ADDRESS}\s*>|${ADDRESS})$`);

export const isValidSender = SENDER.test(from.trim());

const INVALID_SENDER = `EMAIL_FROM is "${from}", which has no email address in it. Set it to a name and an address on a domain verified in Resend, e.g. "Piece of Seda <hello@pieceofseda.com>".`;

if (isEmailConfigured && !isValidSender) console.error(`[email] ${INVALID_SENDER}`);

const resend = isEmailConfigured ? new Resend(apiKey) : null;

export type Sent = { providerId: string };

/**
 * One way out for every email the app sends.
 *
 * Without a key in development nothing is sent and the caller is told so plainly:
 * a swallowed send looks identical to a lost email. In production a missing key
 * throws instead, because the alternative is a customer silently never hearing back.
 */
export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Where a reply goes, when it should not come back to the shop's sender. */
  replyTo?: string;
}): Promise<Sent> {
  if (!resend) {
    if (!isDevelopment) {
      throw new Error("RESEND_API_KEY is not set, so no email can be sent.");
    }
    console.info(`\n[email] would send to ${input.to}: ${input.subject}\n`);
    return { providerId: "dev:console" };
  }

  if (!isValidSender) throw new Error(INVALID_SENDER);

  const { data, error } = await resend.emails.send({
    from,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    ...(input.replyTo ? { replyTo: input.replyTo } : {}),
  });

  if (error) throw new Error(`Resend refused it: ${error.message}`);
  return { providerId: data?.id ?? "unknown" };
}
