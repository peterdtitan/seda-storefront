/**
 * The size run, in the order it is shown.
 *
 * It lives here rather than beside the Sanity schema because both the editor forms and
 * the schema need it, and the schema module imports the whole `sanity` package. A
 * client component reaching for SIZES through that file pulls Studio into the browser
 * bundle — so the shared constant sits in a module with no dependencies at all.
 */
export const SIZES = ["S", "M", "L", "XL"] as const;

/**
 * The single "size" of a piece that has none: a bag, a scarf, a one-size-fits-all
 * wrap. Stored as a short code because the bag cookie, order lines and stock rows all
 * carry the size as a string; shown to people as "One size" through sizeLabel.
 */
export const ONE_SIZE = "OS" as const;

export type Size = (typeof SIZES)[number] | typeof ONE_SIZE;

/** How a product is sized. Set per product, so every colourway follows it. */
export const SIZINGS = ["sized", "oneSize"] as const;
export type Sizing = (typeof SIZINGS)[number];

export const SIZING_LABEL: Record<Sizing, string> = {
  sized: "Sized (S to XL)",
  oneSize: "One size",
};

export function isSizing(value: unknown): value is Sizing {
  return typeof value === "string" && (SIZINGS as readonly string[]).includes(value);
}

const ONE_SIZE_RUN: readonly Size[] = [ONE_SIZE];

/** The rows a colourway's stock must have for this sizing, in display order. The same
 * array every time, so it can sit in a React dependency list. */
export function sizesFor(sizing: Sizing | null | undefined): readonly Size[] {
  return sizing === "oneSize" ? ONE_SIZE_RUN : SIZES;
}

/**
 * The sizing a product actually has. Products saved before the field existed have no
 * value, and a one-size stock row is evidence enough on its own.
 */
export function sizingOf(product: {
  sizing?: string | null;
  colourways?: { stock?: { size?: string | null }[] | null }[] | null;
}): Sizing {
  if (isSizing(product.sizing)) return product.sizing;
  const oneSize = product.colourways?.some((c) => c.stock?.some((row) => row.size === ONE_SIZE));
  return oneSize ? "oneSize" : "sized";
}

/** What a person reads: "One size" rather than the stored code. */
export function sizeLabel(size: string): string {
  return size === ONE_SIZE ? "One size" : size;
}

export function isSize(value: unknown): value is Size {
  return (
    typeof value === "string" &&
    ((SIZES as readonly string[]).includes(value) || value === ONE_SIZE)
  );
}
