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

/**
 * The welcome tour.
 *
 * A dimmed page with the step's element cut out of the dim, and a card beside it.
 * The page underneath stays usable throughout — the spotlight never takes a click —
 * so "click Orders" means clicking the real link, and wandering off mid-tour is fine.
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
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardHeight, setCardHeight] = useState(220);
  const [mounted, setMounted] = useState(false);

  const here = useRef(pathname);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const scrolledFor = useRef<string | null>(null);

  const step = index === null ? null : (steps[index] ?? null);
  const last = index !== null && index === steps.length - 1;

  useEffect(() => {
    here.current = pathname;
  }, [pathname]);

  /* ---------- moving between steps ---------- */

  const go = (to: number, arrivingAt?: string) => {
    if (to >= steps.length) return finish();
    const dest = steps[to]?.path;
    if (dest && dest !== (arrivingAt ?? here.current)) router.push(dest);
    scrolledFor.current = null;
    setIndex(to);
    store(to);
  };

  const finish = () => {
    setIndex(null);
    store(null);
    if (window.matchMedia(NARROW).matches) setNavOpen(false);
    onFinish().catch(() => {
      // Not worth interrupting anyone over. The worst case is the tour offering itself
      // once more on their next visit.
    });
  };

  const advance = () => {
    if (index === null || !step) return;
    // Next on a "click this" step does the click for them.
    if (step.click && step.click.href !== here.current) {
      router.push(step.click.href);
      go(index + 1, step.click.href);
      return;
    }
    go(index + 1);
  };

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
          element.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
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

  // Clicking the real thing moves the tour on. Captured at the document so it is seen
  // before the link navigates, and matched by closest() so a click on the text inside
  // a link still counts.
  useEffect(() => {
    if (!step?.click || index === null) return;
    const { href } = step.click;
    const target = step.target;

    const onClick = (event: MouseEvent) => {
      const hit = (event.target as Element | null)?.closest?.(
        `[data-tour="${CSS.escape(target ?? "")}"]`,
      );
      if (hit) go(index + 1, href);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, index]);

  // The card's own height decides whether it fits below or above the target.
  useEffect(() => {
    const element = card.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setCardHeight(Math.ceil(entry.borderBoxSize?.[0]?.blockSize ?? element.offsetHeight));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [step]);

  // Keyboard users land on Next, so Enter carries on and Tab reaches Skip.
  useEffect(() => {
    if (step) next.current?.focus({ preventScroll: true });
  }, [step]);

  if (!mounted || !step || index === null) return null;

  /* ---------- placing the card ---------- */

  // Beside the target if there is room (the nav is down the left), else below it,
  // else above it, then held inside the viewport. On a phone the stylesheet ignores
  // all of this and pins the card to the bottom of the screen.
  let place: React.CSSProperties | undefined;
  if (rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x: number;
    let y: number;

    if (rect.left + rect.width + GAP + CARD <= vw - EDGE) {
      x = rect.left + rect.width + GAP;
      y = rect.top;
    } else if (rect.top + rect.height + GAP + cardHeight <= vh - EDGE) {
      x = rect.left;
      y = rect.top + rect.height + GAP;
    } else {
      x = rect.left;
      y = rect.top - GAP - cardHeight;
    }

    x = Math.min(Math.max(EDGE, x), vw - CARD - EDGE);
    y = Math.min(Math.max(EDGE, y), vh - cardHeight - EDGE);
    place = { "--x": `${x}px`, "--y": `${y}px` } as React.CSSProperties;
  }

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

      <div
        ref={card}
        className={s.card}
        data-placed={rect ? "beside" : "centre"}
        style={place}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
      >
        <p className={s.progress}>
          {index + 1} of {steps.length}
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
          <button type="button" ref={next} className={s.next} onClick={advance}>
            {last ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
