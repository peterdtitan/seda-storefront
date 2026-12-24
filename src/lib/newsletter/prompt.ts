"use client";

/**
 * When the newsletter popup may appear.
 *
 * First visit: once, after the visitor has had a moment with the shop. After that it
 * comes back rarely: no sooner than two weeks after it was last seen, on roughly one
 * visit in three, at most once a browsing session, and never again once it has been
 * seen four times or the visitor has joined from any form.
 *
 * The record holds no personal data, only when the prompt was last shown, how often,
 * and whether this browser joined. The cookie policy lists it as essential: it exists
 * so the popup does not keep coming back.
 */

const KEY = "seda.newsletter";
const SESSION_KEY = "seda.newsletter.session";

const DAY = 24 * 60 * 60 * 1000;
const RETURN_GAP = 14 * DAY;
const RETURN_CHANCE = 0.35;
const MAX_SHOWS = 4;

type Seen = { joined?: boolean; lastShown?: number; shows?: number };

function read(): Seen | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Seen) : {};
  } catch {
    // Storage blocked. Without a memory there is no way to keep it rare, so it stays away.
    return null;
  }
}

function write(next: Seen) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Nothing to do: read() already treats blocked storage as "do not show".
  }
}

/** Decided once per browsing session, so moving between pages does not roll again. */
export function mayPrompt(now = Date.now()): boolean {
  const seen = read();
  if (!seen || seen.joined) return false;

  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) return false;
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    return false;
  }

  if (!seen.lastShown) return true;
  if ((seen.shows ?? 0) >= MAX_SHOWS) return false;
  if (now - seen.lastShown < RETURN_GAP) return false;
  return Math.random() < RETURN_CHANCE;
}

export function markShown(now = Date.now()) {
  const seen = read() ?? {};
  write({ ...seen, lastShown: now, shows: (seen.shows ?? 0) + 1 });
}

/** Called by every newsletter form on success, so the popup never asks a subscriber. */
export function markJoined() {
  write({ ...(read() ?? {}), joined: true });
}
