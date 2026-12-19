"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Cta } from "@/components/ui/Button";
import { joinNewsletter, type NewsletterState } from "@/lib/newsletter/actions";

import s from "./Footer.module.css";

function Join() {
  const { pending } = useFormStatus();
  return (
    <Cta tone="cream" type="submit" className={s.join} disabled={pending}>
      {pending ? "Joining…" : "Join"}
    </Cta>
  );
}

export function NewsletterForm() {
  const [state, action] = useActionState<NewsletterState, FormData>(joinNewsletter, {
    status: "idle",
  });

  return (
    <>
      {state.status === "joined" ? (
        <p className={s.signupDone} role="status">
          You are on the list. New drops reach you first.
        </p>
      ) : (
        <form action={action} className={s.signup} aria-labelledby="newsletter-heading">
          <label className="seda-visually-hidden" htmlFor="newsletter-email">
            Email address
          </label>
          <input
            id="newsletter-email"
            className={s.input}
            type="email"
            name="email"
            placeholder="your@email.com"
            autoComplete="email"
            maxLength={254}
            required
            aria-invalid={state.status === "error" || undefined}
            aria-describedby={state.status === "error" ? "newsletter-error" : undefined}
          />
          <div className={s.honeypot} aria-hidden="true">
            <label htmlFor="newsletter-website">Website</label>
            <input id="newsletter-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <Join />
        </form>
      )}
      {state.status === "error" && (
        <p id="newsletter-error" className={s.signupError} role="alert">
          {state.message}
        </p>
      )}
    </>
  );
}
