"use client";

import Image, { type ImageLoader } from "next/image";
import type { CSSProperties } from "react";

import { urlForImage } from "@/sanity/lib/image";
import type { SanityImage as SanityImageValue } from "@/sanity/lib/types";

type Props = {
  image: SanityImageValue | null | undefined;
  sizes: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
  /** Cover-crop into a positioned parent instead of laying out at intrinsic size. */
  fill?: boolean;
  /** Pass "" when surrounding copy already names the image. */
  alt?: string;
};

/**
 * Sanity's CDN resizes and picks the format itself, so each width in the srcset is
 * asked of it directly. Going through Next's optimiser as well meant every photo was
 * processed twice, counted against Vercel's image quota, and failed outright when
 * the optimiser did (the shop grid showed a 500 for one card on a phone).
 *
 * A client component only because a loader is a function, and functions cannot be
 * passed from the server to next/image.
 */
const sanityLoader: ImageLoader = ({ src, width, quality }) => {
  const url = new URL(src);
  url.searchParams.set("w", String(width));
  url.searchParams.set("q", String(quality ?? 75));
  return url.toString();
};

export function SanityImage({ image, sizes, className, style, priority, fill, alt }: Props) {
  const asset = image?.asset;
  if (!asset?._id && !asset?._ref) return null;

  // The builder applies the editor's crop (as a rect) when the image carries one.
  const url = urlForImage(image!)?.url();
  if (!url) return null;

  const resolved = alt ?? image?.alt ?? "";
  const decorative = image?.decorative === true || resolved === "";
  const altText = decorative ? "" : resolved;

  // The editor's hotspot is where the garment is. A cover crop centred on the middle
  // of the frame cuts off a hem or a face on a tall card; this keeps the subject in.
  const hotspot = image?.hotspot;
  const focus: CSSProperties | undefined =
    fill && hotspot
      ? { objectPosition: `${Math.round(hotspot.x * 100)}% ${Math.round(hotspot.y * 100)}%` }
      : undefined;

  const common = {
    src: url,
    loader: sanityLoader,
    sizes,
    className,
    style: focus || style ? { ...focus, ...style } : undefined,
    priority,
    placeholder: asset.metadata?.lqip ? ("blur" as const) : undefined,
    blurDataURL: asset.metadata?.lqip,
  };

  if (fill) return <Image {...common} alt={altText} fill />;

  // Intrinsic size of what is actually shown: the crop removes part of the frame, and
  // reserving the uncropped shape leaves a gap or a jump when the image arrives.
  const dimensions = asset.metadata?.dimensions;
  const crop = image?.crop;
  const width = dimensions?.width ?? 1600;
  const height = dimensions?.height ?? 2000;
  const shownWidth = crop ? Math.max(1, Math.round(width * (1 - crop.left - crop.right))) : width;
  const shownHeight = crop
    ? Math.max(1, Math.round(height * (1 - crop.top - crop.bottom)))
    : height;

  return <Image {...common} alt={altText} width={shownWidth} height={shownHeight} />;
}
