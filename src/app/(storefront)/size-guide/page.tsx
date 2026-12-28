import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, PolicyTable } from "@/components/legal/LegalPage";
import { POLICY } from "@/lib/legal";
import { sanityFetch } from "@/sanity/lib/client";
import { SIZE_GUIDE_QUERY } from "@/sanity/lib/queries";

export const metadata: Metadata = {
  title: "Size guide",
  description: "How Șèdá pieces are sized, how to measure yourself, and what to do between sizes.",
  alternates: { canonical: "/size-guide" },
};

type Row = {
  _key: string;
  size: string;
  chest?: string | null;
  waist?: string | null;
  hips?: string | null;
  inseam?: string | null;
};

const COLUMNS = [
  { field: "chest", label: "Chest" },
  { field: "waist", label: "Waist" },
  { field: "hips", label: "Hips" },
  { field: "inseam", label: "Inseam" },
] as const;

export default async function SizeGuidePage() {
  const copy = await sanityFetch<{ sizeGuideIntro?: string | null; sizeGuideRows?: Row[] | null }>(
    SIZE_GUIDE_QUERY,
  );
  const rows = (copy?.sizeGuideRows ?? []).filter((row) => row.size?.trim());
  // A column nobody filled in (no inseam for a guide that is all tops) is left out
  // rather than shown as a row of dashes.
  const columns = COLUMNS.filter(({ field }) => rows.some((row) => row[field]?.trim()));
  const intro = copy?.sizeGuideIntro?.trim();

  return (
    <LegalPage
      title="Size guide"
      path="/size-guide"
      eyebrow="Help"
      dated={false}
      intro={
        <p>
          {intro ||
            "Most pieces come in four sizes, S to XL. Some, such as bags, are one size and have nothing to choose."}
        </p>
      }
    >
      <h2>Measurements</h2>
      {rows.length > 0 && columns.length > 0 ? (
        <>
          <p>In centimetres.</p>
          <PolicyTable label="Measurements by size, in centimetres">
            <thead>
              <tr>
                <th scope="col">Size</th>
                {columns.map((column) => (
                  <th key={column.field} scope="col">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._key}>
                  <th scope="row">{row.size}</th>
                  {columns.map((column) => (
                    <td key={column.field}>{row[column.field]?.trim() || "–"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </PolicyTable>
        </>
      ) : (
        <p>
          Our full measurement chart is on its way. Until then, send us your chest, waist and hip
          measurements through the <Link href="/contact">contact page</Link> or at{" "}
          <a href={`mailto:${POLICY.email}`}>{POLICY.email}</a>, tell us which piece you are looking
          at, and we will tell you which size to order.
        </p>
      )}

      <h2>How to measure</h2>
      <p>
        Use a soft tape measure over light clothing, keeping the tape level and snug, not tight.
      </p>
      <ul>
        <li>
          <strong>Chest:</strong> around the fullest part of your chest, under your arms.
        </li>
        <li>
          <strong>Waist:</strong> around the place you wear the waistband of your trousers.
        </li>
        <li>
          <strong>Hips:</strong> around the fullest part of your hips and seat, feet together.
        </li>
        <li>
          <strong>Inseam:</strong> along the inside of your leg, from the crotch to where you want
          the hem to fall.
        </li>
      </ul>

      <h2>Between sizes?</h2>
      <p>
        Write to us before you order and tell us how you like things to fit. We know how each piece
        is cut and are happy to help.
      </p>

      <h2>One size</h2>
      <p>
        Pieces marked <strong>One size</strong> on their page, such as bags, are made in a single
        size, so there is nothing to choose.
      </p>

      <h2>If it does not fit</h2>
      <p>
        You can return unworn pieces within {POLICY.returnDays} days of delivery. Our{" "}
        <Link href="/returns">returns policy</Link> explains how.
      </p>
    </LegalPage>
  );
}
