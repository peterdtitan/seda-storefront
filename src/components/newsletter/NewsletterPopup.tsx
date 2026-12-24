"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Display, Eyebrow } from "@/components/ui/Text";
import { useConsent } from "@/lib/consent/client";
import { markShown, mayPrompt } from "@/lib/newsletter/prompt";

import { NewsletterForm } from "./NewsletterForm";
import s from "./NewsletterPopup.module.css";

/** Time on the site before it asks: long enough to have looked at something. */
const DELAY_MS = 12_000;
/** How often to look again while another dialog (the menu, a lookbook image) is open. */
const RETRY_MS = 4_000;

/** Never in the middle of buying something. */
function quietHere(path: string) {
  return path.startsWith("/bag") || path.startsWith("/checkout");
}

/**
 * The newsletter invitation. How often it appears is decided in lib/newsletter/prompt;
 * this waits for the cookie banner to be answered first, so a new visitor never gets
 * two things over the page at once.
 */
export function NewsletterPopup() {
  const pathname = usePathname();
  const answered = Boolean(useConsent());
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [due, setDue] = useState(false);
  const [retry, setRetry] = useState(0);
  // Refs, not state: Strict Mode runs effects twice in development, and mayPrompt
  // marks the session as decided the first time it is asked.
  const eligible = useRef<boolean | null>(null);
  const shown = useRef(false);

  // The clock starts once the banner is out of the way.
  useEffect(() => {
    if (!answered) return;
    eligible.current ??= mayPrompt();
    if (!eligible.current) return;
    const timer = setTimeout(() => setDue(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, [answered]);

  // Due while on the bag or checkout: it waits until they have moved on. Due while
  // another dialog is open: it waits for that to close.
  useEffect(() => {
    const el = dialog.current;
    if (!due || shown.current || !el || quietHere(pathname)) return;
    if (document.querySelector("dialog[open]")) {
      const timer = setTimeout(() => setRetry((n) => n + 1), RETRY_MS);
      return () => clearTimeout(timer);
    }
    shown.current = true;
    el.showModal();
    markShown();
    input.current?.focus();
  }, [due, pathname, retry]);

  function close() {
    dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-labelledby="newsletter-popup-heading"
      // A click on the backdrop lands on the dialog element itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className={s.body}>
        <button type="button" className={s.close} onClick={close} aria-label="Close">
          <span aria-hidden="true">×</span>
        </button>
        <Eyebrow>Newsletter</Eyebrow>
        <Display as="h2" id="newsletter-popup-heading" className={s.title}>
          First to the drop
        </Display>
        <p className={s.lead}>
          New pieces, restocks and notes from the studio, before anyone else sees them.
        </p>
        <NewsletterForm source="popup" labelledBy="newsletter-popup-heading" inputRef={input} />
      </div>
    </dialog>
  );
}
