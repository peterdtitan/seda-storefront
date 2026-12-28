import Link from "next/link";

import { CookieSettingsButton } from "@/components/consent/CookieSettingsButton";
import { NewsletterForm } from "@/components/newsletter/NewsletterForm";
import { Logo } from "@/components/ui/Logo";
import { PoweredBy } from "@/components/ui/PoweredBy";
import { BrandBody } from "@/components/ui/Text";

import s from "./Footer.module.css";

export type FooterCopy = {
  tagline: string | null;
  categories: { title: string; slug: string }[] | null;
};

type Column = { heading: string; items: { label: string; href: string }[] };

const STUDIO_COLUMN: Column = {
  heading: "Studio",
  items: [
    { label: "Our Story", href: "/story" },
    { label: "Process", href: "/story#process" },
    { label: "Stockist enquiries", href: "/contact" },
  ],
};

const HELP_COLUMN: Column = {
  heading: "Help",
  items: [
    { label: "Size guide", href: "/size-guide" },
    { label: "Shipping", href: "/shipping" },
    { label: "Returns", href: "/returns" },
    { label: "Contact", href: "/contact" },
  ],
};

/** Each category with pieces in it links to its shelf; the whole shop is always last.
 * If the CMS cannot be reached, the column is just the shop. */
function shopColumn(categories: FooterCopy["categories"]): Column {
  return {
    heading: "Shop",
    items: [
      ...(categories ?? []).map((category) => ({
        label: category.title,
        href: `/shop?category=${encodeURIComponent(category.slug)}`,
      })),
      { label: "Shop all", href: "/shop" },
    ],
  };
}

const LEGAL = [
  { label: "Shipping", href: "/shipping" },
  { label: "Returns", href: "/returns" },
  { label: "Terms of sale", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
  { label: "Cookies", href: "/cookies" },
];

export function Footer({
  tagline,
  categories,
}: {
  tagline: string;
  categories: FooterCopy["categories"];
}) {
  const columns = [shopColumn(categories), STUDIO_COLUMN, HELP_COLUMN];
  return (
    <footer className={s.footer} data-theme="ink">
      <div className={s.top}>
        <div className={s.brand}>
          <Logo tone="cream" height={24} />
          <BrandBody colour="var(--seda-cream)" max="32ch" className={s.tagline}>
            {tagline}
          </BrandBody>
        </div>

        <div className={s.columns}>
          {columns.map((column) => (
            <div key={column.heading} className={s.column}>
              <h2>{column.heading}</h2>
              <div className={s.columnItems}>
                {column.items.map((item) => (
                  <Link key={item.label} href={item.href}>
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className={s.newsletter}>
          <h2 id="newsletter-heading">Newsletter</h2>
          <NewsletterForm source="footer" labelledBy="newsletter-heading" />
        </div>
      </div>

      <nav className={s.legal} aria-label="Policies">
        {LEGAL.map((item) => (
          <Link key={item.href} href={item.href}>
            {item.label}
          </Link>
        ))}
        <CookieSettingsButton className={s.legalButton} />
      </nav>

      <div className={s.bottom}>
        <span>Wear Șèdá</span>
        <PoweredBy tone="cream" />
        <span className={s.year}>{new Date().getFullYear()}</span>
      </div>
    </footer>
  );
}
