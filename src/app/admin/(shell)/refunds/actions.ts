"use server";

import { revalidatePath } from "next/cache";

import { invalidate, TAGS } from "@/lib/admin/cache";

import { requirePermission } from "@/lib/auth/permissions";
import { closeRefundByHand, requestRefund } from "@/lib/orders/refunds";

export type RefundState =
  { status: "idle" } | { status: "done"; message: string } | { status: "error"; message: string };

export async function submitRefund(
  _previous: RefundState,
  formData: FormData,
): Promise<RefundState> {
  const actor = await requirePermission("refunds.write");

  const reference = String(formData.get("reference") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const naira = Number(String(formData.get("amount") ?? "").replace(/[^\d.]/g, ""));

  if (reason.length < 3) {
    return {
      status: "error",
      message: "Say why. It goes on the record and to the payment provider.",
    };
  }
  if (!Number.isFinite(naira) || naira <= 0) {
    return { status: "error", message: "Give an amount in naira." };
  }

  // Naira in, kobo everywhere else. Rounding here rather than trusting a float to
  // land on a whole kobo.
  const amountKobo = Math.round(naira * 100);

  const result = await requestRefund({
    reference,
    amountKobo,
    reason,
    actor: { id: actor.id, email: actor.email },
  });

  if (!result.ok) return { status: "error", message: result.message };

  invalidate(TAGS.orders);
  revalidatePath(`/admin/orders/${reference}`);

  return {
    status: "done",
    message:
      "The provider has it. The money is not back with the customer until they confirm, which shows here when it happens.",
  };
}

/** Records what the Paystack dashboard says about a refund stuck at pending. */
export async function closeRefund(
  _previous: RefundState,
  formData: FormData,
): Promise<RefundState> {
  const actor = await requirePermission("refunds.write");

  const reference = String(formData.get("reference") ?? "");
  const refundId = String(formData.get("refundId") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (outcome !== "processed" && outcome !== "failed") {
    return { status: "error", message: "Choose what the payment provider shows." };
  }
  if (note.length < 3) {
    return {
      status: "error",
      message: "Say what you saw — the refund reference on the dashboard is ideal.",
    };
  }

  const result = await closeRefundByHand({
    reference,
    refundId,
    outcome,
    note,
    actor: { id: actor.id, email: actor.email },
  });
  if (!result.ok) return { status: "error", message: result.message };

  invalidate(TAGS.orders);
  revalidatePath(`/admin/orders/${reference}`);
  revalidatePath("/admin/refunds");

  return {
    status: "done",
    message:
      outcome === "processed"
        ? "Recorded as returned to the customer."
        : "Recorded as not gone through. That amount can be refunded again.",
  };
}
