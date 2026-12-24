import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, PolicyTable, StudioEmail } from "@/components/legal/LegalPage";
import { POLICY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Shipping",
  description: "Free delivery in Lagos. Delivery across Nigeria and abroad, quoted by email.",
  alternates: { canonical: "/shipping" },
};

export default function ShippingPage() {
  return (
    <LegalPage
      title="Shipping"
      path="/shipping"
      intro={
        <p>
          Delivery in Lagos is free. We deliver across Nigeria and abroad too: for those orders we
          email you the delivery fee for your address after you order, before anything is sent.
        </p>
      }
    >
      <h2>Where we deliver, and how long it takes</h2>
      <PolicyTable label="Delivery times">
        <thead>
          <tr>
            <th scope="col">Destination</th>
            <th scope="col">Delivery fee</th>
            <th scope="col">Usual time</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Lagos</td>
            <td>{POLICY.delivery.lagos}</td>
            <td>We confirm the day by email</td>
          </tr>
          <tr>
            <td>Elsewhere in Nigeria</td>
            <td>Quoted by email after you order</td>
            <td>{POLICY.delivery.nationwide}</td>
          </tr>
          <tr>
            <td>International</td>
            <td>Quoted by email after you order</td>
            <td>{POLICY.delivery.international}</td>
          </tr>
        </tbody>
      </PolicyTable>
      <p>
        Times are counted from dispatch and are a guide, not a promise: couriers, public holidays
        and customs can add days. Pieces are made in short runs, so if anything delays yours we will
        tell you.
      </p>

      <h2>Delivery outside Lagos</h2>
      <p>
        Checkout does not charge delivery. For an address outside Lagos, we email you within two
        working days with the fee for your address and how to pay it. We send your order once it is
        paid. If you would rather not go ahead, tell us and we will cancel the order and refund you
        in full.
      </p>

      <h2>International orders</h2>
      <p>
        Import duties, taxes and customs charges in your country are not included in our prices or
        delivery fee, and are yours to pay when they are due. We are happy to tell you what we know
        about your destination before you order.
      </p>

      <h2>Tracking and receiving your order</h2>
      <p>
        We email you when your order is out for delivery, and again when it has been delivered.
        Please make sure the phone number at checkout is one the courier can reach. If an order
        comes back to us because the address was wrong or nobody could be reached, we will arrange
        another delivery, and may ask you to cover its cost.
      </p>

      <h2>Something wrong?</h2>
      <p>
        If your parcel arrives damaged or something is missing, write to <StudioEmail /> within 48
        hours with your order reference and a photo, and we will put it right. Returns are covered
        in our <Link href="/returns">returns policy</Link>.
      </p>
    </LegalPage>
  );
}
