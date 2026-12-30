// Records every email the server sends, so the admin "Emails" page can show what went out, what failed, and resend.
// A logging problem must never stop an email (or the request that asked for it), so nothing here throws.

import mongoose from "mongoose";

import { EmailLog } from "../models/EmailLog.js";

const dbReady = () => mongoose.connection.readyState === 1;
const short = (value, max) => String(value ?? "").slice(0, max);

const errorText = (error) => short(error?.message || error?.name || (typeof error === "string" ? error : "send failed"), 300);

/**
 * Save the outcome of one send.
 *   meta.logId: update that row (a queued campaign email or a resend) instead of creating a new one.
 */
export async function recordEmail({ to, subject, meta = {}, result }) {
  if (!dbReady()) return null;

  const ok = Boolean(result?.success);
  const outcome = {
    status: ok ? "sent" : "failed",
    error: ok ? "" : errorText(result?.error),
    providerId: ok ? short(result?.info?.id, 80) : "",
    ...(ok ? { sentAt: new Date() } : {}),
  };

  try {
    if (meta.logId) {
      return await EmailLog.findByIdAndUpdate(meta.logId, { $set: outcome, $inc: { attempts: 1 } }, { returnDocument: "after" });
    }

    return await EmailLog.create({
      to: short(to, 200),
      subject: short(subject, 300),
      kind: meta.kind || "other",
      template: short(meta.template, 60),
      reason: short(meta.reason, 500),
      order: meta.orderId || undefined,
      orderNumber: short(meta.orderNumber, 50),
      campaign: meta.campaignId || undefined,
      resendOf: meta.resendOf || undefined,
      attempts: 1,
      ...outcome,
    });
  } catch (err) {
    console.error("email log write failed:", err.message);
    return null;
  }
}

/** Log fields for an email built from an order status ("shipped", "return approved", "tracking"...). */
export function orderEmailMeta(status, order, reason) {
  const s = String(status || "").toLowerCase();
  const kind =
    s === "tracking"
      ? "tracking"
      : s === "update"
        ? "admin_update"
        : /^(return|exchange|repair)|^(returned|exchanged|repaired)$/.test(s)
          ? "return"
          : "order";

  return { kind, template: s, reason, orderId: order?._id, orderNumber: order?.orderNumber };
}
