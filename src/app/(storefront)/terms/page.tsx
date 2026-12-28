import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, StudioEmail } from "@/components/legal/LegalPage";
import { POLICY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of sale",
  description: "How ordering from Șèdá works: prices, payment, delivery, returns and your rights.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of sale"
      path="/terms"
      intro={
        <p>
          These terms apply when you buy from {POLICY.business} at pieceofseda.com. Placing an order
          means you accept them, so please read them first. Questions go to <StudioEmail />.
        </p>
      }
    >
      <h2>Who you are buying from</h2>
      <p>
        {POLICY.registeredName ?? POLICY.business}, a fashion studio in Lagos and Abuja, Nigeria.
        {POLICY.registeredAddress
          ? ` Registered address: ${POLICY.registeredAddress}.`
          : ""} Email <StudioEmail />, phone <a href={`tel:${POLICY.phone}`}>{POLICY.phone}</a>.
      </p>

      <h2>Ordering</h2>
      <p>
        You must be 18 or over to place an order. Your order is accepted, and our contract with you
        is made, when your payment is confirmed and we email you the order confirmation.
      </p>
      <p>
        Pieces are made in short runs. If something you paid for turns out to be unavailable, or a
        price on the site was plainly wrong, we will tell you and refund you in full for anything we
        cannot supply.
      </p>

      <h2>Prices and payment</h2>
      <p>
        Prices are in Nigerian naira (₦) and are the prices you pay for the pieces. Delivery is not
        included: the fee for your address is confirmed after checkout and billed separately, as set
        out in our <Link href="/shipping">shipping policy</Link>, and nothing is sent until you have
        agreed to it.
      </p>
      <p>
        Payment is taken by Paystack by card, bank transfer or the other methods it offers at
        checkout. Your order is not confirmed until Paystack confirms the payment.
      </p>

      <h2>Pieces and colours</h2>
      <p>
        Every piece is hand-dyed Adire. We photograph them as faithfully as we can, but colour and
        pattern vary from piece to piece and from screen to screen. That variation is part of the
        work, not a fault.
      </p>

      <h2>Delivery</h2>
      <p>
        Delivery times are in our <Link href="/shipping">shipping policy</Link>. They are a guide:
        if we cannot deliver within a reasonable time, you can cancel and we will refund you in
        full. The pieces become yours, and your responsibility, once delivered to the address you
        gave.
      </p>

      <h2>Returns and refunds</h2>
      <p>
        You can return unworn pieces within {POLICY.returnDays} days of delivery. Our{" "}
        <Link href="/returns">returns policy</Link> explains how, what we cannot take back, and how
        faulty pieces are handled.
      </p>

      <h2>Your rights</h2>
      <p>
        Nothing in these terms takes away the rights you have under Nigerian consumer law, including
        the Federal Competition and Consumer Protection Act 2018. Where these terms and the law
        differ, the law wins.
      </p>

      <h2>Our responsibility</h2>
      <p>
        We are responsible for losses you suffer that are a foreseeable result of our breaking these
        terms or failing to take reasonable care. We are not responsible for losses that were not
        foreseeable, or for business losses, since our pieces are sold for personal use. This does
        not limit our responsibility for anything the law does not allow us to limit.
      </p>

      <h2>Your personal data</h2>
      <p>
        We use the details you give at checkout to take payment, deliver your order and keep the
        records the law requires. Our <Link href="/privacy">privacy notice</Link> explains how.
      </p>

      <h2>Disputes</h2>
      <p>
        If something goes wrong, write to us first; most problems are quickest solved that way.
        These terms are governed by the laws of the Federal Republic of Nigeria, and the courts of
        Lagos State can hear any dispute about them.
      </p>

      <h2>Changes</h2>
      <p>
        We may update these terms. The version that applies to your order is the one on this page
        when you placed it.
      </p>
    </LegalPage>
  );
}
