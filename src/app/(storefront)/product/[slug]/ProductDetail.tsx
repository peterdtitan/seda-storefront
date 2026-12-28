"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { SanityImage } from "@/components/SanityImage";
import { Cta } from "@/components/ui/Button";
import { Sizes } from "@/components/ui/Sizes";
import { Swatches } from "@/components/ui/Swatches";
import { BrandBody, Display, UiLabel } from "@/components/ui/Text";
import { EVENTS } from "@/lib/analytics/events";
import { track } from "@/lib/analytics/track";
import { useCart } from "@/lib/cart/CartProvider";
import type { Colourway, Product } from "@/lib/catalogue";
import { unitsInStock } from "@/lib/catalogue";
import { formatNaira } from "@/lib/money";
import { sizeLabel, sizesFor, sizingOf } from "@/lib/catalogue/sizes";
import { chartAnchor } from "@/lib/sizeGuide";

import s from "./product.module.css";

/** Below this, the design shows the amber stock notice. */
const LOW_STOCK_THRESHOLD = 5;

const TABS = ["details", "care", "shipping"] as const;
type Tab = (typeof TABS)[number];

const TAB_LABELS: Record<Tab, string> = {
  details: "Details",
  care: "Care",
  shipping: "Shipping",
};

function stockFor(colourway: Colourway | undefined, size: string | undefined) {
  if (!colourway || !size) return 0;
  return colourway.stock?.find((row) => row.size === size)?.quantity ?? 0;
}

export function ProductDetail({
  product,
  shippingCopy,
  initialColour,
}: {
  product: Product & {
    sizing?: string | null;
    /** The title of the size chart that lists this piece, if one does. */
    sizeChart?: string | null;
    description: string;
    details: string;
    care: string;
    shipping?: string;
    research?: string;
  };
  shippingCopy: string;
  initialColour: string;
}) {
  const router = useRouter();
  const { add } = useCart();
  const [colourSlug, setColourSlug] = useState(initialColour);
  const [tab, setTab] = useState<Tab>("details");
  const [quantity, setQuantity] = useState(1);

  const colourway = useMemo(
    () => product.colourways.find((c) => c.slug === colourSlug) ?? product.colourways[0],
    [product.colourways, colourSlug],
  );

  // S to XL, or a single "One size" row (bags, one-size-fits-all pieces). A one-size
  // piece has nothing to choose, so its only row is selected and no buttons show.
  const oneSize = sizingOf(product) === "oneSize";
  const sizeOrder: readonly string[] = sizesFor(oneSize ? "oneSize" : "sized");

  const sizes = useMemo(
    () =>
      sizeOrder.map((size) => ({
        size,
        soldOut: stockFor(colourway, size) === 0,
      })),
    [colourway, sizeOrder],
  );

  const [size, setSize] = useState<string | undefined>(
    () => sizeOrder.find((candidate) => stockFor(colourway, candidate) > 0) ?? undefined,
  );

  const available = stockFor(colourway, size);
  const colourSoldOut = unitsInStock(colourway) === 0;
  const maxQuantity = Math.max(1, Math.min(available, 10));

  function chooseColour(next: string) {
    const nextColourway = product.colourways.find((c) => c.slug === next);
    setColourSlug(next);

    // Keeping a size that is sold out in the new colour would let someone add an
    // unavailable combination, so fall back to the first size that exists.
    const keep = size && stockFor(nextColourway, size) > 0;
    if (!keep) {
      setSize(sizeOrder.find((candidate) => stockFor(nextColourway, candidate) > 0));
    }
    setQuantity(1);

    router.replace(`/product/${product.slug}?colour=${next}`, { scroll: false });
    track(EVENTS.colourwaySelected, {
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      colourway: nextColourway?.name,
    });
  }

  function chooseSize(next: string) {
    setSize(next);
    setQuantity(1);
    track(EVENTS.sizeSelected, {
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      colourway: colourway?.name,
      size: next,
    });
  }

  function addToBag() {
    if (!size || !colourway) return;

    add({
      productSlug: product.slug,
      colourSlug: colourway.slug,
      size,
      quantity,
    });

    track(EVENTS.addedToBag, {
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      colourway: colourway?.name,
      size,
      quantity,
      valueKobo: product.priceKobo * quantity,
    });
    router.push("/bag");
  }

  const images = colourway?.images ?? [];
  const tabCopy: Record<Tab, string> = {
    details: product.details,
    care: product.care,
    shipping: product.shipping || shippingCopy,
  };

  return (
    <>
      <div className={s.columns}>
        <div className={s.gallery}>
          {images.length === 0 && (
            // An unphotographed colourway still needs its column, or the details
            // slide left and the page reads as broken.
            <div
              className={`${s.hero} ${s.heroAlone} ${s.noPhoto}`}
              role="img"
              aria-label={`${product.name} in ${colourway?.name ?? ""}: photograph coming soon`}
            >
              <span aria-hidden="true">Photograph coming soon</span>
            </div>
          )}
          {images[0] && (
            <div className={[s.hero, images.length < 2 ? s.heroAlone : ""].join(" ")}>
              <SanityImage
                image={images[0]}
                sizes="(max-width: 768px) 95vw, 22vw"
                fill
                priority
                alt={images[0]?.alt || `${product.name} in ${colourway?.name ?? ""}`}
              />
            </div>
          )}
          {/* Every photograph of the colourway, not just the first three: the rest
              flow on in pairs beneath. */}
          {images.slice(1).map((image, i) => (
            <div
              key={image.asset?._id ?? image.asset?._ref ?? i}
              className={[s.secondary, images.length === 2 ? s.secondaryTall : ""].join(" ")}
            >
              <SanityImage
                image={image}
                sizes="(max-width: 768px) 48vw, 22vw"
                fill
                alt={image?.alt || `${product.name} in ${colourway?.name ?? ""}, view ${i + 2}`}
              />
            </div>
          ))}
        </div>

        <div className={s.detail}>
          <Display as="h1" className={s.title}>
            {product.name}
          </Display>
          <div className={`${s.price} seda-tabular`}>{formatNaira(product.priceKobo)}</div>
          <BrandBody max="42ch" className={s.rationale}>
            {product.description}
          </BrandBody>

          <div className={s.field}>
            <UiLabel className={s.fieldLabel}>Colour — {colourway?.name}</UiLabel>
            <Swatches
              options={product.colourways.map((c) => ({
                name: c.name,
                slug: c.slug,
                swatch: c.swatch,
                soldOut: unitsInStock(c) === 0,
              }))}
              value={colourSlug}
              onChange={chooseColour}
              disableSoldOut={false}
            />
          </div>

          <div className={s.sizeField}>
            <div className={s.sizeHead}>
              <UiLabel className={s.fieldLabel}>Size</UiLabel>
              {/* Straight to this piece's own chart when there is one; the general
                  guide otherwise, unless it is one size and there is nothing to read. */}
              {(product.sizeChart || !oneSize) && (
                <Link
                  href={
                    product.sizeChart
                      ? `/size-guide#${chartAnchor(product.sizeChart)}`
                      : "/size-guide"
                  }
                  className={s.sizeGuideLink}
                >
                  Size guide
                </Link>
              )}
            </div>
            {oneSize ? (
              <p className={s.oneSize}>One size</p>
            ) : (
              <Sizes options={sizes} value={size} onChange={chooseSize} />
            )}
          </div>

          <div className={s.buy}>
            <div className={s.stepper}>
              <button
                type="button"
                className={s.stepperButton}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span className={s.stepperValue} aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                className={s.stepperButton}
                onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                disabled={quantity >= maxQuantity}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            <Cta full className={s.addToBag} onClick={addToBag} disabled={!size || available === 0}>
              {colourSoldOut ? "Sold out" : "Add to bag"}
            </Cta>
          </div>

          {colourSoldOut ? (
            <div className={`${s.notice} ${s.soldOutNotice}`}>
              {colourway?.name} is sold out. Try another colour.
            </div>
          ) : (
            available > 0 &&
            available < LOW_STOCK_THRESHOLD && (
              <div className={s.notice}>
                Only {available} left in {colourway?.name}
                {size && !oneSize ? `, ${sizeLabel(size)}` : ""}.
              </div>
            )
          )}

          <div
            className={s.tabs}
            role="tablist"
            aria-label="About this piece"
            onKeyDown={(event) => {
              // The tabs pattern: arrows move between tabs, Home and End jump to the
              // ends, and only the selected tab sits in the Tab order.
              const index = TABS.indexOf(tab);
              const next =
                event.key === "ArrowRight"
                  ? (index + 1) % TABS.length
                  : event.key === "ArrowLeft"
                    ? (index - 1 + TABS.length) % TABS.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? TABS.length - 1
                        : -1;
              if (next < 0) return;
              event.preventDefault();
              setTab(TABS[next]);
              document.getElementById(`tab-${TABS[next]}`)?.focus();
            }}
          >
            {TABS.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                id={`tab-${name}`}
                aria-selected={tab === name}
                aria-controls={`panel-${name}`}
                tabIndex={tab === name ? 0 : -1}
                onClick={() => setTab(name)}
                className={[s.tab, tab === name ? s.tabActive : ""].filter(Boolean).join(" ")}
              >
                {TAB_LABELS[name]}
              </button>
            ))}
          </div>
          {TABS.map((name) => (
            <div
              key={name}
              className={s.tabPanel}
              role="tabpanel"
              id={`panel-${name}`}
              aria-labelledby={`tab-${name}`}
              tabIndex={0}
              hidden={tab !== name}
            >
              {tabCopy[name]}
              {/* Whatever the editable copy says, a shopper should know before the bag
                  that delivery is not in the price. */}
              {name === "shipping" && (
                <p className={s.tabNote}>
                  The delivery fee for your address is confirmed after checkout and billed
                  separately. <Link href="/shipping">Shipping details</Link>
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
