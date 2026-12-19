import "server-only";

import { createClient } from "next-sanity";

import { apiVersion, dataset, isSanityConfigured, projectId } from "@/sanity/env";

const token = process.env.SANITY_API_WRITE_TOKEN ?? "";

export const canWriteToSanity = isSanityConfigured && token.length > 0;

/** Separate from the read client: this one carries a token, must never use the CDN,
 * and is only ever reached from server code that has already taken a payment. */
export const writeClient = canWriteToSanity
  ? createClient({ projectId, dataset, apiVersion, token, useCdn: false })
  : null;

/**
 * What the write token can actually do, asked of Sanity rather than guessed from the
 * environment.
 *
 * canWriteToSanity only knows a token is set. A placeholder, a revoked token, or a
 * Viewer token all pass that test, and the catalogue editor then fails on its first
 * read with an error that tells whoever runs the shop nothing.
 *
 *   missing     — no token, or no project
 *   rejected    — Sanity refuses the token outright (wrong, revoked, other project)
 *   read-only   — it reads but cannot create, so every save would fail
 *   unreachable — Sanity did not answer in time; says nothing about the token
 *   ok
 */
export type SanityAccess = "missing" | "rejected" | "read-only" | "unreachable" | "ok";

const PROBE_TIMEOUT_MS = 5000;

function statusOf(error: unknown): number | null {
  const code = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof code === "number" ? code : null;
}

function within<T>(work: Promise<T>): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Sanity probe timed out")), PROBE_TIMEOUT_MS),
    ),
  ]);
}

const refused = (error: unknown) => [401, 403].includes(statusOf(error) ?? 0);

export async function sanityAccess(): Promise<SanityAccess> {
  if (!writeClient) return "missing";

  try {
    await within(writeClient.fetch<number>("count(*[_type == 'product'])", {}, { tag: "health" }));
  } catch (error) {
    return refused(error) ? "rejected" : "unreachable";
  }

  try {
    // A dry run is permission-checked like a real mutation and stores nothing.
    await within(
      writeClient.mutate(
        [{ createIfNotExists: { _id: "seda-access-probe", _type: "accessProbe" } }],
        {
          dryRun: true,
          visibility: "async",
        },
      ),
    );
  } catch (error) {
    return refused(error) ? "read-only" : "unreachable";
  }

  return "ok";
}
