// models/Coupon.js
//
// Discount codes, managed in the admin panel and used by both the website and
// the app. The discount is always calculated on the server (utils/coupons.js).

import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z0-9_-]{3,30}$/,
    },
    description: { type: String, default: "", maxlength: 200, trim: true },

    // "percent": value% off (optionally capped by maxDiscount)
    // "fixed":   value rupees off
    type: { type: String, enum: ["percent", "fixed"], required: true },
    value: { type: Number, required: true, min: 1 },
    maxDiscount: { type: Number, default: 0, min: 0 }, // 0 = no cap (percent only)

    minOrderValue: { type: Number, default: 0, min: 0 },

    startsAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },

    usageLimit: { type: Number, default: 0, min: 0 }, // total uses, 0 = unlimited
    perUserLimit: { type: Number, default: 1, min: 0 }, // per customer, 0 = unlimited
    firstOrderOnly: { type: Boolean, default: false },

    // Shown in the app's "My Coupons" / checkout suggestions.
    isPublic: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

couponSchema.pre("validate", function (next) {
  if (this.type === "percent" && this.value > 90) {
    return next(new Error("A percentage discount can be at most 90%"));
  }

  if (this.startsAt && this.expiresAt && this.expiresAt <= this.startsAt) {
    return next(new Error("Expiry must be after the start date"));
  }

  next();
});

export const Coupon = mongoose.model("Coupon", couponSchema);
