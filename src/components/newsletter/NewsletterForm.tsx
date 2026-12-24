"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, type Ref } from "react";
import { useFormStatus } from "react-dom";

import { Cta } from "@/components/ui/Button";
import { joinNewsletter, type NewsletterState } from "@/lib/newsletter/actions";
import { markJoined } from "@/lib/newsletter/prompt";

import s from "./NewsletterForm.module.css";

export type NewsletterSource = "footer" | "popup";

function Join({ tone }: { tone: "cream" | "oxblood" }) {
  const { pending } = useFormStatus();
  return (
    <Cta tone={tone} type="submit" className={s.join} disabled={pending}>
      {pending ? "Joining…" : "Join"}
    </Cta>
  );
}

/**
 * The signup form, shared by the footer and the popup.
 *
 * The line under it is the consent the privacy notice relies on: what they will get,
 * that they can leave, and where the details are. Keep it next to the button.
 */
export function NewsletterForm({
  source,
  labelledBy,
  inputRef,
}: {
  source: NewsletterSource;
  /** The heading that names the form. */
  labelledBy: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const [state, action] = useActionState<NewsletterState, FormData>(joinNewsletter, {
    status: "idle",
  });
  const id = useId();
  const tone = source === "footer" ? "inverse" : "page";

  useEffect(() => {
    if (state.status === "joined") markJoined();
  }, [state.status]);

  if (state.status === "joined") {
    return (
      <p className={`${s.done} ${s[tone]}`} role="status">
        You are on the list. New drops reach you first.
      </p>
    );
  }

  return (
    <div className={s[tone]}>
      <form action={action} className={s.signup} aria-labelledby={labelledBy}>
        <input type="hidden" name="source" value={source} />
        <label className="seda-visually-hidden" htmlFor={`${id}-email`}>
          Email address
        </label>
        <input
          ref={inputRef}
          id={`${id}-email`}
          className={s.input}
          type="email"
          name="email"
          placeholder="your@email.com"
          autoComplete="email"
          maxLength={254}
          required
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={`${id}-consent${state.status === "error" ? ` ${id}-error` : ""}`}
        />
        <div className={s.honeypot} aria-hidden="true">
          <label htmlFor={`${id}-hp`}>Leave this empty</label>
          <input id={`${id}-hp`} name="seda_hp" tabIndex={-1} autoComplete="off" />
        </div>
        <Join tone={source === "footer" ? "cream" : "oxblood"} />
      </form>
      {state.status === "error" && (
        <p id={`${id}-error`} className={s.error} role="alert">
          {state.message}
        </p>
      )}
      <p id={`${id}-consent`} className={s.consent}>
        New drops and studio news by email, a few times a season. Unsubscribe any time. See our{" "}
        <Link href="/privacy">privacy notice</Link>.
      </p>
    </div>
  );
}
