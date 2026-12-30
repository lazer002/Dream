import { formLimiter } from "../middleware/rateLimit.js";
import { Newsletter } from "../models/Newsletter.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import express from "express";
import { email as validEmail } from "../utils/validate.js";
import { validUnsubscribeToken } from "../utils/unsubscribeToken.js";
const router = express.Router();

router.post("/", formLimiter, async (req, res) => {
  try {
    const email = validEmail(req.body?.email);

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const existing = await Newsletter.findOne({ email });

    if (existing) {
      // already subscribed → reactivate if needed
      existing.subscribed = true;
      existing.unsubscribedAt = null;
      await existing.save();

      // Same answer as a new subscription: don't reveal who is on the list.
      return res.json({
        success: true,
        message: "Subscribed successfully 🎉",
      });
    }

    await Newsletter.create({
      email,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    res.json({
      success: true,
      message: "Subscribed successfully 🎉",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to subscribe" });
  }
});


router.post("/unsubscribe", formLimiter, async (req, res) => {
  try {
    const email = validEmail(req.body?.email);

    const user = email && (await Newsletter.findOne({ email }));

    // Same answer whether or not the email was subscribed (no email-existence oracle).
    if (user) {
      user.subscribed = false;
      user.unsubscribedAt = new Date();
      await user.save();
    }

    res.json({ success: true, message: "Unsubscribed successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to unsubscribe" });
  }
});

// The "Unsubscribe" link in campaign emails: { email, token } where token comes from that email's link.
// Works for any address, subscribed or not (a customer who never joined the list is still told "stop").
router.post("/optout", formLimiter, async (req, res) => {
  try {
    const email = validEmail(req.body?.email);
    const token = typeof req.body?.token === "string" ? req.body.token : "";

    if (!email || !validUnsubscribeToken(email, token)) {
      return res.status(400).json({ success: false, error: "This unsubscribe link is not valid." });
    }

    await Newsletter.findOneAndUpdate(
      { email },
      { $set: { subscribed: false, unsubscribedAt: new Date() }, $setOnInsert: { source: "manual" } },
      { upsert: true },
    );

    res.json({ success: true, message: "You're unsubscribed." });
  } catch (err) {
    console.error("Unsubscribe error:", err.message);
    res.status(500).json({ success: false, error: "Could not unsubscribe" });
  }
});

router.get("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await Newsletter.find({ subscribed: true })
      .sort({ createdAt: -1 });

    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch subscribers" });
  }
});

export default router;