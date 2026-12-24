import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, StudioEmail } from "@/components/legal/LegalPage";
import { POLICY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Returns",
  description: `Return unworn pieces within ${POLICY.returnDays} days of delivery for a refund.`,
  alternates: { canonical: "/returns" },
};

export default function ReturnsPage() {
  const days = POLICY.returnDays;
  return (
    <LegalPage
      title="Returns"
      path="/returns"
      intro={
        <p>
          If a piece is not right, you can return it within {days} days of delivery for a refund, as
          long as it is unworn, unwashed and still has its tags.
        </p>
      }
    >
      <h2>How to return something</h2>
      <ol>
        <li>
          Write to <StudioEmail /> within {days} days of delivery with your order reference and what
          you are returning.
        </li>
        <li>We reply with the return address and anything else you need.</li>
        <li>
          Send the piece back unworn, unwashed, with its tags and in its original packaging where
          you still have it.
        </li>
      </ol>

      <h2>Return delivery</h2>
      <p>
        You pay for sending a return, unless the piece is faulty or we sent the wrong one. In those
        cases we cover it. We recommend a tracked service: we cannot refund a parcel that does not
        reach us.
      </p>

      <h2>Refunds</h2>
      <p>
        Once the piece arrives and we have checked it, we refund the price you paid, through
        Paystack, to the card or account you paid with. We aim to send it within five working days
        of receiving the return; your bank may take a few more days to show it.
      </p>
      <p>
        A delivery fee you paid is refunded when the piece is faulty or wrong. For other returns, it
        is not.
      </p>

      <h2>Exchanges</h2>
      <p>
        For a different size or colour, return the piece for a refund and place a new order, or
        write to us and we will help where stock allows.
      </p>

      <h2>What we cannot take back</h2>
      <ul>
        <li>pieces that have been worn, washed or altered, or have had their tags removed;</li>
        <li>custom or made-to-order pieces;</li>
        <li>anything returned more than {days} days after delivery.</li>
      </ul>
      <p>
        These limits do not apply to faulty pieces. Your rights under Nigerian consumer law,
        including the Federal Competition and Consumer Protection Act 2018, are not affected.
      </p>

      <h2>Faulty pieces</h2>
      <p>
        Every piece is hand-dyed, so small differences in colour and pattern from the photos and
        from one piece to the next are part of the craft, not a fault. If a piece has a real defect,
        such as a broken seam, a hole or a failed zip, write to us with a photo. We will repair it,
        replace it, or refund you in full, including delivery both ways.
      </p>

      <p>
        Read our <Link href="/terms">terms of sale</Link> for the rest of how orders work.
      </p>
    </LegalPage>
  );
}
