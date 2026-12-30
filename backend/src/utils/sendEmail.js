// utils/sendEmail.js

import { Resend } from "resend";
import dotenv from "dotenv";
import { getEmailTemplate } from "./emailTemplates.js";
import { orderEmailMeta, recordEmail } from "./emailLog.js";

dotenv.config();

const apiKey = process.env.EMAIL_PASS;

if (!process.env.EMAIL_USER || !apiKey) {
  throw new Error("EMAIL_USER and EMAIL_PASS must be set in environment");
}

const resend = new Resend(apiKey);

/**
 * Generic email sender
 */
export async function sendEmail({
  to,
  subject,
  text,
  html,
  headers,
  meta,
}) {
  const result = await deliver({ to, subject, text, html, headers });

  // Every attempt is written to the email log (admin "Emails" page); a log problem never fails the send.
  await recordEmail({ to, subject, meta, result });

  return result;
}

async function deliver({
  to,
  subject,
  text,
  html,
  headers,
}) {
  console.log(
    `sendEmail to=${to} subject=${subject} html=${Boolean(html)} text=${Boolean(text)}`
  );

  if (!to) {
    return {
      success: false,
      error: new Error("Missing 'to' address"),
    };
  }

  if (!subject) subject = "Notification";

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      text: text ?? undefined,
      html: html ?? undefined,
      headers: headers ?? undefined,
    });

    if (error) {
      console.error("Resend error:", error);

      return {
        success: false,
        error,
      };
    }

    return {
      success: true,
      info: data,
    };
  } catch (err) {
    console.error("sendEmail error:", err);

    return {
      success: false,
      error: err,
    };
  }
}

/**
 * Order email
 * Gets the templates and sends it.
 */
export async function sendOrderEmail({
  status,
  order,
  trackLink,
  reason,
}) {
  const { subject, text, html } = getEmailTemplate({
    status,
    order,
    trackLink,
    reason,
  });

  return await sendEmail({
    to: order.email,
    subject,
    text,
    html,
    meta: orderEmailMeta(status, order, reason),
  });
}