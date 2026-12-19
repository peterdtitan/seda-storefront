import type { Metadata } from "next";
import Link from "next/link";

import s from "../signin.module.css";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

/** The only parameters Auth.js puts on an email callback. Anything else is dropped
 * rather than forwarded, so this page cannot be used to carry arbitrary input on. */
const CARRIED = ["token", "email", "callbackUrl"] as const;

/**
 * Where the sign-in email lands.
 *
 * Reading this page spends nothing. The token is only claimed when the button is
 * pressed, which an email security scanner fetching the link never does. See
 * confirmUrl in src/lib/auth/email.ts.
 *
 * The button is a plain <a> on purpose. next/link prefetches what it points at, and
 * prefetching the callback would spend the token exactly as the scanner used to.
 */
export default async function ConfirmSignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  const carried = new URLSearchParams();
  for (const key of CARRIED) {
    const value = params[key];
    if (typeof value === "string" && value) carried.set(key, value);
  }

  const complete = carried.has("token") && carried.has("email");
  const email = carried.get("email");

  return (
    <main className={s.page}>
      <div className={s.card}>
        <span className={s.mark}>ȘÈDÁ</span>
        <h1 className={s.title}>Sign in</h1>

        {complete ? (
          <>
            <p className={s.lede}>
              {email ? (
                <>
                  Signing in as <strong>{email}</strong>.
                </>
              ) : (
                "One more step."
              )}
            </p>
            <a href={`/api/auth/callback/resend?${carried}`} className={s.submit}>
              Continue to the admin
            </a>
            <p className={s.note}>
              The link works once. If you did not ask to sign in, close this page — nothing happens
              until the button is pressed.
            </p>
          </>
        ) : (
          <>
            <p className={s.error} role="alert">
              This link is incomplete. It may have been cut short when it was copied.
            </p>
            <Link href="/admin/sign-in" className={s.back}>
              Ask for a fresh link
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
