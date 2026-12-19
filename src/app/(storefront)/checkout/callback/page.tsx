import type { Metadata } from "next";

import { Cta, Outline } from "@/components/ui/Button";
import { StateMessage } from "@/components/ui/StateMessage";
import { fulfilOrder } from "@/lib/orders/fulfil";
import { findOrder, markFailed, markPaid } from "@/lib/orders/store";
import { formatNaira } from "@/lib/money";
import { verifyTransaction } from "@/lib/paystack/client";

import { ClearBag } from "./ClearBag";

export const metadata: Metadata = {
  title: "Order",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ reference?: string; trxref?: string }>;

export default async function CheckoutCallback({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const reference = String(params.reference ?? params.trxref ?? "").slice(0, 100);

  if (!reference) {
    return (
      <StateMessage
        as="h1"
        eyebrow="Order"
        title="We could not find that order"
        body="The link is missing its reference. If you were charged, email us and we will sort it out."
      >
        <Cta href="/shop">Back to the shop</Cta>
        <Outline href="/contact">Get in touch</Outline>
      </StateMessage>
    );
  }

  // Nothing is asked of Paystack for a reference we never issued: this page is public,
  // and every verify is a call against our rate limit.
  const before = await findOrder(reference);
  if (!before) {
    return (
      <StateMessage
        as="h1"
        eyebrow="Order"
        title="We could not find that order"
        body={
          <>
            We have no order with the reference {reference}. If you were charged, email us with it
            and we will sort it out.
          </>
        }
      >
        <Cta href="/shop">Back to the shop</Cta>
        <Outline href="/contact">Get in touch</Outline>
      </StateMessage>
    );
  }

  // This page is reachable by anyone with a URL, so nothing in it is trusted. The
  // truth comes from Paystack, asked server side, and is reconciled against what we
  // recorded when the order was created.
  let mismatch = false;
  let verifiedStatus: string | null = null;

  if (before.status !== "paid" && before.status !== "refunded") {
    const verified = await verifyTransaction(reference);
    verifiedStatus = verified?.status ?? null;

    if (verified?.status === "success") {
      const outcome = await markPaid({
        reference,
        amountKobo: verified.amountKobo,
        currency: verified.currency,
        paystackStatus: verified.status,
        paidAt: verified.paidAt,
        channel: verified.channel,
        gatewayResponse: verified.gatewayResponse,
        raw: verified,
      });

      // The shopper often lands here before Paystack's webhook arrives, so this is
      // frequently the first thing to learn about the payment.
      if (outcome === "paid" || outcome === "already") {
        await fulfilOrder({
          reference,
          totalKobo: verified.amountKobo,
          firstTransition: outcome === "paid",
        });
      }
      mismatch = outcome === "mismatch";
    } else if (verified?.status === "failed") {
      // Only a definite failure. "abandoned" means the shopper has not finished and
      // still can; marking it failed here would let anyone with the link do it early.
      await markFailed(reference, verified.gatewayResponse);
    }
  }

  const order = (await findOrder(reference)) ?? before;

  if (order.status === "refunded") {
    return (
      <StateMessage
        as="h1"
        eyebrow="Order"
        title="This order was refunded"
        body={
          <>
            The payment for {order.reference} has been returned to you. If something looks wrong,
            get in touch with the reference.
          </>
        }
      >
        <Cta href="/shop">Back to the shop</Cta>
        <Outline href="/contact">Get in touch</Outline>
      </StateMessage>
    );
  }

  if (order.status === "paid") {
    return (
      <>
        <ClearBag />
        <StateMessage
          as="h1"
          eyebrow="Thank you"
          title="Your order is confirmed"
          body={
            <>
              We have your payment of {formatNaira(Number(order.total_kobo))} and a confirmation is
              on its way to {order.email}. Your reference is {order.reference}.
            </>
          }
        >
          <Cta href="/shop">Continue shopping</Cta>
        </StateMessage>
      </>
    );
  }

  if (mismatch) {
    // Money moved, but not the amount this order is for. Never tell this shopper
    // "nothing was taken", and never invite a second payment.
    return (
      <StateMessage
        as="h1"
        eyebrow="Payment"
        tone="fault"
        title="We received a payment we need to check"
        body={
          <>
            Paystack has confirmed a payment for reference {reference}, but it does not match the
            order total, so we have paused the order. Please do not pay again. We will email you
            shortly, or you can reach us now with the reference.
          </>
        }
      >
        <Outline href="/contact">Get in touch</Outline>
      </StateMessage>
    );
  }

  // Paystack unreachable, or a transfer or USSD payment still on its way. The money
  // may well be moving: saying "nothing was taken" here is how a shopper ends up
  // paying twice. The webhook (or the daily reconciliation) finishes the order.
  const unsettled =
    verifiedStatus === null ||
    ["ongoing", "pending", "processing", "queued"].includes(verifiedStatus);

  if (unsettled && order.status === "pending") {
    return (
      <StateMessage
        as="h1"
        eyebrow="Payment"
        title="We are confirming your payment"
        body={
          <>
            Paystack has not confirmed reference {reference} yet. This usually takes a minute,
            longer for a bank transfer. Please do not pay again: we will email {order.email} the
            moment it lands.
          </>
        }
      >
        <Cta href={`/checkout/callback?reference=${encodeURIComponent(reference)}`}>
          Check again
        </Cta>
        <Outline href="/contact">Get in touch</Outline>
      </StateMessage>
    );
  }

  return (
    <StateMessage
      as="h1"
      eyebrow="Payment"
      tone="fault"
      title="That payment did not go through"
      body={
        <>
          Paystack has not taken any money for this order. Your bag is still here if you would like
          to try again — and if you think you were charged, email us with the reference {reference}{" "}
          and we will check.
        </>
      }
    >
      <Cta href="/checkout">Try again</Cta>
      <Outline href="/contact">Get in touch</Outline>
    </StateMessage>
  );
}
