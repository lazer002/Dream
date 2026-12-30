// Admin: everyone we have an email for (accounts, guests who ordered, newsletter subscribers).
// Mounted at /api/admin/customers.

import express from "express";

import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { SEGMENTS, filterCustomers, loadCustomers, sortCustomers, summarize } from "../utils/customers.js";
import { str } from "../utils/validate.js";

const router = express.Router();

router.use(requireAuth, requireAdmin);

const filtersFrom = (query) => {
  const segment = str(query.segment, 20);
  return { q: str(query.q, 100), segment: SEGMENTS.includes(segment) ? segment : "all" };
};

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    const all = await loadCustomers();
    const matching = sortCustomers(filterCustomers(all, filtersFrom(req.query)));

    res.json({
      success: true,
      items: matching.slice((page - 1) * limit, page * limit),
      total: matching.length,
      page,
      pages: Math.max(1, Math.ceil(matching.length / limit)),
      summary: summarize(all),
    });
  } catch (err) {
    console.error("Admin customers error:", err.message);
    res.status(500).json({ success: false, error: "Failed to load customers" });
  }
});

// Just the addresses of everyone matching the filter (for "email all of these" and for downloading).
router.get("/emails", async (req, res) => {
  try {
    const all = await loadCustomers();
    const matching = sortCustomers(filterCustomers(all, filtersFrom(req.query)));

    res.json({ success: true, count: matching.length, emails: matching.slice(0, 5000).map((c) => c.email) });
  } catch (err) {
    console.error("Admin customer emails error:", err.message);
    res.status(500).json({ success: false, error: "Failed to load customers" });
  }
});

export default router;
