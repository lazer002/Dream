// utils/coupons.js
//
// The ONE place that decides whether a discount code applies and how much it
// takes off. Used by POST /api/coupons/validate (preview in web + app) and by
// POST /api/orders/create (the amount actually charged).
//
// A use counts once the order is real: COD orders, or online orders that are
// paid. Cancelled orders give the use back.

import { Coupon } from "../models/Coupon.js";
import { Order } from "../models/Order.js";

export const normalizeCode = (value) =>
  typeof value === "string" ? value.trim().toUpperCase().slice(0, 30) : "";

const countedOrders = {
  orderStatus: { $ne: "cancelled" },
  $or: [{ paymentMethod: "cod" }, { paymentStatus: "paid" }],
};

const ownerFilter = ({ userId, email }) => {
  const ors = [];
  if (userId) ors.push({ userId });
  if (email) ors.push({ email: String(email).toLowerCase() });
  return ors.length ? { $or: ors } : null;
};

const fail = (error) => ({ ok: false, error });

/**
 * @param {object} p
 * @param {string} p.code
 * @param {number} p.subtotal  amount the code applies to (after product/bundle prices)
 * @param {string} [p.userId]
 * @param {string} [p.email]
 */
export async function evaluateCoupon({ code, subtotal, userId, email }) {
  const normalized = normalizeCode(code);

  if (!normalized) return fail("Enter a discount code");

  const coupon = await Coupon.findOne({ code: normalized }).lean();
  const now = new Date();

  if (!coupon || !coupon.active) return fail("This code isn't valid");
  if (coupon.startsAt && coupon.startsAt > now) return fail("This code isn't active yet");
  if (coupon.expiresAt && coupon.expiresAt < now) return fail("This code has expired");

  const amount = Math.max(0, Number(subtotal) || 0);

  if (coupon.minOrderValue && amount < coupon.minOrderValue) {
    return fail(`Add ₹${Math.ceil(coupon.minOrderValue - amount)} more to use this code`);
  }

  if (coupon.usageLimit > 0) {
    const used = await Order.countDocuments({ discountCode: normalized, ...countedOrders });
    if (used >= coupon.usageLimit) return fail("This code has reached its usage limit");
  }

  const owner = ownerFilter({ userId, email });

  if (coupon.perUserLimit > 0 || coupon.firstOrderOnly) {
    if (!owner) return fail("Log in or enter your email to use this code");
  }

  if (coupon.perUserLimit > 0) {
    // $and: both filters use `$or`, spreading them into one object would drop one.
    const usedByOwner = await Order.countDocuments({
      discountCode: normalized,
      $and: [countedOrders, owner],
    });
    if (usedByOwner >= coupon.perUserLimit) return fail("You've already used this code");
  }

  if (coupon.firstOrderOnly) {
    const previous = await Order.countDocuments({
      orderStatus: { $ne: "cancelled" },
      ...owner,
    });
    if (previous > 0) return fail("This code is for your first order only");
  }

  let discount =
    coupon.type === "percent" ? Math.round((amount * coupon.value) / 100) : Math.round(coupon.value);

  if (coupon.type === "percent" && coupon.maxDiscount > 0) {
    discount = Math.min(discount, coupon.maxDiscount);
  }

  // Never free: at least ₹1 is left to pay.
  discount = Math.max(0, Math.min(discount, amount - 1));

  if (discount <= 0) return fail("This code doesn't apply to your bag");

  return {
    ok: true,
    code: normalized,
    discount,
    coupon: {
      code: normalized,
      description: coupon.description,
      type: coupon.type,
      value: coupon.value,
      maxDiscount: coupon.maxDiscount,
      minOrderValue: coupon.minOrderValue,
      expiresAt: coupon.expiresAt,
    },
  };
}

/** Number of real uses (COD or paid, not cancelled) per code. */
export async function usageByCode(codes) {
  if (!codes.length) return new Map();

  const rows = await Order.aggregate([
    { $match: { discountCode: { $in: codes }, ...countedOrders } },
    { $group: { _id: "$discountCode", used: { $sum: 1 }, discountGiven: { $sum: "$couponDiscount" } } },
  ]);

  return new Map(rows.map((r) => [r._id, { used: r.used, discountGiven: r.discountGiven }]));
}

/**
 * Re-check a coupon's limits at the moment an online payment is confirmed.
 * Creating an order only counts COD/paid uses, so several unpaid online orders
 * can carry the same one-time code; whichever is paid first wins, the rest
 * must not keep the discount.
 *
 * @param {object} order  the order being confirmed (not yet paid)
 * @param {object} [session]  Mongo session when called inside a transaction
 * @param {object} [opts]
 * @param {boolean} [opts.earlierOnly]  count only orders created before this one
 *   (used right after a COD order is saved: of two parallel orders, the first wins)
 * @returns {Promise<boolean>} true when the code may still be used by this order
 */
export async function couponStillAllowed(order, session, { earlierOnly = false } = {}) {
  const code = normalizeCode(order?.discountCode);

  if (!code) return true;

  const coupon = await Coupon.findOne({ code }).session(session || null).lean();

  // Code deleted or limits switched off since checkout: don't punish the customer.
  if (!coupon) return true;

  const others = {
    discountCode: code,
    ...countedOrders,
    _id: earlierOnly ? { $lt: order._id } : { $ne: order._id },
  };

  if (coupon.usageLimit > 0) {
    const used = await Order.countDocuments(others).session(session || null);
    if (used >= coupon.usageLimit) return false;
  }

  if (coupon.perUserLimit > 0) {
    const owner = ownerFilter({ userId: order.userId, email: order.email });

    if (owner) {
      const usedByOwner = await Order.countDocuments({ $and: [others, owner] }).session(session || null);
      if (usedByOwner >= coupon.perUserLimit) return false;
    }
  }

  return true;
}

