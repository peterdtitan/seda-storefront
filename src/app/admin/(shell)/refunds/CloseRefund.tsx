"use client";

import { useActionState, useId, useState } from "react";
import { useFormStatus } from "react-dom";

import { closeRefund, type RefundState } from "./actions";
import s from "./refunds.module.css";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={s.closeSubmit} disabled={pending}>
      {pending ? "Recording…" : "Record it"}
    </button>
  );
}

/**
 * Closes a refund stuck at pending, by hand, once someone has checked the payment
 * provider's dashboard. Folded away by default: most pending refunds are simply
 * waiting for Paystack, and the webhook settles them without anyone doing this.
 */
export function CloseRefund({
  reference,
  refundId,
  pending,
  unconfirmed,
  className,
}: {
  reference: string;
  refundId: string;
  /** Rendered for every refund so the confirmation survives the refresh that follows
   * a close — by then the refund is no longer pending. Nothing shows for a settled
   * refund otherwise. */
  pending: boolean;
  /** The request never got an answer, so no webhook may ever arrive for it. */
  unconfirmed: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<RefundState, FormData>(closeRefund, { status: "idle" });
  const id = useId();

  if (state.status === "done") {
    return (
      <div className={className}>
        <p className={s.good} role="status">
          {state.message}
        </p>
      </div>
    );
  }

  if (!pending) return null;

  if (!open) {
    return (
      <div className={className}>
        <button type="button" className={s.closeToggle} onClick={() => setOpen(true)}>
          {unconfirmed ? "Settle this by hand" : "Stuck? Settle it by hand"}
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      <form action={action} className={s.closeForm}>
        <input type="hidden" name="reference" value={reference} />
        <input type="hidden" name="refundId" value={refundId} />

        <p className={s.closeHelp}>
          Check the Paystack dashboard first: Transactions → this payment ({reference}) → Refunds.
          Record only what it shows. Refunds normally settle here on their own within a few days.
        </p>

        <fieldset className={s.closeChoice}>
          <legend className={s.label}>What Paystack shows</legend>
          <label className={s.closeOption}>
            <input type="radio" name="outcome" value="processed" required />
            The refund is there and processed — the money went back
          </label>
          <label className={s.closeOption}>
            <input type="radio" name="outcome" value="failed" required />
            There is no refund, or it failed — the money did not go back
          </label>
        </fieldset>

        <div className={s.field}>
          <label htmlFor={`${id}-note`} className={s.label}>
            What you saw — goes on the order&apos;s history
          </label>
          <input
            id={`${id}-note`}
            name="note"
            type="text"
            minLength={3}
            maxLength={300}
            required
            placeholder="Refund 1234567 processed on 18 Dec"
            className={s.input}
          />
        </div>

        <div className={s.closeActions}>
          <Submit />
          <button type="button" className={s.closeToggle} onClick={() => setOpen(false)}>
            Cancel
          </button>
        </div>

        {state.status === "error" && (
          <p className={s.bad} role="alert">
            {state.message}
          </p>
        )}
      </form>
    </div>
  );
}
