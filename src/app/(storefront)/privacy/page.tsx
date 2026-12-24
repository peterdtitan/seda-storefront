import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, PolicyTable, StudioEmail } from "@/components/legal/LegalPage";
import { POLICY } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: "What personal data Șèdá collects, why, who it is shared with, and your rights.",
  alternates: { canonical: "/privacy" },
};

const USES = [
  {
    what: "Orders: your name, email, phone number, delivery address, what you bought, the amount, and the payment's status and reference. From Paystack: the payment method and, for a card, its type and last four digits.",
    why: "To take payment, deliver your order, send your receipt and handle returns and refunds.",
    basis: "Performing our contract with you; keeping records the law requires.",
    kept: "For as long as tax and accounting law requires us to keep sales records, generally six years.",
  },
  {
    what: "Messages: your name, email and message from the contact form, with the country your connection comes from and your browser type.",
    why: "To answer you, and to keep automated spam out of the inbox.",
    basis: "Our legitimate interest in answering the people who write to us.",
    kept: `Up to ${POLICY.retention.messagesMonths} months, then deleted automatically.`,
  },
  {
    what: "Newsletter: your email address, when you joined, which form you used and your country.",
    why: "To email you about new pieces, restocks and studio news.",
    basis: "Your consent, which you can withdraw at any time.",
    kept: "Until you unsubscribe. After that we keep only your address and the date you left, so we never email you again by mistake.",
  },
  {
    what: "Site analytics, only if you allow them: a random visitor ID and session ID, the pages and products you view, what you add to your bag, the site that sent you, campaign tags in the link, your country and browser type.",
    why: "To see what people look at and where the shop is hard to use.",
    basis: "Your consent, given in the cookie banner and changeable in Cookie settings.",
    kept: `${POLICY.retention.analyticsDays} days, then deleted automatically.`,
  },
];

const PROCESSORS = [
  [
    "Paystack",
    "Takes card, bank and transfer payments. Card details go to Paystack, never to us.",
    "Nigeria",
  ],
  ["Vercel", "Hosts the website.", "United States and a global network"],
  ["Neon", "Hosts our database (orders, messages, newsletter list, analytics).", "United States"],
  ["Resend", "Sends order receipts and other emails from the shop.", "United States"],
  [
    "Google (Gmail)",
    "The studio's email inbox, where your messages and replies live.",
    "United States and elsewhere",
  ],
  [
    "Delivery partners",
    "Receive your name, phone number and address to deliver your order.",
    "Nigeria, or the destination country",
  ],
] as const;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy notice"
      path="/privacy"
      intro={
        <p>
          This notice explains what personal data {POLICY.business} collects when you visit
          pieceofseda.com, shop with us or write to us, why we collect it, and what you can ask us
          to do with it. We follow the Nigeria Data Protection Act 2023.
        </p>
      }
    >
      <h2>Who we are</h2>
      <p>
        {POLICY.registeredName ?? POLICY.business}, a fashion studio in Lagos and Abuja, Nigeria, is
        responsible for your personal data (the &ldquo;data controller&rdquo;).
        {POLICY.registeredAddress
          ? ` Our registered address is ${POLICY.registeredAddress}.`
          : ""}{" "}
        For anything about your data, write to <StudioEmail /> or call{" "}
        <a href={`tel:${POLICY.phone}`}>{POLICY.phone}</a>.
      </p>

      <h2>What we collect, and why</h2>
      <p>We collect only what we need for each of these purposes.</p>
      <PolicyTable label="What we collect">
        <thead>
          <tr>
            <th scope="col">What</th>
            <th scope="col">Why</th>
            <th scope="col">Lawful basis</th>
            <th scope="col">How long we keep it</th>
          </tr>
        </thead>
        <tbody>
          {USES.map((use) => (
            <tr key={use.what}>
              <td>{use.what}</td>
              <td>{use.why}</td>
              <td>{use.basis}</td>
              <td>{use.kept}</td>
            </tr>
          ))}
        </tbody>
      </PolicyTable>
      <p>
        Our hosting provider also keeps short-lived technical logs, which include IP addresses, to
        keep the site running and secure. We do not store your IP address in our own database.
      </p>
      <p>
        You do not have to give us any of this. Without the details at checkout, though, we cannot
        take or deliver an order, and without an email address we cannot reply to a message.
      </p>

      <h2>Payments</h2>
      <p>
        Payments are handled by Paystack on its own secure pages. Your full card number, expiry date
        and security code go to Paystack and never reach us. Paystack&rsquo;s use of your data is
        covered by{" "}
        <a href="https://paystack.com/privacy" rel="noreferrer noopener">
          its own privacy policy
        </a>
        .
      </p>

      <h2>Who we share it with</h2>
      <p>
        We do not sell your personal data, and we do not share it for advertising. We use these
        providers to run the shop. Each one handles your data only on our instructions and for the
        purpose listed.
      </p>
      <PolicyTable label="Our providers">
        <thead>
          <tr>
            <th scope="col">Provider</th>
            <th scope="col">What they do for us</th>
            <th scope="col">Where</th>
          </tr>
        </thead>
        <tbody>
          {PROCESSORS.map(([name, role, where]) => (
            <tr key={name}>
              <td>{name}</td>
              <td>{role}</td>
              <td>{where}</td>
            </tr>
          ))}
        </tbody>
      </PolicyTable>
      <p>
        We may also disclose personal data when the law requires it, for example to a court, the
        police or a tax authority.
      </p>

      <h2>Transfers outside Nigeria</h2>
      <p>
        Several of these providers store data outside Nigeria, mostly in the United States. When
        your data leaves Nigeria we rely on the safeguards the Nigeria Data Protection Act allows,
        such as the providers&rsquo; contractual commitments to protect it. Write to us if you would
        like to know more about a particular transfer.
      </p>

      <h2>Your rights</h2>
      <p>You can ask us to:</p>
      <ul>
        <li>tell you what personal data we hold about you and give you a copy;</li>
        <li>correct anything that is wrong or incomplete;</li>
        <li>delete your data, where we are not required to keep it;</li>
        <li>restrict how we use it, or object to a use based on our legitimate interests;</li>
        <li>send it to you, or to someone else, in a common electronic format;</li>
        <li>stop using it where you gave consent. This does not undo what was done before.</li>
      </ul>
      <p>
        Write to <StudioEmail /> from the address we know you by, or tell us how else we can confirm
        it is you. We will answer within 30 days, and there is no charge.
      </p>
      <p>
        To leave the newsletter, use the unsubscribe link in any newsletter or write to us. To turn
        analytics on or off, use <strong>Cookie settings</strong> at the foot of any page, and see
        our <Link href="/cookies">cookie policy</Link>.
      </p>
      <p>
        We do not make decisions about you by automated means alone, and we do not build profiles of
        you for advertising.
      </p>

      <h2>Complaints</h2>
      <p>
        If you are unhappy with how we handled your data, please tell us first so we can put it
        right. You also have the right to complain to the Nigeria Data Protection Commission at{" "}
        <a href="https://ndpc.gov.ng" rel="noreferrer noopener">
          ndpc.gov.ng
        </a>
        .
      </p>

      <h2>Keeping it safe</h2>
      <p>
        The site runs over an encrypted connection. Our admin tools need a personal sign-in link,
        and each member of staff sees only what their role needs. If a breach puts your data at
        risk, we will tell the Nigeria Data Protection Commission within 72 hours of finding out,
        and tell you without delay where it is likely to harm you.
      </p>

      <h2>Children</h2>
      <p>
        The shop is meant for adults. We do not knowingly collect personal data from anyone under
        18. If you think a child has given us their details, write to us and we will delete them.
      </p>

      <h2>Changes to this notice</h2>
      <p>
        When this notice changes, we will update the date at the top. If a change affects how we use
        data you have already given us, we will tell you before it takes effect.
      </p>
    </LegalPage>
  );
}
