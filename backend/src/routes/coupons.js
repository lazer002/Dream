// routes/coupons.js — public discount-code endpoints (web + app)

import express from "express";
import { Coupon } from "../models/Coupon.js";
import { optionalAuth } from "../middleware/auth.js";
import { couponCheckLimiter } from "../middleware/rateLimit.js";
import { email as validEmail } from "../utils/validate.js";
import { evaluateCoupon } from "../utils/coupons.js";

const router = express.Router();

/*
 * POST /api/coupons/validate { code, subtotal, email? }
 * Preview only: the order endpoint recalculates with server prices.
 */
router.post("/validate", couponCheckLimiter, optionalAuth, async (req, res) => {
  try {
    const result = await evaluateCoupon({
      code: req.body?.code,
      subtotal: Number(req.body?.subtotal) || 0,
      userId: req.user?.id,
      email: req.user?.email || validEmail(req.body?.email),
    });

    if (!result.ok) {
      return res.status(400).json({ success: false, valid: false, error: result.error });
    }

    return res.json({
      success: true,
      valid: true,
      code: result.code,
      discount: result.discount,
      amount: result.discount, // older web code reads `amount`
      coupon: result.coupon,
    });
  } catch (err) {
    console.error("Coupon validate error:", err.message);
    return res.status(500).json({ success: false, error: "Could not check this code" });
  }
});

/* GET /api/coupons/available — public, active codes (for "My Coupons") */
router.get("/available", async (_req, res) => {
  try {
    const now = new Date();

    const coupons = await Coupon.find({
      active: true,
      isPublic: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      ],
    })
      .select("code description type value maxDiscount minOrderValue expiresAt firstOrderOnly")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.json({ success: true, coupons });
  } catch (err) {
    console.error("Coupons list error:", err.message);
    return res.status(500).json({ success: false, error: "Could not load coupons" });
  }
});

export default router;
