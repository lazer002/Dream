import { Resend } from "resend";
import dotenv from "dotenv";

import { getOtpEmail } from "./emailTemplates.js";
import { recordEmail } from "./emailLog.js";

dotenv.config();

const resend = new Resend(process.env.EMAIL_PASS);


// Resend reports failures as { error } instead of throwing; throw so the
// OTP route answers "Failed to send OTP" instead of a false "OTP sent".
export const sendOtpMail = async (to, otp, minutes = 10) => {
  const { subject, text, html } = getOtpEmail(otp, minutes);

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to,
    subject,
    text,
    html,
  });
  // Log it (recipient and outcome only: the code itself is never stored).
  await recordEmail({ to, subject, meta: { kind: "otp", template: "sign-in code" }, result: error ? { success: false, error } : { success: true, info: data } });

  if (error) throw new Error(`Resend: ${error.message || error.name || "send failed"}`);
  return data;
};
