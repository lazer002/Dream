import mongoose from "mongoose";

// One row per email the server tried to send (order updates, returns, tracking links, sign-in codes, admin
// campaigns). Used by the admin "Emails" page to show what went out, what failed, and to resend.
//
// The body of an email is NOT stored: an order email is rebuilt from the current order when it is resent, a
// campaign email from its campaign, and sign-in codes are never kept at all.

export const EMAIL_KINDS = ["order", "return", "tracking", "admin_update", "campaign", "otp", "other"];
export const EMAIL_LOG_TTL_SECONDS = 180 * 24 * 60 * 60; // history is kept for 180 days

const emailLogSchema = new mongoose.Schema(
  {
    to: { type: String, lowercase: true, trim: true, index: true },
    subject: { type: String, default: "" },

    kind: { type: String, enum: EMAIL_KINDS, default: "other", index: true },
    template: { type: String, default: "" }, // the status the email was built for, e.g. "shipped"
    reason: { type: String, default: "" }, // the note that went into a return/cancel email (so a resend keeps it)

    status: { type: String, enum: ["queued", "sent", "failed"], default: "queued", index: true },
    error: { type: String, default: "" },
    providerId: { type: String, default: "" },
    attempts: { type: Number, default: 0 },
    sentAt: Date,

    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", index: true },
    orderNumber: { type: String, default: "" },
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: "EmailCampaign", index: true },
    resendOf: { type: mongoose.Schema.Types.ObjectId, ref: "EmailLog" },
    resentAt: Date, // set on a failed row once a resend of it succeeded
  },
  { timestamps: true },
);

emailLogSchema.index({ createdAt: -1 });
emailLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: EMAIL_LOG_TTL_SECONDS });

export const EmailLog = mongoose.model("EmailLog", emailLogSchema);
