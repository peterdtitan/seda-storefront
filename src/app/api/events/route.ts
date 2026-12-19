import { NextResponse } from "next/server";

import { parseEvents, recordEvents } from "@/lib/analytics/record";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A full batch of real events is a few kilobytes. */
const MAX_BODY_BYTES = 32 * 1024;

/** Crawlers, link previews and headless browsers: they inflate every figure and are
 * rows the free database has to store. Not a security control — just hygiene. */
const NOT_A_SHOPPER =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp|curl|wget|python|httpclient|axios|node-fetch/i;

const nothing = () => new NextResponse(null, { status: 204 });

export async function POST(request: Request) {
  // Telemetry never tells the client it failed. A rejected batch would only teach an
  // ad blocker or a script to retry, and a shopper gains nothing from the error.

  // Only the shop's own pages post here. Browsers send Sec-Fetch-Site on every
  // request, so a page on another site writing into our numbers is turned away.
  if (request.headers.get("sec-fetch-site") === "cross-site") return nothing();

  const userAgent = request.headers.get("user-agent") ?? "";
  if (!userAgent || NOT_A_SHOPPER.test(userAgent)) return nothing();

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return nothing();

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return nothing();
    body = JSON.parse(text);
  } catch {
    return nothing();
  }

  await recordEvents(parseEvents(body), {
    country: request.headers.get("x-vercel-ip-country") ?? undefined,
    userAgent,
  });

  return nothing();
}
