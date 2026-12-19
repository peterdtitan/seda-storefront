import { createClient } from "next-sanity";

import {
  apiVersion,
  dataset,
  isSanityConfigured,
  projectId,
  warnIfUnconfigured,
} from "@/sanity/env";

export const client = isSanityConfigured
  ? createClient({ projectId, dataset, apiVersion, useCdn: true })
  : null;

/** The live API, past the CDN. For reads that decide money or stock (pricing a bag
 * at checkout), where a cached answer up to a minute old is not good enough. */
const liveClient = client?.withConfig({ useCdn: false }) ?? null;

/**
 * Every read goes through here. A CMS that is unreachable or unconfigured returns null
 * and the caller falls back; it never takes a page or a build down with it.
 */
export async function sanityFetch<T>(
  query: string,
  params: Record<string, unknown> = {},
  options: { live?: boolean } = {},
): Promise<T | null> {
  const reader = options.live ? liveClient : client;
  if (!reader) {
    warnIfUnconfigured("a CMS query");
    return null;
  }

  try {
    return await reader.fetch<T>(query, params, options.live ? { cache: "no-store" } : {});
  } catch (error) {
    console.error("[sanity] query failed", { query, error });
    return null;
  }
}
