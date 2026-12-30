// Sending an admin-written email to many people, and re-sending one saved email.
//
// Emails go out one at a time, in the background, a little apart (the email provider limits requests per second),
// and every one is saved as an EmailLog row first ("queued"), so the admin can watch progress, see failures, and
// resend. If the server restarts mid-way, resumeCampaigns() carries on with whatever is still queued.

import { EmailCampaign } from "../models/EmailCampaign.js";
import { EmailLog } from "../models/EmailLog.js";
import { Order } from "../models/Order.js";
import { firstNamesFor, optedOutAmong } from "./customers.js";
import { getCampaignEmail, getEmailTemplate, isEmailTemplate } from "./emailTemplates.js";
import { orderEmailMeta } from "./emailLog.js";
import { sendEmail } from "./sendEmail.js";
import { unsubscribeToken } from "./unsubscribeToken.js";
import { email as validEmail } from "./validate.js";

export const MAX_CAMPAIGN_RECIPIENTS = 2000;

const SITE = process.env.CLIENT_ORIGIN_WEB || "https://garrib.com";
const delayMs = () => (process.env.EMAIL_CAMPAIGN_DELAY_MS !== undefined ? Number(process.env.EMAIL_CAMPAIGN_DELAY_MS) : 600);
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

const unsubscribeUrl = (email) =>
  `${SITE.replace(/\/$/, "")}/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;

/** Build one recipient's copy of a campaign. */
export function buildCampaignEmail(campaign, email, firstName) {
  const url = campaign.type === "marketing" ? unsubscribeUrl(email) : "";
  const built = getCampaignEmail({
    subject: campaign.subject,
    heading: campaign.heading,
    message: campaign.message,
    ctaLabel: campaign.ctaLabel,
    ctaUrl: campaign.ctaUrl,
    firstName,
    unsubscribeUrl: url,
    type: campaign.type,
  });

  return { ...built, headers: url ? { "List-Unsubscribe": `<${url}>` } : undefined };
}

/**
 * Turn raw addresses into the ones we will really send to.
 * Returns the clean list plus how many were dropped and why.
 */
export async function pickRecipients(rawEmails, { type = "marketing" } = {}) {
  const seen = new Set();
  const emails = [];
  let invalid = 0;
  let duplicate = 0;

  for (const raw of rawEmails) {
    const e = validEmail(raw);
    if (!e) {
      invalid += 1;
    } else if (seen.has(e)) {
      duplicate += 1;
    } else {
      seen.add(e);
      emails.push(e);
    }
  }

  let optedOut = 0;
  let sendTo = emails;

  if (type === "marketing") {
    const blocked = await optedOutAmong(emails);
    optedOut = blocked.size;
    sendTo = emails.filter((e) => !blocked.has(e));
  }

  return { emails: sendTo, skipped: { invalid, duplicate, optedOut } };
}

async function finishIfDone(campaignId) {
  const waiting = await EmailLog.countDocuments({ campaign: campaignId, status: "queued" });
  if (!waiting) await EmailCampaign.updateOne({ _id: campaignId }, { $set: { status: "done" } });
}

/** Send every queued email of a campaign (one by one). Safe to call twice: it only takes rows still queued. */
const running = new Set();

export async function runCampaign(campaignId) {
  const id = String(campaignId);
  if (running.has(id)) return;
  running.add(id);

  try {
    const campaign = await EmailCampaign.findById(campaignId).lean();
    if (!campaign) return;

    const logs = await EmailLog.find({ campaign: campaignId, status: "queued" }).sort({ _id: 1 }).select("to").lean();
    const names = await firstNamesFor(logs.map((l) => l.to));

    for (const log of logs) {
      const built = buildCampaignEmail(campaign, log.to, names.get(log.to));

      try {
        await sendEmail({ to: log.to, ...built, meta: { logId: log._id } });
      } catch (err) {
        // sendEmail does not throw, but never let one bad row stop the rest.
        console.error("campaign send error:", err.message);
        await EmailLog.updateOne({ _id: log._id }, { $set: { status: "failed", error: String(err.message).slice(0, 300) }, $inc: { attempts: 1 } });
      }

      await sleep(delayMs());
    }

    await finishIfDone(campaignId);
  } catch (err) {
    console.error("campaign run error:", err.message);
  } finally {
    running.delete(id);
  }
}

/** After a restart: carry on with campaigns that still have queued emails. */
export async function resumeCampaigns() {
  const open = await EmailCampaign.find({ status: "sending" }).select("_id").lean();
  for (const c of open) runCampaign(c._id).catch(() => {});
}

/**
 * Send one saved email again.
 *   - order / return / tracking emails are rebuilt from the order as it is now (optionally as a different status)
 *   - campaign emails are rebuilt from their campaign
 * Returns { ok, error?, log } where log is the new log row.
 */
export async function resendLog(log, { template } = {}) {
  if (log.kind === "otp") return { ok: false, status: 400, error: "Sign-in codes can't be resent. The customer can ask for a new one." };

  // Trying a failed email again fixes that same row (it turns to "sent" when it works, or keeps the new error).
  // A resend of an email that was sent, or as a different email, is a new send and gets its own row.
  const retryInPlace = log.status === "failed" && (!template || template === log.template || log.kind === "campaign");
  const retryMeta = retryInPlace ? { logId: log._id } : {};

  if (log.kind === "campaign") {
    const campaign = log.campaign && (await EmailCampaign.findById(log.campaign).lean());
    if (!campaign) return { ok: false, status: 404, error: "The campaign for this email no longer exists." };

    const names = await firstNamesFor([log.to]);
    const built = buildCampaignEmail(campaign, log.to, names.get(log.to));
    const result = await sendEmail({ to: log.to, ...built, meta: retryInPlace ? retryMeta : { kind: "campaign", campaignId: campaign._id, resendOf: log._id } });

    return result.success ? { ok: true, inPlace: retryInPlace } : { ok: false, status: 502, error: failureText(result) };
  }

  const status = String(template || log.template || "").toLowerCase();
  if (!isEmailTemplate(status)) return { ok: false, status: 400, error: "Pick which email to send." };

  const order = log.order && (await Order.findById(log.order).lean());
  if (!order) return { ok: false, status: 404, error: "The order for this email no longer exists." };

  const r = await sendOrderTemplate(order, status, { reason: log.reason, resendOf: log._id, ...retryMeta });
  return { ...r, inPlace: retryInPlace };
}

/** Send an order email of a chosen status (used by resend, and by "send an order email" in the admin). */
export async function sendOrderTemplate(order, status, { reason, resendOf, logId } = {}) {
  if (!order?.email) return { ok: false, status: 400, error: "This order has no email address." };

  const { subject, text, html } = getEmailTemplate({ status, order, reason });
  const result = await sendEmail({ to: order.email, subject, text, html, meta: { ...orderEmailMeta(status, order, reason), resendOf, logId } });

  return result.success ? { ok: true } : { ok: false, status: 502, error: failureText(result) };
}

const failureText = (result) => String(result?.error?.message || result?.error?.name || "The email provider refused the email.").slice(0, 300);
