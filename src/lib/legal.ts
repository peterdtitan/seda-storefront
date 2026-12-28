import { STUDIO } from "@/lib/studio";

/**
 * The facts the policy pages are built from, in one place so a change of terms is
 * one edit here rather than a hunt through five pages.
 *
 * Bump `updated` whenever the wording of a policy changes in substance.
 */
export const POLICY = {
  updated: "24 December 2026",

  /** Who is responsible for personal data. Add the registered business name and
   * address (and RC/BN number) once to hand: the privacy notice shows them. */
  business: "Șèdá",
  registeredName: null as string | null,
  registeredAddress: null as string | null,

  email: STUDIO.email,
  phone: STUDIO.phone,

  returnDays: 7,

  /** Usual delivery times. Every fee is confirmed after checkout and billed on its own. */
  delivery: {
    lagos: "3–5 days",
    nationwide: "5–7 days",
    international: "7–14 days",
  },

  /** Kept in step with the code that deletes them. */
  retention: {
    analyticsDays: 400,
    messagesMonths: 24,
  },
} as const;

export const POLICY_LINKS = [
  { href: "/shipping", label: "Shipping" },
  { href: "/returns", label: "Returns" },
  { href: "/terms", label: "Terms of sale" },
  { href: "/privacy", label: "Privacy notice" },
  { href: "/cookies", label: "Cookie policy" },
] as const;
