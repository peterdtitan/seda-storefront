import "server-only";

import { POLICY } from "@/lib/legal";

import { isClientEventName, type StoredEvent } from "./events";
import { sql, warnUnconfigured } from "./db";

export type RequestContext = {
  country?: string;
  userAgent?: string;
};

/** The browser batches on an 800ms debounce, so a real batch is a handful of events.
 * Anything past this is a script, and every row is storage on a 0.5 GB database. */
export const MAX_EVENTS_PER_REQUEST = 25;
const MAX_PROPS_BYTES = 2048;

function boundedProps(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  try {
    return JSON.stringify(value).length <= MAX_PROPS_BYTES
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/** Parses what the browser sent. Server-side events (payments) go straight to
 * recordEvents and never through here. */
export function parseEvents(body: unknown): StoredEvent[] {
  const raw = (Array.isArray(body) ? body : [body]).slice(0, MAX_EVENTS_PER_REQUEST);

  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const e = entry as Record<string, unknown>;

    if (!isClientEventName(e.name)) return [];
    if (typeof e.visitorId !== "string" || typeof e.sessionId !== "string") return [];

    const str = (v: unknown) => (typeof v === "string" && v.length <= 512 ? v : undefined);
    // Integers within a sane range: value_kobo and quantity are summed in reports, and
    // one 1e300 would flatten every chart.
    const num = (v: unknown) =>
      typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 1e11 ? v : undefined;

    return [
      {
        name: e.name,
        visitorId: e.visitorId.slice(0, 64),
        sessionId: e.sessionId.slice(0, 64),
        path: str(e.path),
        referrer: str(e.referrer),
        productId: str(e.productId),
        productSlug: str(e.productSlug),
        productName: str(e.productName),
        colourway: str(e.colourway),
        size: str(e.size),
        quantity: num(e.quantity),
        valueKobo: num(e.valueKobo),
        props: boundedProps(e.props),
      },
    ];
  });
}

export async function recordEvents(events: StoredEvent[], context: RequestContext = {}) {
  if (events.length === 0) return;

  const db = sql;
  if (!db) {
    warnUnconfigured();
    return;
  }

  // sql.json is required for the jsonb column: a JSON.stringify'd object arrives as a
  // JSON *string* scalar, so props reads back as "{}" rather than {}.
  const rows = events.map((event) => ({
    visitor_id: event.visitorId,
    session_id: event.sessionId,
    name: event.name,
    path: event.path ?? null,
    referrer: event.referrer ?? null,
    product_id: event.productId ?? null,
    product_slug: event.productSlug ?? null,
    product_name: event.productName ?? null,
    colourway: event.colourway ?? null,
    size: event.size ?? null,
    quantity: event.quantity ?? null,
    value_kobo: event.valueKobo ?? null,
    country: context.country ?? null,
    user_agent: context.userAgent?.slice(0, 512) ?? null,
    props: db.json((event.props ?? {}) as Record<string, never>),
  }));

  try {
    await db`insert into analytics_events ${db(rows)}`;
  } catch (error) {
    console.error("[analytics] insert failed", error);
  }
}

/** How long raw events are kept. The reports look back thirty days; a little over a
 * year leaves room for a year-on-year comparison without the table outgrowing Neon's
 * free storage. */
const RETENTION_DAYS = POLICY.retention.analyticsDays;
/** Per run, so the daily job stays short and never holds a long lock. */
const PURGE_BATCH = 20_000;

export async function purgeOldAnalytics(): Promise<{ events: number }> {
  const db = sql;
  if (!db) return { events: 0 };
  const rows = await db`
    delete from analytics_events
    where id in (
      select id from analytics_events
      where occurred_at < now() - make_interval(days => ${RETENTION_DAYS})
      limit ${PURGE_BATCH}
    )
  `;
  return { events: rows.count };
}
