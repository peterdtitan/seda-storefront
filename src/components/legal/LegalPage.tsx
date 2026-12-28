import Link from "next/link";
import type { ReactNode } from "react";

import { Display, Eyebrow } from "@/components/ui/Text";
import { POLICY, POLICY_LINKS } from "@/lib/legal";

import s from "./LegalPage.module.css";

export function LegalPage({
  title,
  path,
  intro,
  eyebrow = "Policies",
  dated = true,
  children,
}: {
  title: string;
  path: string;
  intro: ReactNode;
  eyebrow?: string;
  /** Policies show when they last changed; a help page does not need to. */
  dated?: boolean;
  children: ReactNode;
}) {
  return (
    <article className={s.page}>
      <header className={s.header}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <Display as="h1" className={s.title}>
          {title}
        </Display>
        {dated && <p className={s.updated}>Last updated {POLICY.updated}</p>}
        <div className={s.intro}>{intro}</div>
      </header>

      <div className={s.prose}>{children}</div>

      <nav className={s.others} aria-label="Other policies">
        <h2 className={s.othersHeading}>Other policies</h2>
        <ul>
          {POLICY_LINKS.filter((link) => link.href !== path).map((link) => (
            <li key={link.href}>
              <Link href={link.href}>{link.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}

/** A table that scrolls sideways on a phone. Focusable and named, so a keyboard user
 * can scroll it too and a screen reader announces what it holds. */
export function PolicyTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={s.tableWrap} role="region" aria-label={label} tabIndex={0}>
      <table>{children}</table>
    </div>
  );
}

/** A mailto link to the studio, for the many places a policy says "write to us". */
export function StudioEmail() {
  return <a href={`mailto:${POLICY.email}`}>{POLICY.email}</a>;
}
