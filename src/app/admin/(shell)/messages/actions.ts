"use server";

import { revalidatePath } from "next/cache";

import { isMessageStatus, setMessageStatus, unsubscribe } from "@/lib/admin/messages";
import { requirePermission } from "@/lib/auth/permissions";

/** Moves a message along: picked up, answered, or spam. Plain form posts, so the
 * buttons work before the page has hydrated. */
export async function updateMessage(formData: FormData) {
  const actor = await requirePermission("messages.handle");
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status");
  if (!/^\d+$/.test(id) || !isMessageStatus(status)) return;

  await setMessageStatus({ id, status, actorEmail: actor.email });
  revalidatePath("/admin/messages");
}

export async function removeSubscriber(formData: FormData) {
  await requirePermission("audience.read");
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  await unsubscribe(email);
  revalidatePath("/admin/messages");
}
