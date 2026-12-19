import { NextResponse } from "next/server";

import { EVENTS } from "@/lib/analytics/events";
import { recordEvents } from "@/lib/analytics/record";
import { fulfilOrder } from "@/lib/orders/fulfil";
import { recordRefundOutcome } from "@/lib/orders/refunds";
import {
  markFailed,
  markPaid,
  orderAttribution,
  recordEventOnce,
  releaseEvent,
} from "@/lib/orders/store";
import { isValidSignature } from "@/lib/paystack/signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PaystackWebhook = {
  event: string;
  data?: {
    id?: number;
    reference?: string;
    amount?: number;
    currency?: string;
    status?: string;
    paid_at?: string | null;
    channel?: string | null;
    gateway_response?: string | null;
    // refund.* carries the refund's own id and the transaction it belongs to.
    transaction_reference?: string;
    refund_reference?: string | null;
  };
};

/** The refund events that settle a refund. refund.pending and refund.processing are
 * progress reports; treating them as failures would free the amount to be refunded
 * again while the first refund is still on its way to the customer. */
const REFUND_OUTCOME: Record<string, "processed" | "failed"> = {
  "refund.processed": "processed",
  "refund.failed": "failed",
};

/** Paystack's own id for the event's subject, so a retry dedupes and two different
 * refunds on one transaction do not. A refund event has no `reference`, so falling
 * back to it would file every refund.processed under the same key. */
function eventIdFor(body: PaystackWebhook): string {
  const data = body.data;
  if (data?.id != null) return `${body.event}:${data.id}`;
  if (body.event.startsWith("refund.")) {
    const subject = data?.refund_reference ?? data?.transaction_reference ?? "unknown";
    return `${body.event}:${subject}:${data?.amount ?? ""}`;
  }
  return `${body.event}:${data?.reference ?? "unknown"}`;
}

export async function POST(request: Request) {
  // Read the body as text, not JSON: the signature is over the exact bytes sent, and
  // parsing then re-serialising produces a different hash.
  const raw = await request.text();

  if (!isValidSignature(raw, request.headers.get("x-paystack-signature"))) {
    return new NextResponse("invalid signature", { status: 401 });
  }

  let body: PaystackWebhook;
  try {
    body = JSON.parse(raw) as PaystackWebhook;
  } catch {
    return new NextResponse("bad json", { status: 400 });
  }

  const reference = body.data?.reference ?? null;
  const eventId = eventIdFor(body);
  let claimed = false;

  try {
    const isNew = await recordEventOnce({
      eventId,
      eventType: body.event,
      reference,
      payload: body,
    });

    // Paystack retries until it gets a 2xx, so a duplicate is expected traffic, not
    // an error. Acknowledge it and do nothing.
    if (!isNew) return NextResponse.json({ received: true, duplicate: true });
    claimed = true;

    if (body.event === "charge.success" && reference) {
      const outcome = await markPaid({
        reference,
        amountKobo: body.data?.amount ?? 0,
        currency: body.data?.currency ?? null,
        paystackStatus: body.data?.status ?? "success",
        paidAt: body.data?.paid_at ?? null,
        channel: body.data?.channel ?? null,
        gatewayResponse: body.data?.gateway_response ?? null,
        raw: body,
      });

      // "already" still fulfils: the callback page may have marked it paid while
      // stock adjustment was left undone, and fulfilOrder claims its own work.
      if (outcome === "paid" || outcome === "already") {
        await fulfilOrder({
          reference,
          totalKobo: body.data?.amount ?? 0,
          firstTransition: outcome === "paid",
        });
      }
    } else if (REFUND_OUTCOME[body.event]) {
      // Paystack is the only thing that knows whether the money actually went back,
      // so the refund row stays pending until this arrives.
      const amount = Number(body.data?.amount);
      await recordRefundOutcome({
        providerId: body.data?.id ? String(body.data.id) : null,
        transactionReference: body.data?.transaction_reference ?? null,
        amountKobo: Number.isFinite(amount) && amount > 0 ? amount : null,
        status: REFUND_OUTCOME[body.event],
        raw: body,
      });
    } else if (body.event === "charge.failed" && reference) {
      await markFailed(reference, body.data?.gateway_response ?? null);
      const who = await orderAttribution(reference);
      await recordEvents([
        {
          name: EVENTS.paymentFailed,
          visitorId: who.visitorId ?? `order:${reference}`,
          sessionId: who.sessionId ?? `order:${reference}`,
          valueKobo: body.data?.amount ?? 0,
          props: { reference, reason: body.data?.gateway_response ?? "unknown" },
        },
      ]);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[paystack] webhook failed", { eventId, error });
    // Give the claim back, or the retry this 500 asks for is waved through as a
    // duplicate and the payment is never processed. Every step above is claimed on
    // its own (markPaid, the stock claim, the email claim), so running it again is safe.
    if (claimed) await releaseEvent(eventId).catch(() => undefined);
    // A 500 makes Paystack retry, which is what we want: the payment happened and
    // our side has not caught up yet.
    return new NextResponse("processing failed", { status: 500 });
  }
}
