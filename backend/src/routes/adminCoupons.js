// routes/adminCoupons.js — admin management of discount codes

import express from "express";
import mongoose from "mongoose";
import { Coupon } from "../models/Coupon.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { normalizeCode, usageByCode } from "../utils/coupons.js";

const router = express.Router();

router.use(requireAuth, requireAdmin);

const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const date = (value) => {
  if (value === null || value === "" || value === undefined) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

/** Only known fields, typed. Returns { data } or { error }. */
function readCouponBody(body = {}, { partial = false } = {}) {
  const data = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

  if (!partial || has("code")) {
    const code = normalizeCode(body.code);
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
      return { error: "Code must be 3-30 letters, numbers, - or _" };
    }
    data.code = code;
  }

  if (!partial || has("type")) {
    if (!["percent", "fixed"].includes(body.type)) return { error: "Type must be percent or fixed" };
    data.type = body.type;
  }

  if (!partial || has("value")) {
    const value = num(body.value, NaN);
    if (!(value >= 1)) return { error: "Value must be at least 1" };
    data.value = value;
  }

  if (has("description")) data.description = String(body.description || "").slice(0, 200);
  if (has("maxDiscount")) data.maxDiscount = num(body.maxDiscount);
  if (has("minOrderValue")) data.minOrderValue = num(body.minOrderValue);
  if (has("usageLimit")) data.usageLimit = Math.floor(num(body.usageLimit));
  if (has("perUserLimit")) data.perUserLimit = Math.floor(num(body.perUserLimit));
  if (has("firstOrderOnly")) data.firstOrderOnly = Boolean(body.firstOrderOnly);
  if (has("isPublic")) data.isPublic = Boolean(body.isPublic);
  if (has("active")) data.active = Boolean(body.active);

  for (const key of ["startsAt", "expiresAt"]) {
    if (has(key)) {
      const d = date(body[key]);
      if (d === undefined) return { error: `Invalid ${key}` };
      data[key] = d;
    }
  }

  return { data };
}

const sendError = (res, err) => {
  if (err?.code === 11000) return res.status(409).json({ error: "A code with this name already exists" });
  if (err?.name === "ValidationError" || err?.message?.includes("at most 90%") || err?.message?.includes("Expiry")) {
    return res.status(400).json({ error: err.message.replace(/^Validation failed: /, "") });
  }
  console.error("Admin coupon error:", err?.message);
  return res.status(500).json({ error: "Something went wrong" });
};

/* GET /api/admin/coupons — all codes with real usage numbers */
router.get("/", async (_req, res) => {
  try {
    const coupons = await Coupon.find({}).sort({ createdAt: -1 }).lean();
    const usage = await usageByCode(coupons.map((c) => c.code));

    return res.json({
      success: true,
      coupons: coupons.map((c) => ({
        ...c,
        used: usage.get(c.code)?.used || 0,
        discountGiven: usage.get(c.code)?.discountGiven || 0,
      })),
    });
  } catch (err) {
    return sendError(res, err);
  }
});

/* POST /api/admin/coupons — create */
router.post("/", async (req, res) => {
  const { data, error } = readCouponBody(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const coupon = await Coupon.create({ ...data, createdBy: req.user.id });
    return res.status(201).json({ success: true, coupon });
  } catch (err) {
    return sendError(res, err);
  }
});

/* PUT /api/admin/coupons/:id — edit (any subset of fields) */
router.put("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Not found" });

  const { data, error } = readCouponBody(req.body, { partial: true });
  if (error) return res.status(400).json({ error });

  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ error: "Not found" });

    Object.assign(coupon, data);
    await coupon.save();

    return res.json({ success: true, coupon });
  } catch (err) {
    return sendError(res, err);
  }
});

/* DELETE /api/admin/coupons/:id */
router.delete("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Not found" });

  try {
    const deleted = await Coupon.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    return res.json({ success: true });
  } catch (err) {
    return sendError(res, err);
  }
});

export default router;
