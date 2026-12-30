// One list of everyone who has an email on file with us, merged from three places:
//   - registered accounts (User)
//   - guests who ordered (the email on their orders)
//   - newsletter subscribers (Newsletter)
// Used by the admin Customers page and by "email these customers". Built in memory (shops this size have
// thousands, not millions, of customers); each source is capped so a huge table cannot exhaust memory.

import { Newsletter } from "../models/Newsletter.js";
import { Order } from "../models/Order.js";
import { User } from "../models/User.js";

const SOURCE_CAP = 20000;

export const SEGMENTS = ["all", "registered", "guest", "subscribed", "buyers", "never-bought", "unsubscribed"];

const clean = (value) => String(value ?? "").trim();

export async function loadCustomers() {
  const [users, orderStats, subscribers] = await Promise.all([
    User.find({}, { name: 1, email: 1, phone: 1, role: 1, status: 1, createdAt: 1, lastLogin: 1 }).sort({ createdAt: -1 }).limit(SOURCE_CAP).lean(),
    Order.aggregate([
      { $match: { email: { $type: "string" } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: { $toLower: "$email" },
          orders: { $sum: 1 },
          spent: { $sum: { $cond: [{ $eq: ["$orderStatus", "cancelled"] }, 0, { $ifNull: ["$total", 0] }] } },
          lastOrderAt: { $first: "$createdAt" },
          firstName: { $first: "$shippingAddress.firstName" },
          lastName: { $first: "$shippingAddress.lastName" },
          phone: { $first: "$shippingAddress.phone" },
          city: { $first: "$shippingAddress.city" },
          hasUserOrder: { $max: { $cond: [{ $ifNull: ["$userId", false] }, 1, 0] } },
        },
      },
      { $limit: SOURCE_CAP },
    ]),
    Newsletter.find({}, { email: 1, subscribed: 1, unsubscribedAt: 1, createdAt: 1 }).limit(SOURCE_CAP).lean(),
  ]);

  const byEmail = new Map();
  const entry = (email) => {
    const key = String(email || "").trim().toLowerCase();
    if (!key) return null;

    if (!byEmail.has(key)) {
      byEmail.set(key, {
        email: key,
        name: "",
        phone: "",
        city: "",
        registered: false,
        role: "",
        blocked: false,
        joinedAt: null,
        lastLogin: null,
        orders: 0,
        spent: 0,
        lastOrderAt: null,
        subscribed: false, // on the newsletter list and not unsubscribed
        optedOut: false, // told us to stop marketing emails
        newsletterAt: null,
      });
    }

    return byEmail.get(key);
  };

  for (const u of users) {
    const c = entry(u.email);
    if (!c) continue;
    Object.assign(c, {
      registered: true,
      name: clean(u.name),
      phone: clean(u.phone),
      role: u.role || "user",
      blocked: Boolean(u.status && u.status !== "active"),
      joinedAt: u.createdAt || null,
      lastLogin: u.lastLogin || null,
    });
  }

  for (const o of orderStats) {
    const c = entry(o._id);
    if (!c) continue;
    c.orders = o.orders;
    c.spent = Math.round(o.spent || 0);
    c.lastOrderAt = o.lastOrderAt || null;
    if (!c.name) c.name = [o.firstName, o.lastName].map(clean).filter(Boolean).join(" ");
    if (!c.phone) c.phone = clean(o.phone);
    c.city = clean(o.city);
  }

  for (const n of subscribers) {
    const c = entry(n.email);
    if (!c) continue;
    c.optedOut = n.subscribed === false || Boolean(n.unsubscribedAt);
    c.subscribed = !c.optedOut;
    c.newsletterAt = n.createdAt || null;
  }

  return [...byEmail.values()];
}

export function filterCustomers(customers, { q = "", segment = "all" } = {}) {
  const needle = clean(q).toLowerCase();

  return customers.filter((c) => {
    if (needle && !`${c.email} ${c.name} ${c.phone}`.toLowerCase().includes(needle)) return false;

    switch (segment) {
      case "registered":
        return c.registered;
      case "guest":
        return !c.registered && c.orders > 0;
      case "subscribed":
        return c.subscribed;
      case "buyers":
        return c.orders > 0;
      case "never-bought":
        return c.orders === 0;
      case "unsubscribed":
        return c.optedOut;
      default:
        return true;
    }
  });
}

export const sortCustomers = (customers) =>
  customers.sort((a, b) => {
    const at = new Date(a.lastOrderAt || a.joinedAt || a.newsletterAt || 0).getTime();
    const bt = new Date(b.lastOrderAt || b.joinedAt || b.newsletterAt || 0).getTime();
    return bt - at;
  });

export function summarize(customers) {
  return {
    total: customers.length,
    registered: customers.filter((c) => c.registered).length,
    guests: customers.filter((c) => !c.registered && c.orders > 0).length,
    buyers: customers.filter((c) => c.orders > 0).length,
    subscribed: customers.filter((c) => c.subscribed).length,
    unsubscribed: customers.filter((c) => c.optedOut).length,
  };
}

/** Emails that asked to stop marketing mail, among `emails` (lowercase). */
export async function optedOutAmong(emails) {
  if (!emails.length) return new Set();

  const rows = await Newsletter.find({
    email: { $in: emails },
    $or: [{ subscribed: false }, { unsubscribedAt: { $type: "date" } }],
  })
    .select("email")
    .lean();

  return new Set(rows.map((r) => r.email));
}

/** First names for the "Hi {{firstName}}" merge field (best effort). */
export async function firstNamesFor(emails) {
  const names = new Map();
  if (!emails.length) return names;

  const users = await User.find({ email: { $in: emails } }, { email: 1, name: 1 }).lean();
  for (const u of users) names.set(u.email, clean(u.name).split(/\s+/)[0]);

  const missing = emails.filter((e) => !names.get(e));
  if (missing.length) {
    const orders = await Order.aggregate([
      { $match: { email: { $in: missing } } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: { $toLower: "$email" }, firstName: { $first: "$shippingAddress.firstName" } } },
    ]);
    for (const o of orders) if (clean(o.firstName)) names.set(o._id, clean(o.firstName));
  }

  return names;
}

