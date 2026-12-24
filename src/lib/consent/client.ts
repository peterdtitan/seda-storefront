"use client";

/**
 * The visitor's cookie choice, in the browser.
 *
 * Analytics rest on the visitor's consent (the lawful basis the privacy notice gives
 * under Nigeria's Data Protection Act), so nothing that tells one visitor from another
 * is stored or sent until they say yes. The
 * bag cookie and this record itself are essential: the shop cannot work, or
 * remember the answer, without them.
 *
 * Kept in localStorage, not a cookie: the server never needs it, and a cookie would
 * ride along on every request for nothing.
 */

import { useSyncExternalStore } from "react";

const KEY = "seda.consent";
/** Bump when the categories change, so everyone is asked again about the new ones. */
const VERSION = 1;
const EVENT = "seda:consent";
const OPEN_EVENT = "seda:consent-open";

export type Consent = { v: number; analytics: boolean; at: string };

/** Where the answer lives when storage is blocked: it holds for this page view. */
let memory: string | null = null;

function raw(): string | null {
  try {
    return window.localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function parse(value: string | null): Consent | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Consent;
    return parsed?.v === VERSION && typeof parsed.analytics === "boolean" ? parsed : null;
  } catch {
    return null;
  }
}

export function readConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  return parse(raw());
}

export function analyticsAllowed(): boolean {
  return readConsent()?.analytics === true;
}

export function saveConsent(analytics: boolean) {
  const record: Consent = { v: VERSION, analytics, at: new Date().toISOString() };
  memory = JSON.stringify(record);
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {
    // Storage blocked: the answer holds for this page only, which is still an answer.
  }
  window.dispatchEvent(new CustomEvent<Consent>(EVENT, { detail: record }));
}

export function onConsent(listener: (consent: Consent) => void): () => void {
  const handle = (event: Event) => listener((event as CustomEvent<Consent>).detail);
  window.addEventListener(EVENT, handle);
  return () => window.removeEventListener(EVENT, handle);
}

/** For the footer's "Cookie settings" link: brings the banner back. */
export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onConsentOpen(listener: () => void): () => void {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  // An answer given in another tab counts here too.
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Marks "not known yet": the server, and the first render while hydrating. */
const UNKNOWN = "\u0000unknown";

/**
 * The visitor's answer, kept current. `undefined` until the browser has been asked,
 * so nothing renders a guess on the server; `null` once known to be unanswered.
 */
export function useConsent(): Consent | null | undefined {
  const value = useSyncExternalStore(subscribe, raw, () => UNKNOWN);
  return value === UNKNOWN ? undefined : parse(value);
}
