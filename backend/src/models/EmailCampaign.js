import mongoose from "mongoose";

// An email an admin wrote and sent to a list of customers (see routes/adminEmails.js).
const emailCampaignSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true },
    heading: { type: String, default: "", trim: true },
    message: { type: String, required: true },
    ctaLabel: { type: String, default: "", trim: true },
    ctaUrl: { type: String, default: "", trim: true },

    // "marketing": skips people who unsubscribed and carries an unsubscribe link.
    // "service": a notice about their account or orders; sent to everyone listed.
    type: { type: String, enum: ["marketing", "service"], default: "marketing" },

    status: { type: String, enum: ["sending", "done"], default: "sending", index: true },
    total: { type: Number, default: 0 }, // emails queued
    skippedInvalid: { type: Number, default: 0 },
    skippedOptedOut: { type: Number, default: 0 },
    skippedDuplicate: { type: Number, default: 0 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdByEmail: { type: String, default: "" },
  },
  { timestamps: true },
);

emailCampaignSchema.index({ createdAt: -1 });

export const EmailCampaign = mongoose.model("EmailCampaign", emailCampaignSchema);
