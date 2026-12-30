import { formLimiter } from "../middleware/rateLimit.js";
import express from "express";
import { Contact } from "../models/Contact.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { email as validEmail, str } from "../utils/validate.js";

const router = express.Router();

// Create contact message
router.post("/", formLimiter, async (req, res) => {
  try {
    const name = str(req.body?.name, 100);
    const email = validEmail(req.body?.email);
    const message = str(req.body?.message, 5000);

    if (!name || !email || !message) {
      return res.status(400).json({ error: "Name, email, and message are required" });
    }

    const contact = await Contact.create({
      name,
      email,
      phone: str(req.body?.phone, 30) || undefined,
      subject: str(req.body?.subject, 200) || undefined,
      message,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    res.json({
      success: true,
      message: "Message sent successfully",
      contact,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send message" });
  }
});




router.get("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const contacts = await Contact.find()
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ contacts });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch contacts" });
  }
});


router.patch("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { status, priority } = req.body;

    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      { status, priority },
      { returnDocument: "after" }
    );

    res.json({ contact });
  } catch (err) {
    res.status(500).json({ error: "Failed to update contact" });
  }
});

export default router;