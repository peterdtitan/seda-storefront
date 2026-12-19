import "server-only";

import { shell } from "@/lib/email/layout";
import { isDevelopment, isEmailConfigured, sendEmail } from "@/lib/email/send";

import { writeDevLink } from "./devLinks";

export { isEmailConfigured };

/**
 * The address the email actually carries: a page with a button, not the callback.
 *
 * Business mail filters (Microsoft Defender's Safe Links, Mimecast, Proofpoint) open
 * every link in an incoming message to scan it. Opening the callback spends the
 * single-use token, so the person's own click a minute later fails as "already used"
 * — and it only ever happens to people on company email, never on Gmail. A scanner
 * fetches the page but does not press the button on it, so the token survives.
 *
 * Same origin as the callback, so it works on whichever hostname sign-in started from.
 */
export function confirmUrl(callbackUrl: string): string {
  const callback = new URL(callbackUrl);
  return `${callback.origin}/admin/sign-in/confirm${callback.search}`;
}

export async function sendMagicLink(input: { email: string; url: string; expiresMinutes: number }) {
  input = { ...input, url: confirmUrl(input.url) };

  // Without a provider the link goes to the terminal and to .dev-magic-links.json,
  // which /admin/sign-in/dev reads. Local development should not need a mail provider.
  if (!isEmailConfigured && isDevelopment) {
    writeDevLink({ email: input.email, url: input.url });
    console.info(
      `\n[auth] No RESEND_API_KEY, so nothing was emailed.\n[auth] Link for ${input.email}:\n${input.url}\n[auth] Or open http://localhost:3000/admin/sign-in/dev\n`,
    );
    return;
  }

  const html = shell({
    heading: "Sign in to the Șèdá admin",
    body:
      `<p style="margin:0 0 12px;">Use the button below to sign in. The link works once and expires in ${input.expiresMinutes} minutes.</p>` +
      `<p style="margin:0;">If you did not ask to sign in, ignore this email. Nothing happens until the link is opened.</p>`,
    action: { href: input.url, label: "Sign in" },
  });

  await sendEmail({
    to: input.email,
    subject: "Sign in to the Șèdá admin",
    html,
    text: [
      "Sign in to the Șèdá admin",
      "",
      input.url,
      "",
      `The link works once and expires in ${input.expiresMinutes} minutes.`,
      "If you did not ask to sign in, ignore this email.",
    ].join("\n"),
  });
}
