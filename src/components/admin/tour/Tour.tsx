"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { TourStep } from "@/lib/admin/tour";

import s from "./tour.module.css";

/** Survives a reload mid-tour. Session rather than local storage: a tour abandoned by
 * closing the tab should not ambush them on Monday. */
const STORE = "seda-admin-tour";

/** Where the sidebar becomes a drawer. Matches adminShell.module.css. */
const NARROW = "(width < 900px)";

/** Room between the target's edge and the spotlight's. */
const PAD = 6;
/** Card width on a wide screen. Matches tour.module.css. */
const CARD = 340;
const GAP = 14;
const EDGE = 12;
/** Clear of the sticky top bar on a phone. Matches adminShell.module.css. */
const UNDER_BAR = 76;

type Rect = { top: number; left: number; width: number; height: number };

function readStored(count: number): number | null {
  try {
    const raw = sessionStorage.getItem(STORE);
    if (raw === null) return null;
    const index = Number(raw);
    return Number.isInteger(index) && index >= 0 && index < count ? index : null;
  } catch {
    return null;
  }
}

function store(index: number | null) {
  try {
    if (index === null) sessionStorage.removeItem(STORE);
    else sessionStorage.setItem(STORE, String(index));
  } catch {
    // Private mode, or storage refused. The tour still runs; it just will not resume.
  }
}

function find(target: string | undefined): HTMLElement | null {
  if (!target) return null;
  return document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`);
}

/** Present and actually on screen: the closed drawer is visibility:hidden, and an
 * element there still has a box. */
function shown(element: HTMLElement): boolean {
  const check = (
    element as HTMLElement & {
      checkVisibility?: (options: { visibilityProperty: boolean }) => boolean;
    }
  ).checkVisibility;
  if (check && !check.call(element, { visibilityProperty: true })) return false;
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

function inNav(target: string | undefined) {
  return target === "nav" || target === "replay" || Boolean(target?.startsWith("nav:"));
}

/** `/admin/orders/*` stands for any one order: a page the tour cannot pick itself. */
const isPattern = (path: string | undefined) => Boolean(path?.endsWith("/*"));

function matches(path: string | undefined, pathname: string) {
  if (!path) return false;
  if (!isPattern(path)) return pathname === path;
  const base = path.slice(0, -1);
  return pathname.startsWith(base) && pathname.length > base.length;
}

/**
 * Where the card goes: beside the target (the nav is down the left), else below it,
 * else above, else to its left — wherever it fits without covering it. A target too
 * big for any of those, a whole list say, gets the corner of the screen that hides
 * the least of it, so what the card asks them to click is never under the card.
 */
function placeCard(rect: Rect, vw: number, vh: number, h: number) {
  const w = Math.min(CARD, vw - EDGE * 2);
  const clampX = (x: number) => Math.min(Math.max(EDGE, x), vw - w - EDGE);
  const clampY = (y: number) => Math.min(Math.max(EDGE, y), vh - h - EDGE);
  const fits = (x: number, y: number) =>
    x >= EDGE && y >= EDGE && x + w <= vw - EDGE && y + h <= vh - EDGE;

  const sides = [
    { x: rect.left + rect.width + GAP, y: clampY(rect.top) },
    { x: clampX(rect.left), y: rect.top + rect.height + GAP },
    { x: clampX(rect.left), y: rect.top - GAP - h },
    { x: rect.left - GAP - w, y: clampY(rect.top) },
  ];
  const side = sides.find((option) => fits(option.x, option.y));
  if (side) return side;

  const hidden = (x: number, y: number) => {
    const across = Math.min(x + w, rect.left + rect.width) - Math.max(x, rect.left);
    const down = Math.min(y + h, rect.top + rect.height) - Math.max(y, rect.top);
    return Math.max(0, across) * Math.max(0, down);
  };
  const corners = [
    { x: vw - w - EDGE, y: vh - h - EDGE },
    { x: vw - w - EDGE, y: EDGE },
    { x: EDGE, y: vh - h - EDGE },
    { x: EDGE, y: EDGE },
  ];
  return corners.reduce((best, corner) =>
    hidden(corner.x, corner.y) < hidden(best.x, best.y) ? corner : best,
  );
}

/** Give up waiting on a page that never arrives and hand Next back. */
const ARRIVAL_TIMEOUT_MS = 15000;

/**
 * The welcome tour.
 *
 * A dimmed page with the step's element cut out of the dim, and a card beside it.
 * The page underneath stays usable throughout — the spotlight never takes a click —
 * so "click Orders" means clicking the real link, and wandering off mid-tour is fine.
 *
 * The tour follows the address bar, not clicks. A step that asks them to open a page
 * ends when that page arrives, however they got there — the sidebar, the drawer, a
 * dashboard tile — and not a moment before, so the next card never describes a page
 * that is still loading. Opening another section mid-tour jumps to that section.
 *
 * Starts on its own once, for someone who has never finished or skipped it. Either
 * of those records it on the server, so it does not come back on the next device.
 */
export function Tour({
  steps,
  autoStart,
  replay,
  onFinish,
  setNavOpen,
}: {
  steps: TourStep[];
  autoStart: boolean;
  /** Bumped by the sidebar's "Take the tour". Any change starts from the top. */
  replay: number;
  onFinish: () => Promise<void>;
  setNavOpen: (open: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const titleId = useId();
  const bodyId = useId();

  const [index, setIndex] = useState<number | null>(null);
  /** Where Next has sent them and is waiting to arrive. */
  const [waiting, setWaiting] = useState<string | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardHeight, setCardHeight] = useState(220);
  const [mounted, setMounted] = useState(false);

  const here = useRef(pathname);
  const card = useRef<HTMLDivElement>(null);
  /** cardHeight, readable from the frame loop without restarting it. */
  const cardTall = useRef(220);
  const next = useRef<HTMLButtonElement>(null);
  const scrolledFor = useRef<string | null>(null);

  const step = index === null ? null : (steps[index] ?? null);
  const last = index !== null && index === steps.length - 1;

  /* ---------- moving between steps ---------- */

  const go = (to: number, at: string = here.current) => {
    // Steps that live on "one particular order" can only be reached by opening one.
    // Arriving anywhere else, they are passed over rather than shown over nothing.
    let next = to;
    while (next < steps.length && isPattern(steps[next].path) && !matches(steps[next].path, at)) {
      next += 1;
    }
    if (next >= steps.length) return finish();

    const dest = steps[next].path;
    if (dest && !isPattern(dest) && dest !== at) router.push(dest);
    scrolledFor.current = null;
    setWaiting(null);
    setIndex(next);
    store(next);
  };

  const finish = () => {
    setIndex(null);
    setWaiting(null);
    store(null);
    if (window.matchMedia(NARROW).matches) setNavOpen(false);
    onFinish().catch(() => {
      // Not worth interrupting anyone over. The worst case is the tour offering itself
      // once more on their next visit.
    });
  };

  const advance = () => {
    if (index === null || !step) return;

    // Next on an "open this" step opens it for them. The step changes when the page
    // arrives (below), so a slow page keeps this card up rather than showing the next
    // one over the page they are leaving.
    const click = step.click;
    if (click && !matches(click.href, here.current)) {
      let href = click.href;
      if (isPattern(href)) {
        const base = href.slice(0, -1);
        const selector = `a[href^="${base}"]`;
        const spot = find(step.target);
        const link = spot?.matches(selector) ? spot : (spot?.querySelector(selector) ?? null);
        // Nothing to open — no orders yet. Carry on past the steps that would be on it.
        if (!link) return go(index + 1);
        href = link.getAttribute("href") ?? href;
      }
      setWaiting(href);
      router.push(href);
      return;
    }

    go(index + 1);
  };

  const skipSection = () => {
    if (index === null || !step) return;
    const next = steps.findIndex((other, at) => at > index && other.section !== step.section);
    go(next === -1 ? steps.length : next);
  };

  // Every arrival somewhere new. Runs for links, Next, tiles, the back button alike.
  // Acted on a frame later, like the mount and replay effects: by then the new page
  // has painted, which is when there is something to point at.
  useEffect(() => {
    const previous = here.current;
    here.current = pathname;
    if (pathname === previous || index === null || !step) return;

    const frame = requestAnimationFrame(() => {
      // The page this step asked them to open.
      if (step.click && matches(step.click.href, pathname)) return go(index + 1, pathname);

      setWaiting(null);

      // Still on this step's own page (the tour may have just brought them here).
      if (matches(step.path, pathname)) return;

      // Somewhere the tour has a section for: pick up from its start. Within the
      // current section only forwards, so going back from an order to the list does
      // not replay the whole section.
      const entry = steps.findIndex(
        (other, at) =>
          other.click &&
          matches(other.click.href, pathname) &&
          (other.section !== step.section || at > index),
      );
      if (entry !== -1) go(entry + 1, pathname);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // A page that never arrives — offline, or a failed render — must not leave Next
  // stuck on "Opening".
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaiting(null), ARRIVAL_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  // Start, or resume after a reload. Deferred a frame: the page under the shell needs
  // to have painted before there is anything to point at, and it keeps the first
  // client render identical to the server's (which never shows the tour).
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setMounted(true);
      const resume = readStored(steps.length);
      if (resume !== null) go(resume);
      else if (autoStart) go(0);
    });
    return () => cancelAnimationFrame(frame);
    // Once, on mount. Re-running on a prop change would restart a tour in progress.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Take the tour" from the sidebar.
  const lastReplay = useRef(replay);
  useEffect(() => {
    if (replay === lastReplay.current) return;
    lastReplay.current = replay;
    const frame = requestAnimationFrame(() => go(0));
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay]);

  /* ---------- the drawer ---------- */

  // On a phone the nav lives in a drawer. Open it for a step that points into it and
  // close it for one that does not, or the card would describe something hidden.
  // Re-applied on navigation because the shell closes the drawer whenever the path
  // changes.
  useEffect(() => {
    if (!step || !window.matchMedia(NARROW).matches) return;
    setNavOpen(inNav(step.target));
  }, [step, pathname, setNavOpen]);

  /* ---------- following the target ---------- */

  // Read every frame while a step is showing. The target can arrive late (a page
  // still streaming in), move (the entrance animation, a drawer sliding open) or
  // change size, and polling one rect is cheaper than wiring observers for each.
  useEffect(() => {
    if (!step) return;

    let frame = 0;
    let previous = "";

    const tick = () => {
      const element = find(step.target);
      let found: Rect | null = null;

      if (element && shown(element)) {
        if (scrolledFor.current !== step.id) {
          scrolledFor.current = step.id;
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          const behavior = reduce ? "auto" : "smooth";
          if (window.matchMedia(NARROW).matches && !inNav(step.target)) {
            // The card covers the bottom of a phone screen, so "nearest" could leave
            // the target underneath it. Bring it up to just under the top bar instead,
            // unless it already sits clear of both.
            const box = element.getBoundingClientRect();
            const clear = window.innerHeight - cardTall.current - EDGE * 2;
            if (box.top < UNDER_BAR || box.top > clear - Math.min(box.height, 120)) {
              window.scrollBy({ top: box.top - UNDER_BAR, behavior });
            }
          } else {
            element.scrollIntoView({ block: "nearest", behavior });
          }
        }
        const box = element.getBoundingClientRect();
        found = { top: box.top, left: box.left, width: box.width, height: box.height };
      }

      const key = found ? `${found.top}|${found.left}|${found.width}|${found.height}` : "none";
      if (key !== previous) {
        previous = key;
        setRect(found);
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step]);

  // The card's own height decides whether it fits below or above the target.
  useEffect(() => {
    const element = card.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const height = Math.ceil(entry.borderBoxSize?.[0]?.blockSize ?? element.offsetHeight);
      cardTall.current = height;
      setCardHeight(height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [step]);

  // Keyboard users land on Next, so Enter carries on and Tab reaches Skip.
  useEffect(() => {
    if (step) next.current?.focus({ preventScroll: true });
  }, [step]);

  if (!mounted || !step || index === null) return null;

  const section = steps.filter((other) => other.section === step.section);
  const laterSection = steps.some((other, at) => at > index && other.section !== step.section);

  /* ---------- placing the card ---------- */

  // On a phone the stylesheet pins the card to the bottom of the screen and ignores
  // this; the scroll above keeps the target clear of it.
  // On a phone a target in the bottom band — the foot of the drawer, which does not
  // scroll — would be under the pinned card. The card moves to the top instead.
  const underCard =
    rect !== null &&
    window.matchMedia(NARROW).matches &&
    rect.top + rect.height > window.innerHeight - cardHeight - EDGE * 2;

  const place = rect
    ? (() => {
        const { x, y } = placeCard(rect, window.innerWidth, window.innerHeight, cardHeight);
        return { "--x": `${x}px`, "--y": `${y}px` } as React.CSSProperties;
      })()
    : undefined;

  return createPortal(
    <>
      {rect ? (
        <div
          className={s.spotlight}
          aria-hidden="true"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        />
      ) : (
        <div className={s.dim} aria-hidden="true" />
      )}

      {/* Scroll room on a phone, so a target at the very end of a page can still be
          brought up clear of the card. Hidden on a wide screen. */}
      <div className={s.room} style={{ height: cardHeight + EDGE * 2 }} aria-hidden="true" />

      <div
        ref={card}
        className={s.card}
        data-placed={!rect ? "centre" : underCard ? "top" : "beside"}
        style={place}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
      >
        <p className={s.progress}>
          {step.section}
          {section.length > 1 && ` · ${section.indexOf(step) + 1} of ${section.length}`}
        </p>
        <h2 id={titleId} className={s.title}>
          {step.title}
        </h2>
        <p id={bodyId} className={s.body}>
          {step.body}
        </p>
        {step.click && (
          <p className={s.prompt}>
            <span aria-hidden="true">→ </span>
            {step.click.prompt} <span className={s.or}>Or press Next.</span>
          </p>
        )}

        <div className={s.actions}>
          {!last && (
            <button type="button" className={s.skip} onClick={finish}>
              Skip tour
            </button>
          )}
          {!last && laterSection && section.length > 1 && (
            <button type="button" className={s.skipSection} onClick={skipSection}>
              Skip section
            </button>
          )}
          <button
            type="button"
            ref={next}
            className={s.next}
            onClick={advance}
            disabled={waiting !== null}
            aria-busy={waiting !== null || undefined}
          >
            {waiting ? "Opening…" : last ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
