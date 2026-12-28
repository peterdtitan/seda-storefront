import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, PolicyTable } from "@/components/legal/LegalPage";
import { POLICY } from "@/lib/legal";
import { chartAnchor } from "@/lib/sizeGuide";
import { sanityFetch } from "@/sanity/lib/client";
import { SIZE_GUIDE_QUERY } from "@/sanity/lib/queries";

import s from "./size-guide.module.css";

export const metadata: Metadata = {
  title: "Size guide",
  description: "Measurements and fit notes for every Șèdá piece, and what to do between sizes.",
  alternates: { canonical: "/size-guide" },
};

type Chart = {
  _key: string;
  title: string;
  columns?: string[] | null;
  rows?: { _key: string; cells?: string[] | null }[] | null;
  notes?: string[] | null;
};

const DEFAULT_INTRO =
  "Each piece has its own chart. The measurements are of the garment itself, in inches, not of your body. The recommended UK size is the quickest guide; to be sure, measure a similar piece you own and like the fit of, and compare.";

export default async function SizeGuidePage() {
  const copy = await sanityFetch<{ sizeGuideIntro?: string | null; sizeCharts?: Chart[] | null }>(
    SIZE_GUIDE_QUERY,
  );
  const charts = (copy?.sizeCharts ?? []).filter(
    (chart) => chart.title?.trim() && (chart.columns?.length ?? 0) >= 2 && chart.rows?.length,
  );
  const intro = copy?.sizeGuideIntro?.trim() || DEFAULT_INTRO;

  return (
    <LegalPage
      title="Size guide"
      path="/size-guide"
      eyebrow="Help"
      dated={false}
      intro={<p>{intro}</p>}
    >
      {charts.length > 0 && (
        <nav aria-label="Charts on this page" className={s.jump}>
          {charts.map((chart) => (
            <a key={chart._key} href={`#${chartAnchor(chart.title)}`}>
              {chart.title}
            </a>
          ))}
        </nav>
      )}

      {charts.length > 0 ? (
        charts.map((chart) => {
          const columns = chart.columns ?? [];
          return (
            <section
              key={chart._key}
              id={chartAnchor(chart.title)}
              className={s.chart}
              aria-labelledby={`${chartAnchor(chart.title)}-title`}
            >
              <h2 id={`${chartAnchor(chart.title)}-title`}>{chart.title}</h2>
              <PolicyTable label={`${chart.title} measurements`}>
                <thead>
                  <tr>
                    {columns.map((column, i) => (
                      <th key={i} scope="col">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(chart.rows ?? []).map((row) => (
                    <tr key={row._key}>
                      {columns.map((_, i) =>
                        // The first cell names the row (a size, or a measurement), so
                        // a screen reader announces it with every value along the row.
                        i === 0 ? (
                          <th key={i} scope="row">
                            {row.cells?.[0] ?? ""}
                          </th>
                        ) : (
                          <td key={i}>{row.cells?.[i]?.trim() || "–"}</td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </PolicyTable>
              {chart.notes && chart.notes.length > 0 && (
                <>
                  <h3>Fit notes</h3>
                  <ul>
                    {chart.notes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          );
        })
      ) : (
        <>
          <h2>Measurements</h2>
          <p>
            Our measurement charts are on their way. Until then, send us your measurements through
            the <Link href="/contact">contact page</Link> or at{" "}
            <a href={`mailto:${POLICY.email}`}>{POLICY.email}</a>, tell us which piece you are
            looking at, and we will tell you which size to order.
          </p>
        </>
      )}

      <h2>Measuring a piece you own</h2>
      <p>
        Lay it flat and use a soft tape measure. Waist, hip and chest are measured all the way
        round, so double a measurement taken across a flat garment.
      </p>
      <ul>
        <li>
          <strong>Waist:</strong> around the top of the waistband.
        </li>
        <li>
          <strong>Hip:</strong> around the widest part of the seat.
        </li>
        <li>
          <strong>Length (trousers):</strong> from the top of the waistband to the hem.
        </li>
        <li>
          <strong>Chest:</strong> around the shirt, just below the armholes.
        </li>
        <li>
          <strong>Shoulder:</strong> straight across the back, from one shoulder seam to the other.
        </li>
        <li>
          <strong>Shirt length:</strong> from the highest point of the shoulder to the hem.
        </li>
        <li>
          <strong>Sleeve length:</strong> from the shoulder seam to the end of the sleeve.
        </li>
      </ul>

      <h2>Between sizes?</h2>
      <p>
        Check the fit notes for the piece, or write to us and tell us how you like things to fit. We
        know how each piece is cut and are happy to help.
      </p>

      <h2>If it does not fit</h2>
      <p>
        You can return unworn pieces within {POLICY.returnDays} days of delivery. Our{" "}
        <Link href="/returns">returns policy</Link> explains how.
      </p>
    </LegalPage>
  );
}
