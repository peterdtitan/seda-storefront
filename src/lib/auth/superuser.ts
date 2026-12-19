import "server-only";

import { redirect } from "next/navigation";

import { currentActor, type Actor } from "./permissions";

/**
 * The superuser gate.
 *
 * Deliberately not a permission. Permissions describe what a role in the shop can do;
 * this is a different tier of account with a surface of its own, and folding it into
 * the same table would put it one bad grant away from being handed to a staff member.
 */
export async function requireSuperuser(): Promise<Actor> {
  const actor = await currentActor();
  if (!actor) redirect("/admin/sign-in");
  // Sent to the same no-access screen as any other missing permission. A redirect
  // rather than a 404 because this guard also runs inside server actions, where
  // notFound() has no page to render.
  if (actor.tier !== "superuser") redirect("/admin/no-access?need=superuser");
  return actor;
}
