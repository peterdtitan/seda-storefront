"use server";

import { signOut } from "@/auth";
import { currentActor } from "@/lib/auth/permissions";
import { markTourDone } from "@/lib/auth/store";

export async function endSession() {
  // Deletes the session row through the adapter, not just the cookie, so the same
  // token cannot be replayed from somewhere the cookie was copied to.
  await signOut({ redirectTo: "/admin/sign-in" });
}

/** The welcome tour was finished or skipped. Either way it does not start on its own
 * again — the sidebar's "Take the tour" is there for anyone who wants it back.
 *
 * Only ever the caller's own account, taken from the session rather than from
 * anything the browser sends. */
export async function finishTour() {
  const actor = await currentActor();
  if (!actor) return;

  try {
    await markTourDone(actor.id);
  } catch (error) {
    // Before migration 0008 the column does not exist. Nothing is lost: the session
    // reads the tour as done until it does.
    console.warn("[admin] could not record the finished tour", error);
  }
}
