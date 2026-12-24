import { timingSafeEqual } from "node:crypto";

import { purgeOldMessages } from "@/lib/admin/messages";
import { reconcile } from "@/lib/admin/reconcile";
import { purgeOldAnalytics } from "@/lib/analytics/record";
import { purgeExpired } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

/**
 * Daily housekeeping, called by Vercel Cron (vercel.json).
 *
 * Also the safety net for payments: reconciliation asks Paystack about orders still
 * pending (or marked failed) and fulfils any it says were paid. The Payments page has
 * a button for the same thing, but money should not wait for someone to press it.
 *
 * Vercel sends `Authorization: Bearer <CRON_SECRET>` when that variable is set on the
 * project. Without it set, this refuses every call rather than letting anyone on the
 * internet trigger it: the work is harmless, but an open endpoint that writes to the
 * database is not something to leave lying around.
 */
function authorised(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    console.error("[cron] CRON_SECRET is not set — housekeeping will not run.");
    return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (!authorised(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }

  // Each job runs even if another throws: a Paystack outage must not stop the
  // purge, and a purge error must not stop payment recovery.
  const [payments, purged, analytics, messages] = await Promise.allSettled([
    reconcile(),
    purgeExpired(),
    purgeOldAnalytics(),
    purgeOldMessages(),
  ]);

  const recovered =
    payments.status === "fulfilled"
      ? payments.value.findings.filter((f) => f.action === "recovered").map((f) => f.reference)
      : [];
  const mismatched =
    payments.status === "fulfilled"
      ? payments.value.findings.filter((f) => f.action === "mismatch").map((f) => f.reference)
      : [];

  for (const [job, result] of [
    ["reconcile", payments],
    ["purge", purged],
    ["analytics", analytics],
    ["messages", messages],
  ] as const) {
    if (result.status === "rejected") console.error(`[cron] ${job} failed`, result.reason);
  }
  if (recovered.length) console.warn("[cron] recovered paid orders", recovered);
  if (mismatched.length) console.error("[cron] payments that do not match their order", mismatched);

  const body = {
    ok: [payments, purged, analytics, messages].every((r) => r.status === "fulfilled"),
    reconcile:
      payments.status === "fulfilled"
        ? { checked: payments.value.checked, recovered, mismatched }
        : "failed",
    purged: purged.status === "fulfilled" ? purged.value : "failed",
    analytics: analytics.status === "fulfilled" ? analytics.value : "failed",
    messages: messages.status === "fulfilled" ? messages.value : "failed",
  };
  console.info("[cron] housekeeping", JSON.stringify(body));
  return Response.json(body, { status: body.ok ? 200 : 500 });
}
