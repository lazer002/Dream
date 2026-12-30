// Admin: the email log (what was sent, what failed), resend, and sending an email to customers.
// Mounted at /api/admin/emails.

import express from "express";
import mongoose from "mongoose";

import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { EmailCampaign } from "../models/EmailCampaign.js";
import { EmailLog, EMAIL_KINDS } from "../models/EmailLog.js";
import { Order } from "../models/Order.js";
import { MAX_CAMPAIGN_RECIPIENTS, buildCampaignEmail, pickRecipients, resendLog, runCampaign, sendOrderTemplate } from "../utils/campaigns.js";
import { filterCustomers, loadCustomers } from "../utils/customers.js";
import { EMAIL_TEMPLATES, isEmailTemplate } from "../utils/emailTemplates.js";
import { sendEmail } from "../utils/sendEmail.js";
import { escapeRegex, str } from "../utils/validate.js";

const router = express.Router();

router.use(requireAuth, requireAdmin);

const PAGE_SIZE = 25;
const MAX_RESEND = 50;

/* ---------- LIST + STATS ---------- */

// "Failed" in the numbers means failed and not yet resent successfully.
const FAILED = { status: "failed", resentAt: { $exists: false } };

// sent / queued / failed, where a failed email that was later resent successfully counts as "resent".
const EFFECTIVE_STATUS = {
  $cond: [{ $eq: ["$status", "failed"] }, { $cond: [{ $ifNull: ["$resentAt", false] }, "resent", "failed"] }, "$status"],
};

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || PAGE_SIZE));

    const filter = {};
    const status = str(req.query.status, 20);
    const kind = str(req.query.kind, 20);
    const template = str(req.query.template, 60);
    const q = str(req.query.q, 100);

    if (status === "failed") Object.assign(filter, FAILED);
    else if (["queued", "sent"].includes(status)) filter.status = status;

    if (EMAIL_KINDS.includes(kind)) filter.kind = kind;
    if (template) filter.template = template;
    if (mongoose.isValidObjectId(req.query.campaign)) filter.campaign = req.query.campaign;

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ to: rx }, { orderNumber: rx }, { subject: rx }];
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [items, total, byStatus, last24h, byKind] = await Promise.all([
      EmailLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      EmailLog.countDocuments(filter),
      EmailLog.aggregate([{ $group: { _id: EFFECTIVE_STATUS, n: { $sum: 1 } } }]),
      EmailLog.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
      EmailLog.aggregate([{ $group: { _id: "$kind", n: { $sum: 1 } } }]),
    ]);

    const count = (rows, key) => rows.find((r) => r._id === key)?.n || 0;

    res.json({
      success: true,
      items,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      stats: {
        sent: count(byStatus, "sent"),
        failed: count(byStatus, "failed"),
        queued: count(byStatus, "queued"),
        total: byStatus.reduce((n, r) => n + r.n, 0), // resent rows included
        last24h: { sent: count(last24h, "sent"), failed: count(last24h, "failed") },
        byKind: Object.fromEntries(byKind.map((r) => [r._id, r.n])),
      },
    });
  } catch (err) {
    console.error("Admin emails list error:", err.message);
    res.status(500).json({ success: false, error: "Failed to load emails" });
  }
});

router.get("/templates", (_req, res) => {
  res.json({ success: true, templates: EMAIL_TEMPLATES });
});

/* ---------- RESEND ---------- */

// Body: { ids: [logId...], template?: "shipped" }. `template` sends that order email instead of the original one.
router.post("/resend", async (req, res) => {
  try {
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).filter((id) => mongoose.isValidObjectId(id)).slice(0, MAX_RESEND);
    const template = (str(req.body?.template, 60) || "").toLowerCase();

    if (!ids.length) return res.status(400).json({ success: false, error: "Pick at least one email." });
    if (template && !isEmailTemplate(template)) return res.status(400).json({ success: false, error: "Unknown email type." });

    const logs = await EmailLog.find({ _id: { $in: ids } }).lean();
    const results = [];

    for (const log of logs) {
      const r = await resendLog(log, { template });

      if (r.ok && log.status === "failed" && !r.inPlace) await EmailLog.updateOne({ _id: log._id }, { $set: { resentAt: new Date() } });

      results.push({ id: String(log._id), to: log.to, ok: r.ok, error: r.error || "", status: r.status });
    }

    const sent = results.filter((r) => r.ok).length;
    const failed = results.length - sent;

    // One resend that cannot be done answers with its own status so the page can show why.
    if (results.length === 1 && !results[0].ok) {
      return res.status(results[0].status || 502).json({ success: false, error: results[0].error, results });
    }

    res.json({ success: failed === 0, sent, failed, results });
  } catch (err) {
    console.error("Admin resend error:", err.message);
    res.status(500).json({ success: false, error: "Could not resend" });
  }
});

// Send an order email of a chosen type without needing an earlier log row (older orders have none).
// Body: { orderNumber, template }
router.post("/order", async (req, res) => {
  try {
    const orderNumber = (str(req.body?.orderNumber, 50) || "").toUpperCase();
    const template = (str(req.body?.template, 60) || "").toLowerCase();

    if (!orderNumber) return res.status(400).json({ success: false, error: "Enter an order number." });
    if (!isEmailTemplate(template)) return res.status(400).json({ success: false, error: "Pick which email to send." });

    const order = await Order.findOne({ orderNumber }).lean();
    if (!order) return res.status(404).json({ success: false, error: `No order ${orderNumber}.` });

    const r = await sendOrderTemplate(order, template);
    if (!r.ok) return res.status(r.status || 502).json({ success: false, error: r.error });

    res.json({ success: true, to: order.email });
  } catch (err) {
    console.error("Admin send order email error:", err.message);
    res.status(500).json({ success: false, error: "Could not send" });
  }
});

/* ---------- CAMPAIGNS (an email to chosen customers) ---------- */

function readCampaign(body) {
  const subject = str(body?.subject, 150);
  const message = str(body?.message, 5000);
  const ctaUrl = str(body?.ctaUrl, 500) || "";
  const ctaLabel = str(body?.ctaLabel, 40) || "";

  if (!subject) return { error: "Write a subject." };
  if (!message) return { error: "Write the message." };
  if (ctaLabel && !/^https?:\/\//i.test(ctaUrl)) return { error: "The button link must start with http:// or https://" };

  return {
    campaign: {
      subject,
      message,
      heading: str(body?.heading, 120) || "",
      ctaLabel: ctaUrl ? ctaLabel : "",
      ctaUrl: ctaLabel ? ctaUrl : "",
      type: body?.type === "service" ? "service" : "marketing",
    },
  };
}

// Sends the email to the admin only, to check how it looks.
router.post("/campaign/test", async (req, res) => {
  try {
    const { campaign, error } = readCampaign(req.body);
    if (error) return res.status(400).json({ success: false, error });

    const to = String(req.user?.email || "").toLowerCase();
    if (!to) return res.status(400).json({ success: false, error: "Your account has no email address." });

    const built = buildCampaignEmail(campaign, to, "there");
    const result = await sendEmail({ to, ...built, meta: { kind: "other", template: "campaign test" } });

    if (!result.success) return res.status(502).json({ success: false, error: String(result.error?.message || "The email provider refused the email.") });

    res.json({ success: true, to });
  } catch (err) {
    console.error("Admin campaign test error:", err.message);
    res.status(500).json({ success: false, error: "Could not send the test" });
  }
});

// Body: { subject, message, heading?, ctaLabel?, ctaUrl?, type?, emails?: [...] | filter?: { q, segment } }
router.post("/campaign", async (req, res) => {
  try {
    const { campaign, error } = readCampaign(req.body);
    if (error) return res.status(400).json({ success: false, error });

    let raw = Array.isArray(req.body?.emails) ? req.body.emails.map((e) => String(e)) : [];

    if (!raw.length && req.body?.filter) {
      const all = await loadCustomers();
      raw = filterCustomers(all, { q: str(req.body.filter.q, 100), segment: str(req.body.filter.segment, 20) || "all" }).map((c) => c.email);
    }

    if (!raw.length) return res.status(400).json({ success: false, error: "No recipients. Select customers or upload a list." });
    if (raw.length > MAX_CAMPAIGN_RECIPIENTS * 2) return res.status(400).json({ success: false, error: `That is too many in one go (max ${MAX_CAMPAIGN_RECIPIENTS}).` });

    const { emails, skipped } = await pickRecipients(raw, { type: campaign.type });

    if (!emails.length) return res.status(400).json({ success: false, error: "Nobody left to send to.", skipped });
    if (emails.length > MAX_CAMPAIGN_RECIPIENTS) return res.status(400).json({ success: false, error: `That is too many in one go (max ${MAX_CAMPAIGN_RECIPIENTS}). Send it in parts.` });

    const created = await EmailCampaign.create({
      ...campaign,
      total: emails.length,
      skippedInvalid: skipped.invalid,
      skippedDuplicate: skipped.duplicate,
      skippedOptedOut: skipped.optedOut,
      createdBy: req.user.id,
      createdByEmail: String(req.user.email || ""),
    });

    await EmailLog.insertMany(
      emails.map((to) => ({ to, subject: campaign.subject, kind: "campaign", template: "campaign", status: "queued", campaign: created._id })),
      { ordered: false },
    );

    // Send in the background; the page follows progress from the log.
    runCampaign(created._id).catch((err) => console.error("campaign error:", err.message));

    res.status(202).json({ success: true, campaignId: created._id, queued: emails.length, skipped });
  } catch (err) {
    console.error("Admin campaign error:", err.message);
    res.status(500).json({ success: false, error: "Could not start sending" });
  }
});

router.get("/campaigns", async (_req, res) => {
  try {
    const campaigns = await EmailCampaign.find({}).sort({ createdAt: -1 }).limit(50).lean();
    const counts = await EmailLog.aggregate([
      { $match: { campaign: { $in: campaigns.map((c) => c._id) } } },
      { $group: { _id: { campaign: "$campaign", status: EFFECTIVE_STATUS }, n: { $sum: 1 } } },
    ]);

    const items = campaigns.map((c) => {
      const n = (status) => counts.find((r) => String(r._id.campaign) === String(c._id) && r._id.status === status)?.n || 0;
      return { ...c, sent: n("sent"), failed: n("failed"), queued: n("queued") };
    });

    res.json({ success: true, items });
  } catch (err) {
    console.error("Admin campaigns error:", err.message);
    res.status(500).json({ success: false, error: "Failed to load campaigns" });
  }
});

export default router;
