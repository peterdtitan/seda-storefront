import "server-only";

import { randomBytes } from "node:crypto";

import { requireSql } from "@/lib/db";

import type { PricedLine } from "./price";

export type Customer = {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
};

/** Paystack references must be unique per integration and are visible to the
 * customer, so this is readable but not guessable or sequential — a sequential one
 * would let anyone enumerate other people's orders on the callback URL. */
export function newReference(): string {
  return `seda_${Date.now().toString(36)}_${randomBytes(6).toString("hex")}`;
}

export type Attribution = { visitorId: string | null; sessionId: string | null };

export async function createPendingOrder(input: {
  reference: string;
  customer: Customer;
  lines: PricedLine[];
  attribution?: Attribution;
  subtotalKobo: number;
  deliveryKobo: number;
  totalKobo: number;
}) {
  const sql = requireSql();

  // One transaction: an order with no items is worse than no order at all.
  await sql.begin(async (tx) => {
    const [order] = await tx<{ id: string }[]>`
      insert into orders (
        reference, status, subtotal_kobo, delivery_kobo, total_kobo,
        email, name, phone, address, city, state, visitor_id, session_id
      ) values (
        ${input.reference}, 'pending', ${input.subtotalKobo}, ${input.deliveryKobo},
        ${input.totalKobo}, ${input.customer.email}, ${input.customer.name},
        ${input.customer.phone ?? null}, ${input.customer.address ?? null},
        ${input.customer.city ?? null}, ${input.customer.state ?? null},
        ${input.attribution?.visitorId ?? null}, ${input.attribution?.sessionId ?? null}
      )
      returning id
    `;

    await tx`
      insert into order_items ${tx(
        input.lines.map((line) => ({
          order_id: order.id,
          product_slug: line.productSlug,
          product_name: line.productName,
          colour_slug: line.colourSlug,
          colour_name: line.colourName,
          size: line.size,
          quantity: line.quantity,
          unit_kobo: line.unitKobo,
          line_kobo: line.lineKobo,
        })),
      )}
    `;
  });
}

export type OrderRow = {
  reference: string;
  status: string;
  total_kobo: string;
  email: string;
  name: string;
  paid_at: string | null;
};

export async function findOrder(reference: string): Promise<OrderRow | null> {
  const sql = requireSql();
  const [row] = await sql<OrderRow[]>`
    select reference, status, total_kobo, email, name, paid_at
    from orders where reference = ${reference}
  `;
  return row ?? null;
}

/** Marks an order paid, but only from pending.
 *
 * The where clause is the guard: Paystack retries webhooks, and the callback page
 * verifies independently, so this runs more than once per order by design. Restricting
 * it to pending makes the second run a no-op instead of a second fulfilment. */
export type PaidOutcome = "paid" | "already" | "mismatch" | "missing";

/** The statuses a confirmed payment may lift an order out of. "failed" and
 * "abandoned" are in the list because Paystack lets a shopper retry on the same
 * reference: a first card can fail, or the callback page can be opened early, and
 * a later success must still make the order paid, or we are holding money for an
 * order nobody will ship. */
const PAYABLE = ["pending", "failed", "abandoned"] as const;

/**
 * Records a payment Paystack has confirmed. Called by the webhook, the callback
 * page and reconciliation, which can all arrive at once for the same reference.
 *
 * The row is locked for the decision, so exactly one caller sees "paid" (and goes
 * on to count the sale) and every other one sees "already". A payment that does
 * not match the order (amount or currency) is never fulfilled, and is written to
 * the order's history so it shows up under Payments instead of only in a log.
 */
export async function markPaid(input: {
  reference: string;
  amountKobo: number;
  /** Paystack's currency code. Every order is initialised in NGN. */
  currency?: string | null;
  paystackStatus: string;
  paidAt: string | null;
  channel: string | null;
  gatewayResponse: string | null;
  raw: unknown;
}): Promise<PaidOutcome> {
  const sql = requireSql();

  return sql.begin(async (tx) => {
    const [order] = await tx<{ id: string; status: string; total_kobo: string }[]>`
      select id, status, total_kobo from orders
      where reference = ${input.reference}
      for update
    `;
    if (!order) return "missing" as const;
    if (!(PAYABLE as readonly string[]).includes(order.status)) return "already" as const;

    const amountOk =
      Number.isSafeInteger(input.amountKobo) &&
      BigInt(order.total_kobo) === BigInt(input.amountKobo);
    const currencyOk = !input.currency || input.currency.toUpperCase() === "NGN";

    if (!amountOk || !currencyOk) {
      const note = `Paystack confirmed ${input.amountKobo} ${input.currency ?? "NGN"} (kobo); the order is for ${order.total_kobo} NGN.`;
      console.error("[paystack] payment does not match order", {
        reference: input.reference,
        expected: order.total_kobo,
        got: input.amountKobo,
        currency: input.currency,
      });
      // Once per order: the callback page can be reloaded and the webhook retried,
      // and one line in the history says everything a second one would.
      await tx`
        insert into order_events (order_id, kind, from_value, to_value, note, meta)
        select ${order.id}, 'payment_mismatch', ${order.status}, ${String(input.amountKobo)},
               ${note}, ${tx.json({ currency: input.currency ?? null } as never)}
        where not exists (
          select 1 from order_events where order_id = ${order.id} and kind = 'payment_mismatch'
        )
      `;
      return "mismatch" as const;
    }

    await tx`
      update orders set
        status = 'paid',
        paystack_status = ${input.paystackStatus},
        paid_at = ${input.paidAt ? new Date(input.paidAt) : new Date()},
        channel = ${input.channel},
        gateway_response = ${input.gatewayResponse},
        raw_event = ${tx.json(input.raw as never)}
      where id = ${order.id}
    `;

    if (order.status !== "pending") {
      await tx`
        insert into order_events (order_id, kind, from_value, to_value, note)
        values (${order.id}, 'payment_recovered', ${order.status}, 'paid',
                'Paystack confirmed a payment after the order was marked unpaid.')
      `;
    }

    return "paid" as const;
  });
}

/** Only Paystack's "failed" belongs here. "abandoned" means the shopper has not paid
 * yet and still can, so it stays pending; markPaid lifts a failed order regardless. */
export async function markFailed(reference: string, gatewayResponse: string | null) {
  const sql = requireSql();
  await sql`
    update orders set status = 'failed', gateway_response = ${gatewayResponse}
    where reference = ${reference} and status = 'pending'
  `;
}

/** Records the event and reports whether this is the first time we have seen it.
 * The unique constraint on event_id is what makes a Paystack retry harmless. */
export async function recordEventOnce(input: {
  eventId: string;
  eventType: string;
  reference: string | null;
  payload: unknown;
}): Promise<boolean> {
  const sql = requireSql();
  const rows = await sql<{ id: string }[]>`
    insert into paystack_events (event_id, event_type, reference, payload)
    values (${input.eventId}, ${input.eventType}, ${input.reference},
            ${sql.json(input.payload as never)})
    on conflict (event_id) do nothing
    returning id
  `;
  return rows.length > 0;
}

/** Forgets an event whose processing failed, so Paystack's retry is handled rather
 * than acknowledged as a duplicate of something that never finished. */
export async function releaseEvent(eventId: string) {
  const sql = requireSql();
  await sql`delete from paystack_events where event_id = ${eventId}`;
}

/** The session that placed the order, for the events recorded once it is paid.
 * Null for an order placed before attribution existed, or with storage blocked. */
export async function orderAttribution(reference: string): Promise<Attribution> {
  const sql = requireSql();
  const [row] = await sql<{ visitor_id: string | null; session_id: string | null }[]>`
    select visitor_id, session_id from orders where reference = ${reference}
  `;
  return { visitorId: row?.visitor_id ?? null, sessionId: row?.session_id ?? null };
}

export type OrderLine = {
  product_slug: string;
  colour_slug: string;
  size: string;
  quantity: number;
  product_name: string;
  line_kobo: string;
};

export async function orderLines(reference: string): Promise<OrderLine[]> {
  const sql = requireSql();
  return sql<OrderLine[]>`
    select i.product_slug, i.colour_slug, i.size, i.quantity, i.product_name, i.line_kobo
    from order_items i
    join orders o on o.id = i.order_id
    where o.reference = ${reference}
  `;
}

/** Claims the right to adjust stock for this order, once.
 *
 * The webhook and the callback page both reach fulfilment, and Paystack retries, so
 * this runs concurrently by design. The update only matches a paid order whose stock
 * has not been claimed, so exactly one caller gets a row back and the rest get none. */
export async function claimStockAdjustment(reference: string): Promise<boolean> {
  const sql = requireSql();
  const rows = await sql<{ id: string }[]>`
    update orders set stock_adjusted_at = now(), stock_error = null
    where reference = ${reference} and status = 'paid' and stock_adjusted_at is null
    returning id
  `;
  return rows.length > 0;
}

/** Hands the claim back so a later attempt can retry, and leaves the reason on the
 * order so an unfulfilled sale is visible rather than silent. */
export async function releaseStockAdjustment(reference: string, message: string) {
  const sql = requireSql();
  await sql`
    update orders set stock_adjusted_at = null, stock_error = ${message.slice(0, 500)}
    where reference = ${reference}
  `;
}

/** Records a problem without giving the claim back. Used when stock was adjusted but
 * something about it needs a human — an oversell, say. Releasing the claim here would
 * let the next webhook decrement the same order a second time. */
export async function noteStockIssue(reference: string, message: string) {
  const sql = requireSql();
  await sql`
    update orders set stock_error = ${message.slice(0, 500)}
    where reference = ${reference}
  `;
}
