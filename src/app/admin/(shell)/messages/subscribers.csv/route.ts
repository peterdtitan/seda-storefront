import { allSubscribers } from "@/lib/admin/messages";
import { currentActor } from "@/lib/auth/permissions";

export const dynamic = "force-dynamic";

/** A spreadsheet cell starting with = + - @ is run as a formula when the file is
 * opened. An address typed into a public form is exactly where one would be planted. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET() {
  const actor = await currentActor();
  if (!actor?.can("audience.read")) {
    return new Response("Not allowed", { status: 403 });
  }

  const rows = await allSubscribers();
  const csv = [
    "email,subscribed_at,source",
    ...rows.map((row) =>
      [cell(row.email), cell(row.subscribedAt), cell(row.source ?? "")].join(","),
    ),
  ].join("\r\n");

  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="seda-newsletter-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
