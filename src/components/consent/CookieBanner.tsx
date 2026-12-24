"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Cta, Outline } from "@/components/ui/Button";
import { onConsentOpen, saveConsent, useConsent } from "@/lib/consent/client";

import s from "./CookieBanner.module.css";

/**
 * Asks once whether first-party analytics may run, and comes back when "Cookie
 * settings" is pressed.
 *
 * Not a modal: the shop stays usable while it is up, and nothing optional runs until
 * it is answered. The two answers carry equal weight, so saying no is as easy as
 * saying yes.
 */
export function CookieBanner() {
  // Undefined until the browser has been read: rendering a guess on the server would
  // flash the banner at everyone who has already answered.
  const consent = useConsent();
  const [reopened, setReopened] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => onConsentOpen(() => setReopened(true)), []);

  // Only a deliberate reopen moves focus. On first arrival the banner waits rather
  // than pulling a screen reader away from the page.
  useEffect(() => {
    if (reopened) heading.current?.focus();
  }, [reopened]);

  if (consent === undefined || (consent && !reopened)) return null;

  function answer(analytics: boolean) {
    saveConsent(analytics);
    setReopened(false);
  }

  return (
    <section className={s.banner} data-theme="ink" aria-labelledby="cookie-banner-heading">
      <h2 id="cookie-banner-heading" ref={heading} tabIndex={-1} className={s.heading}>
        Cookies on Șèdá
      </h2>
      <p className={s.copy}>
        We keep what the shop needs to work, like your bag. With your permission we also count
        visits with our own analytics to learn what people look at. No advertising trackers, and
        nothing is sold. <Link href="/cookies">Cookie policy</Link>
      </p>
      {consent && (
        <p className={s.status}>
          Analytics are {consent.analytics ? "on" : "off"} for this browser.
        </p>
      )}
      <div className={s.actions}>
        <Cta tone="cream" className={s.button} onClick={() => answer(true)}>
          Allow analytics
        </Cta>
        <Outline tone="cream" className={s.button} onClick={() => answer(false)}>
          Essential only
        </Outline>
      </div>
    </section>
  );
}
