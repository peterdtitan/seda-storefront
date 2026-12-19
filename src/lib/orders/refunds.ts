import "server-only";

import { requireSql, sql } from "@/lib/db";
import { refundTransaction } from "@/lib/paystack/client";

export type RefundRow = {
  id: string;
  reference: string;
  customer: string;
  amountKobo: number;
  orderTotalKobo: number;
  reason: string;
  status: string;
  requestedEmail: string;
  requestedAt: string;
  settledAt: string | null;
  providerStatus: string | null;
  error: string | null;
};

const SELECT = `
  select r.id::text, o.reference, o.name as customer, r.amount_kobo as "amountKobo",
         o.total_kobo as "orderTotalKobo", r.reason, r.status,
         r.requested_email as "requestedEmail",
         -- ISO strings, like every other timestamp the admin renders. See
         -- src/lib/admin/when.ts for why the boundary is a string everywhere.
         to_char(r.requested_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "requestedAt",
         to_char(r.settled_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "settledAt",
         r.provider_status as "providerStatus", r.error
  from refunds r join orders o on o.id = r.order_id
`;

export async function listRefunds(limit = 50): Promise<RefundRow[]> {
  if (!sql) return [];
  return sql<RefundRow[]>`
    ${sql.unsafe(SELECT)} order by r.requested_at desc limit ${limit}
  `;
}

export async function refundsFor(reference: string): Promise<RefundRow[]> {
  if (!sql) return [];
  return sql<RefundRow[]>`
    ${sql.unsafe(SELECT)} where o.reference = ${reference} order by r.requested_at desc
  `;
}

/** What is still refundable on an order: what was paid, less everything already
 * refunded or in flight. A refund that failed frees its amount again. */
export async function refundableKobo(reference: string): Promise<number> {
  if (!sql) return 0;
  const [row] = await sql<{ left: string }[]>`
    select o.total_kobo - coalesce(sum(r.amount_kobo) filter
             (where r.status in ('pending', 'processed')), 0) as left
    from orders o
    left join refunds r on r.order_id = o.id
    where o.reference = ${reference} and o.status in ('paid', 'refunded')
    group by o.id
  `;
  return Math.max(0, Number(row?.left ?? 0));
}

export type RequestResult = { ok: true; refundId: string } | { ok: false; message: string };

/**
 * Asks Paystack for a refund and records it either way.
 *
 * The row is written before the call, so a refund Paystack accepted but never told us
 * about still leaves a trace. The amount is checked against what is actually left
 * rather than against the order total, or two people refunding at once could return
 * more than the customer ever paid.
 */
export async function requestRefund(input: {
  reference: string;
  amountKobo: number;
  reason: string;
  actor: { id: string; email: string };
}): Promise<RequestResult> {
  const db = requireSql();
  const { reference, amountKobo, reason, actor } = input;

  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    return { ok: false, message: "Give an amount in naira." };
  }

  // Check and claim in one transaction, holding the order row. Without the lock two
  // people refunding at once both read the same balance, both pass, and between them
  // return more than the customer paid.
  const claim = await db.begin(async (tx) => {
    const [order] = await tx<{ id: string; status: string; total_kobo: string }[]>`
      select id, status, total_kobo from orders where reference = ${reference}
      for update
    `;
    if (!order) return { ok: false as const, message: "That order does not exist." };
    if (order.status !== "paid" && order.status !== "refunded") {
      return {
        ok: false as const,
        message: `Only a paid order can be refunded. This one is ${order.status}.`,
      };
    }

    const [{ committed }] = await tx<{ committed: string }[]>`
      select coalesce(sum(amount_kobo), 0) as committed from refunds
      where order_id = ${Number(order.id)} and status in ('pending', 'processed')
    `;
    const left = Math.max(0, Number(order.total_kobo) - Number(committed));
    if (left <= 0) return { ok: false as const, message: "Nothing left to refund on this order." };
    if (amountKobo > left) {
      return { ok: false as const, message: `Only ${left / 100} naira is still refundable.` };
    }

    const [refund] = await tx<{ id: string }[]>`
      insert into refunds (order_id, amount_kobo, reason, requested_by, requested_email)
      values (${Number(order.id)}, ${amountKobo}, ${reason.slice(0, 500)}, ${Number(actor.id)},
              ${actor.email})
      returning id
    `;
    return { ok: true as const, orderId: order.id, refundId: refund.id };
  });

  if (!claim.ok) return claim;
  const order = { id: claim.orderId };
  const refund = { id: claim.refundId };

  const result = await refundTransaction({
    reference,
    // Paystack refunds the whole transaction when no amount is given. Passing the
    // exact figure keeps a full refund and a partial one on the same code path.
    amountKobo,
    merchantNote: reason,
  });

  if (!result.ok && result.definite) {
    await db`
      update refunds set status = 'failed', error = ${result.message.slice(0, 500)}
      where id = ${Number(refund.id)}
    `;
    return { ok: false, message: result.message };
  }

  if (!result.ok) {
    // Left pending, so its amount stays spoken for. If Paystack did take it, the
    // refund webhook finds this row by transaction and amount and settles it; if it
    // did not, someone marks it failed by hand after checking the dashboard. Either
    // is better than freeing the amount and refunding the customer twice.
    await db`
      update refunds set error = ${result.message.slice(0, 500)}
      where id = ${Number(refund.id)}
    `;
    await db`
      insert into order_events (order_id, actor_id, actor_email, kind, to_value, note)
      values (${Number(order.id)}, ${Number(actor.id)}, ${actor.email}, 'refund_unconfirmed',
              ${String(amountKobo)}, ${reason.slice(0, 500)})
    `;
    await settleOrderStatus(reference);
    return { ok: false, message: result.message };
  }

  await db`
    update refunds set provider_id = ${result.providerId}, provider_status = ${result.status}
    where id = ${Number(refund.id)}
  `;

  await db`
    insert into order_events (order_id, actor_id, actor_email, kind, to_value, note)
    values (${Number(order.id)}, ${Number(actor.id)}, ${actor.email}, 'refund_requested',
            ${String(amountKobo)}, ${reason.slice(0, 500)})
  `;

  await settleOrderStatus(reference);
  return { ok: true, refundId: refund.id };
}

/** Marks the order refunded once everything paid is refunded or on its way back, so a
 * fully refunded order leaves the fulfilment queue straight away rather than days later
 * when Paystack confirms. A partial refund leaves it paid, because it still is.
 *
 * It also runs the other way. A refund that later fails frees its amount, and the
 * order goes back to paid — otherwise it would sit at "refunded" over a customer who
 * never got the money. */
export async function settleOrderStatus(reference: string) {
  const db = requireSql();
  await db`
    update orders o set status = case
        when o.total_kobo <= coalesce((
          select sum(r.amount_kobo) from refunds r
          where r.order_id = o.id and r.status in ('pending', 'processed')), 0)
        then 'refunded' else 'paid' end
    where o.reference = ${reference} and o.status in ('paid', 'refunded')
  `;
}

/** Applied from the Paystack webhook, which is the only thing that knows whether the
 * money actually went back.
 *
 * Only pending rows move, so a late or replayed refund.failed cannot undo a refund
 * that was already processed. The row is found by Paystack's refund id when the event
 * carries one, otherwise by transaction and amount — which is also how a refund whose
 * request timed out, and so never learned its id, gets settled. */
export async function recordRefundOutcome(input: {
  providerId: string | null;
  transactionReference: string | null;
  amountKobo: number | null;
  status: "processed" | "failed";
  raw: unknown;
}) {
  const db = requireSql();

  const [target] = input.providerId
    ? await db<{ id: string }[]>`
        select id::text from refunds
        where provider_id = ${input.providerId} and status = 'pending'
      `
    : [];

  const [fallback] =
    !target && input.transactionReference && input.amountKobo
      ? await db<{ id: string }[]>`
          select r.id::text from refunds r join orders o on o.id = r.order_id
          where o.reference = ${input.transactionReference}
            and r.amount_kobo = ${input.amountKobo}
            and r.status = 'pending'
          order by r.requested_at
          limit 1
        `
      : [];

  const id = target?.id ?? fallback?.id;
  if (!id) return false;

  const rows = await db<{ reference: string }[]>`
    update refunds r set
      status = ${input.status},
      provider_status = ${input.status},
      provider_id = coalesce(r.provider_id, ${input.providerId}),
      settled_at = ${input.status === "processed" ? db`now()` : db`null`},
      raw = ${db.json(input.raw as never)}
    from orders o
    where o.id = r.order_id and r.id = ${Number(id)} and r.status = 'pending'
    returning o.reference
  `;

  if (rows[0]) await settleOrderStatus(rows[0].reference);
  return rows.length > 0;
}

/**
 * Settles a pending refund by hand, for the ones nothing else will settle: a request
 * that timed out before Paystack answered, or a refund whose webhook never came.
 *
 * Someone has looked at the Paystack dashboard and says what happened there. Like the
 * webhook, it only moves a row that is still pending, so it cannot undo an outcome the
 * webhook recorded first, and the note says who decided and on what evidence.
 */
export async function closeRefundByHand(input: {
  reference: string;
  refundId: string;
  outcome: "processed" | "failed";
  note: string;
  actor: { id: string; email: string };
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const db = requireSql();
  const { reference, outcome, actor } = input;
  const id = Number(input.refundId);
  const note = input.note.trim().slice(0, 500);
  if (!Number.isSafeInteger(id)) return { ok: false, message: "That refund does not exist." };

  const closed = await db.begin(async (tx) => {
    const [row] = await tx<{ orderId: string; amountKobo: string }[]>`
      update refunds r set
        status = ${outcome},
        settled_at = ${outcome === "processed" ? tx`now()` : tx`null`},
        error = ${outcome === "failed" ? `Closed by hand: ${note}` : tx`r.error`}
      from orders o
      where o.id = r.order_id and o.reference = ${reference}
        and r.id = ${id} and r.status = 'pending'
      returning r.order_id::text as "orderId", r.amount_kobo::text as "amountKobo"
    `;
    if (!row) return false;

    await tx`
      insert into order_events (order_id, actor_id, actor_email, kind, from_value, to_value, note)
      values (${Number(row.orderId)}, ${Number(actor.id)}, ${actor.email}, 'refund_closed',
              'pending', ${outcome}, ${`${Number(row.amountKobo) / 100} naira. ${note}`})
    `;
    return true;
  });

  if (!closed) {
    return {
      ok: false,
      message: "That refund is no longer pending. Reload to see what settled it.",
    };
  }

  await settleOrderStatus(reference);
  return { ok: true };
}
