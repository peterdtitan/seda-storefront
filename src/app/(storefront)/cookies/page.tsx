import type { Metadata } from "next";
import Link from "next/link";

import { CookieSettingsButton } from "@/components/consent/CookieSettingsButton";
import { LegalPage, PolicyTable } from "@/components/legal/LegalPage";

import c from "./cookies.module.css";

export const metadata: Metadata = {
  title: "Cookie policy",
  description:
    "The cookies and browser storage pieceofseda.com uses, and how to change your choice.",
  alternates: { canonical: "/cookies" },
};

type Item = { name: string; kind: string; purpose: string; lasts: string };

const ESSENTIAL: Item[] = [
  {
    name: "seda_bag",
    kind: "Cookie",
    purpose: "Remembers what is in your bag.",
    lasts: "30 days",
  },
  {
    name: "seda.consent",
    kind: "Local storage",
    purpose: "Remembers your answer to the cookie banner.",
    lasts: "Until you clear it",
  },
  {
    name: "seda.newsletter",
    kind: "Local storage",
    purpose:
      "Remembers when the newsletter invitation was last shown and whether you joined, so it does not keep coming back.",
    lasts: "Until you clear it",
  },
  {
    name: "seda.newsletter.session",
    kind: "Session storage",
    purpose: "Stops the newsletter invitation appearing twice in one visit.",
    lasts: "Until you close the tab",
  },
  {
    name: "seda.ann.…",
    kind: "Local storage",
    purpose: "Remembers that you closed the announcement bar.",
    lasts: "Until you clear it",
  },
];

const ANALYTICS: Item[] = [
  {
    name: "seda.vid",
    kind: "Local storage",
    purpose:
      "A random ID that tells one returning browser from another. It is not your name or email.",
    lasts: "Until you clear it or turn analytics off",
  },
  {
    name: "seda.sid",
    kind: "Session storage",
    purpose: "A random ID that groups the pages of one visit.",
    lasts: "Until you close the tab",
  },
];

function Table({ label, items }: { label: string; items: Item[] }) {
  return (
    <PolicyTable label={label}>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Type</th>
          <th scope="col">What it does</th>
          <th scope="col">How long</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.name}>
            <td>
              <code>{item.name}</code>
            </td>
            <td>{item.kind}</td>
            <td>{item.purpose}</td>
            <td>{item.lasts}</td>
          </tr>
        ))}
      </tbody>
    </PolicyTable>
  );
}

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie policy"
      path="/cookies"
      intro={
        <p>
          Cookies and browser storage are small pieces of information a website keeps in your
          browser. We use a few to make the shop work, and, only if you allow it, two more to
          understand how the shop is used. We use no advertising or social media trackers.
        </p>
      }
    >
      <h2>Your choice</h2>
      <p>
        The banner you see on your first visit asks whether analytics may run. Nothing in the
        analytics list below is stored or sent until you say yes. You can change your mind at any
        time; turning analytics off deletes its IDs from your browser.
      </p>
      <p>
        <CookieSettingsButton className={c.settings} />
      </p>

      <h2>Essential</h2>
      <p>
        The shop cannot work without these, so they do not need your consent. None of them is used
        to follow you around the web.
      </p>
      <Table label="Essential storage" items={ESSENTIAL} />

      <h2>Analytics (only with your consent)</h2>
      <p>
        Our own first-party analytics, stored in our database and not shared with an analytics
        company. They record the pages and products viewed, what goes into a bag, and the site that
        sent you. The data is deleted after 400 days. More in our{" "}
        <Link href="/privacy">privacy notice</Link>.
      </p>
      <Table label="Analytics storage" items={ANALYTICS} />

      <h2>Paying with Paystack</h2>
      <p>
        When you pay, you move to Paystack&rsquo;s own checkout page, which sets the cookies it
        needs for a secure payment. Those are covered by{" "}
        <a href="https://paystack.com/privacy" rel="noreferrer noopener">
          Paystack&rsquo;s privacy policy
        </a>
        , not this one.
      </p>

      <h2>Clearing them yourself</h2>
      <p>
        Every browser lets you delete cookies and site data in its settings. If you clear them, your
        bag empties and the cookie banner asks again on your next visit.
      </p>
    </LegalPage>
  );
}
