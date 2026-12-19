import type { Metadata } from "next";

import { liveSessions, pulse, tableSizes, wounds } from "@/lib/admin/platform";
import { requireSuperuser } from "@/lib/auth/superuser";
import { isEmailConfigured, isSandboxSender, isValidSender } from "@/lib/email/send";
import { isLiveKey, isPaystackConfigured } from "@/lib/paystack/client";
import { isProductionSite, siteOrigin } from "@/lib/site";
import { sanityAccess } from "@/sanity/lib/writeClient";
import { dateAndTime as when } from "@/lib/admin/when";
import { databaseEndpoint } from "@/lib/db";

import s from "./panels.module.css";

export const metadata: Metadata = { title: "Platform" };

export const dynamic = "force-dynamic";

function bytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(0)} KB`;
  return `${(value / 1024 ** 2).toFixed(1)} MB`;
}

export default async function PlatformPage() {
  await requireSuperuser();

  const [beat, sizes, sessions, problems, sanity] = await Promise.all([
    pulse(),
    tableSizes(),
    liveSessions(),
    wounds(),
    sanityAccess(),
  ]);

  const totalBytes = sizes.reduce((total, row) => total + row.bytes, 0);

  const services = [
    {
      name: "Database",
      state: {
        pooled: "Neon Postgres, through the pooler",
        direct:
          "Neon Postgres, direct endpoint — switch DATABASE_URL to the -pooler host in Vercel so a busy hour cannot run out of connections",
        other: "Postgres (not Neon)",
        none: "DATABASE_URL is not set",
      }[databaseEndpoint],
      good: databaseEndpoint === "pooled" || databaseEndpoint === "other",
    },
    {
      name: "Payments",
      state: !isPaystackConfigured ? "no key" : isLiveKey ? "live" : "test mode",
      good: isPaystackConfigured,
    },
    {
      name: "Email",
      state: !isEmailConfigured
        ? "no key — nothing sends"
        : !isValidSender
          ? "EMAIL_FROM has no address — nothing sends"
          : isSandboxSender
            ? "test sender — only reaches the Resend account owner"
            : "Resend",
      good: isEmailConfigured && isValidSender && !isSandboxSender,
    },
    {
      // The catalogue editor's only credential. Staff never sign in to Sanity, so if
      // this is wrong nobody can add a product — Studio is not a fallback for them.
      name: "Catalogue",
      state: {
        ok: "Sanity token can read and write",
        missing: "no SANITY_API_WRITE_TOKEN — the catalogue cannot load",
        rejected: "Sanity rejects SANITY_API_WRITE_TOKEN — the catalogue cannot load",
        "read-only": "token is read-only — saves will fail (needs Editor)",
        unreachable: "Sanity did not answer",
      }[sanity],
      good: sanity === "ok",
    },
    { name: "Origin", state: siteOrigin, good: isProductionSite },
  ];

  return (
    <>
      <h1 className={s.title}>Platform</h1>
      <p className={s.lede}>Everything the shop admin is not allowed to see.</p>

      <ul className={s.tiles}>
        <li className={s.tile}>
          <span className={s.tileLabel}>Events today</span>
          <span className={s.tileValue}>{beat.eventsToday.toLocaleString("en-NG")}</span>
          <span className={s.tileNote}>{beat.eventsWeek.toLocaleString("en-NG")} this week</span>
        </li>
        <li className={s.tile}>
          <span className={s.tileLabel}>Visitors</span>
          <span className={s.tileValue}>{beat.browserSessionsWeek}</span>
          <span className={s.tileNote}>sessions, 7 days</span>
        </li>
        <li className={s.tile}>
          <span className={s.tileLabel}>Orders</span>
          <span className={s.tileValue}>{beat.ordersWeek}</span>
          <span className={s.tileNote}>{beat.contactWeek} contact messages</span>
        </li>
        <li className={s.tile}>
          <span className={s.tileLabel}>Storage</span>
          <span className={s.tileValue}>{bytes(totalBytes)}</span>
          {/* Neon's free plan stops writes at 0.5 GB. Analytics is the table that
              grows; the daily housekeeping keeps it to a little over a year. */}
          <span className={s.tileNote}>
            {sizes.length} tables · {Math.round((totalBytes / (512 * 1024 ** 2)) * 100)}% of the
            free 0.5 GB
          </span>
        </li>
      </ul>

      <section className={s.panel}>
        <h2 className={s.panelTitle}>Services</h2>
        <ul className={s.services}>
          {services.map((service) => (
            <li key={service.name} className={s.service} data-good={service.good || undefined}>
              <span className={s.serviceName}>{service.name}</span>
              <span className={s.serviceState}>{service.state}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={s.panel}>
        <div className={s.panelHead}>
          <h2 className={s.panelTitle}>Unresolved</h2>
          <span className={s.count}>{problems.length}</span>
        </div>
        {problems.length === 0 ? (
          <p className={s.quiet}>
            Nothing broken. No unadjusted stock, no unsent email, no stuck refund.
          </p>
        ) : (
          <ul className={s.wounds}>
            {problems.map((problem, index) => (
              <li key={index} className={s.wound}>
                <span className={s.woundKind} data-kind={problem.kind}>
                  {problem.kind}
                </span>
                <span className={s.woundDetail}>{problem.detail}</span>
                <span className={s.woundRef}>{problem.reference ?? "—"}</span>
                <span className={s.woundWhen}>{when(problem.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={s.pair}>
        <section className={s.panel}>
          <div className={s.panelHead}>
            <h2 className={s.panelTitle}>Signed in now</h2>
            <span className={s.count}>{sessions.length}</span>
          </div>
          {sessions.length === 0 ? (
            <p className={s.quiet}>Nobody.</p>
          ) : (
            <ul className={s.rows}>
              {sessions.map((session, index) => (
                <li key={index} className={s.row}>
                  <span className={s.rowMain}>
                    {session.email}
                    <span className={s.rowSub}>{session.tier}</span>
                  </span>
                  <span className={s.rowSide}>
                    since {when(session.createdAt)}
                    <span className={s.rowSub}>until {when(session.expiresAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={s.panel}>
          <h2 className={s.panelTitle}>Tables</h2>
          <ul className={s.rows}>
            {sizes.map((size) => (
              <li key={size.table} className={s.row}>
                <span className={s.rowMain}>{size.table}</span>
                <span className={s.rowSide}>
                  {bytes(size.bytes)}
                  <span className={s.rowSub}>~{size.rows.toLocaleString("en-NG")} rows</span>
                </span>
              </li>
            ))}
          </ul>
          {/* reltuples is the planner's estimate, refreshed by autovacuum rather than
              counted, so it lags after a big insert. Cheap, and close enough to spot
              a table growing when it should not be. */}
          <p className={s.footnote}>Row counts are the planner&rsquo;s estimate, not a count.</p>
        </section>
      </div>
    </>
  );
}
