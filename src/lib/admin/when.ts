/** The shop runs on Lagos time. The server does not: Vercel renders in UTC, so without
 * this every time in the panel reads an hour early, and anything paid between
 * midnight and one in the morning lands on the previous day. */
export const SHOP_TIME_ZONE = "Africa/Lagos";

/** Formatting for the timestamps that come back from a cached report.
 *
 * They arrive as ISO strings because unstable_cache serialises through JSON, so
 * every screen parses at the point of display rather than pretending to hold Dates.
 */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: SHOP_TIME_ZONE,
  });
}

export function dateAndTime(iso: string | null): string {
  if (!iso) return "\u2014";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: SHOP_TIME_ZONE,
  });
}

export function fullDateAndTime(iso: string | null): string {
  if (!iso) return "\u2014";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: SHOP_TIME_ZONE,
  });
}
