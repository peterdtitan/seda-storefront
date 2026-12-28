import "server-only";

import type { Cart } from "@/lib/cart/types";
import { unitsInStock, type Product } from "@/lib/catalogue";
import { sanityFetch } from "@/sanity/lib/client";
import { BAG_QUERY } from "@/sanity/lib/queries";

export type PricedLine = {
  productSlug: string;
  productName: string;
  colourSlug: string;
  colourName: string;
  size: string;
  quantity: number;
  unitKobo: number;
  lineKobo: number;
};

export type PricedCart =
  | {
      ok: true;
      lines: PricedLine[];
      subtotalKobo: number;
      deliveryKobo: number;
      totalKobo: number;
    }
  | { ok: false; reason: "empty" | "unavailable" | "stock"; message: string };

/** Delivery is not charged at checkout anywhere: the fee is confirmed afterwards and
 * billed separately, and the bag, checkout and shipping page all say so. */
const DELIVERY_KOBO = 0;

/**
 * The only place a total is decided.
 *
 * The cookie holds identifiers and quantities, nothing else, so every price here is
 * read from the CMS at the moment of checkout. Stock is re-checked too: the bag page
 * may have been open for an hour, and overselling a one-off garment is worse than
 * losing the sale.
 */
export async function priceCart(cart: Cart): Promise<PricedCart> {
  if (cart.length === 0) {
    return { ok: false, reason: "empty", message: "Your bag is empty." };
  }

  // The same garment can sit on two lines (added twice from different pages). Each
  // line alone may fit the stock while together they do not, so they are checked and
  // charged as one.
  const merged = new Map<string, Cart[number]>();
  for (const line of cart) {
    const key = `${line.productSlug}\u0000${line.colourSlug}\u0000${line.size}`;
    const seen = merged.get(key);
    merged.set(key, seen ? { ...seen, quantity: seen.quantity + line.quantity } : { ...line });
  }

  const slugs = [...new Set(cart.map((line) => line.productSlug))];
  // Live, not the CDN: this decides what the shopper is charged.
  const products = await sanityFetch<Product[]>(BAG_QUERY, { slugs }, { live: true });

  if (!products) {
    return {
      ok: false,
      reason: "unavailable",
      message: "We cannot price your bag right now. Please try again in a moment.",
    };
  }

  const lines: PricedLine[] = [];

  for (const line of merged.values()) {
    const product = products.find((p) => p.slug === line.productSlug);
    const colourway = product?.colourways?.find((c) => c.slug === line.colourSlug);
    // A price that is missing, zero or fractional is a CMS slip, not a sale: charging
    // it would give the garment away or fail at Paystack after the order is written.
    const priced = Number.isSafeInteger(product?.priceKobo) && (product?.priceKobo ?? 0) > 0;
    if (product && colourway && !priced) {
      console.error("[checkout] product has no usable price", {
        slug: product.slug,
        priceKobo: product.priceKobo,
      });
      return {
        ok: false,
        reason: "unavailable",
        message: `${product.name} cannot be bought online right now. Email us and we will sort it out.`,
      };
    }
    if (!product || !colourway) {
      return {
        ok: false,
        reason: "stock",
        message: "Something in your bag is no longer available. Open your bag to review it.",
      };
    }

    const available = colourway.stock?.find((row) => row.size === line.size)?.quantity ?? 0;
    if (available < line.quantity) {
      return {
        ok: false,
        reason: "stock",
        message:
          unitsInStock(colourway) === 0
            ? `${product.name} in ${colourway.name} has sold out. Open your bag to review it.`
            : `Only ${available} left of ${product.name} in ${colourway.name}, ${line.size}.`,
      };
    }

    lines.push({
      productSlug: product.slug,
      productName: product.name,
      colourSlug: colourway.slug,
      colourName: colourway.name,
      size: line.size,
      quantity: line.quantity,
      unitKobo: product.priceKobo,
      lineKobo: product.priceKobo * line.quantity,
    });
  }

  const subtotalKobo = lines.reduce((total, line) => total + line.lineKobo, 0);

  return {
    ok: true,
    lines,
    subtotalKobo,
    deliveryKobo: DELIVERY_KOBO,
    totalKobo: subtotalKobo + DELIVERY_KOBO,
  };
}
