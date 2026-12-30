import { trackToken } from "./trackToken.js";

// Order / return / exchange / repair / sign-in-code emails.
// One layout for every email; each status only sets its words, progress step
// and extra cards. Built with tables + inline styles so Gmail, Outlook and
// Apple Mail all render it, and stacks into one column on phones.
//
// Look = the storefront theme: cream paper, brown ink, orange accents, square corners, condensed
// display headlines and mono labels. Web fonts only load in clients that allow them (Apple Mail,
// iOS Mail); everywhere else the fallback stacks below keep the same feel.

const BRAND = {
  name: "ENDPOINT",
  url: "https://garrib.com",
  support: "support@garrib.com",

  accent: "#F0532D", // orange
  black: "#3A1A0B", // brown ink (headers, dark buttons)
  bg: "#E9E0D2", // page behind the email
  paper: "#F6F2EA", // the email itself (cream)
  white: "#FBF8F2", // cards on the cream
  border: "#D9CFC2",
  text: "#3A1A0B",
  muted: "#7A6558",
  soft: "#ECE4D7", // sand
  tan: "#DCCDB8",
  green: "#2F6B1E",
  red: "#C42A1F",
  redSoft: "#F9E9E6",
};

const MONO = "'Space Mono','SFMono-Regular',Menlo,Consolas,'Liberation Mono','Courier New',monospace";
const DISPLAY = "'Oswald','Arial Narrow','Helvetica Neue',Arial,sans-serif";
const FONT = MONO;

const FONT_LINK =
  "https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Space+Mono:wght@400;700&display=swap";

/* =========================================================
   SMALL HELPERS
========================================================= */

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const money = (value) =>
  `₹${Math.round(Number(value || 0)).toLocaleString("en-IN")}`;

const formatDate = (value) => {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
};

const firstNameRaw = (order) => String(order?.shippingAddress?.firstName || "").trim() || "there";
const firstName = (order) => escapeHtml(firstNameRaw(order));

// /trackorder works for guests and signed-in users (the web route reads both params).
const trackUrl = (order) =>
  `${BRAND.url}/trackorder?email=${encodeURIComponent(order?.email || "")}` +
  `&orderNumber=${encodeURIComponent(order?.orderNumber || "")}` +
  // proves the link came from our email, so it opens the order on any device (see utils/trackToken.js)
  (trackToken(order) ? `&token=${trackToken(order)}` : "");

const isPrepaid = (order) => order?.paymentMethod === "razorpay";
const isPaid = (order) => isPrepaid(order) && order?.paymentStatus === "paid";
const paymentLabel = (order) => (isPrepaid(order) ? "Prepaid (Razorpay)" : "Cash on Delivery");
const orderTotal = (order) => Number(order?.total ?? order?.grandTotal ?? 0);

const imageUrl = (src) => (/^https?:\/\//i.test(String(src || "")) ? String(src) : "");

const trackingInfo = (order) => {
  const number =
    order?.fulfillmentDetails?.trackingNumber || order?.shipment?.trackingNumber || order?.trackingId || "";
  const carrier = order?.fulfillmentDetails?.carrier || "";
  return number ? { number, carrier } : null;
};

/* =========================================================
   BUILDING BLOCKS
========================================================= */

// Small orange "[ LABEL ]" eyebrow, like the site's section labels.
const label = (text) => `
<div style="font-family:${MONO};font-size:11px;line-height:15px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${BRAND.accent};">[ ${text} ]</div>`;

const card = (inner, { bg = BRAND.white } = {}) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background:${bg};border:1px solid ${BRAND.border};">
  <tr><td style="padding:20px;">${inner}</td></tr>
</table>`;

const spacer = (h = 16) => `<div style="height:${h}px;line-height:${h}px;font-size:1px;">&nbsp;</div>`;

const button = (text, url) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
  <tr>
    <td align="center" bgcolor="${BRAND.accent}" style="background:${BRAND.accent};">
      <a href="${escapeHtml(url)}" target="_blank" style="display:inline-block;padding:16px 38px;font-family:${MONO};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;text-decoration:none;color:#FFFFFF;">${escapeHtml(text)}&nbsp;&nbsp;&rarr;</a>
    </td>
  </tr>
</table>`;

// tone: "info" (sand), "good" (sand + orange bar), "bad" (red)
const notice = (title, body, tone = "info") => {
  const t = {
    info: { bg: BRAND.soft, border: BRAND.border, bar: BRAND.black, color: BRAND.text },
    good: { bg: BRAND.soft, border: BRAND.border, bar: BRAND.accent, color: BRAND.text },
    bad: { bg: BRAND.redSoft, border: "#EBC9C3", bar: BRAND.red, color: BRAND.red },
  }[tone];
  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background:${t.bg};border:1px solid ${t.border};">
  <tr>
    <td width="4" style="width:4px;background:${t.bar};font-size:1px;">&nbsp;</td>
    <td style="padding:16px 18px;">
      <div style="font-family:${MONO};font-size:12px;line-height:18px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;color:${t.color};">${title}</div>
      <div style="margin-top:5px;font-family:${MONO};font-size:13px;line-height:21px;color:${BRAND.muted};">${body}</div>
    </td>
  </tr>
</table>`;
};

// Rows of "Label ........ value" (rows with an empty value are skipped).
const keyValues = (rows) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  ${rows
    .filter((row) => row && row[1])
    .map(
      ([key, value]) => `
  <tr>
    <td style="padding:5px 0;font-family:${MONO};font-size:12px;line-height:19px;color:${BRAND.muted};">${key}</td>
    <td align="right" style="padding:5px 0 5px 10px;font-family:${MONO};font-size:12px;line-height:19px;font-weight:700;color:${BRAND.text};">${value}</td>
  </tr>`,
    )
    .join("")}
</table>`;

/* =========================================================
   PROGRESS BAR
========================================================= */

const FLOWS = {
  order: ["Placed", "Confirmed", "Shipped", "Out for delivery", "Delivered"],
  return: ["Requested", "Approved", "Received", "Refunded"],
  exchange: ["Requested", "Approved", "Processing", "Delivered"],
  repair: ["Requested", "Approved", "Repairing", "Sent back"],
};

const progress = (flow, step) => {
  const steps = FLOWS[flow];
  if (!steps) return "";
  const width = Math.floor(100 / steps.length);
  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    ${steps
      .map((name, i) => {
        const done = i <= step;
        const current = i === step;
        return `
    <td width="${width}%" valign="top" style="padding:0 2px;">
      <div style="height:6px;line-height:6px;font-size:1px;background:${done ? (current ? BRAND.accent : BRAND.black) : BRAND.tan};">&nbsp;</div>
      <div style="margin-top:9px;font-family:${MONO};font-size:9px;line-height:13px;font-weight:${current ? 700 : 400};letter-spacing:0.3px;text-transform:uppercase;color:${done ? BRAND.text : "#A89A8D"};">${name}</div>
    </td>`;
      })
      .join("")}
  </tr>
</table>`;
};

/* =========================================================
   ITEMS + PRICE SUMMARY
========================================================= */

const thumb = (src, size) => {
  const url = imageUrl(src);
  const h = Math.round(size * 1.25);
  return url
    ? `<img src="${escapeHtml(url)}" width="${size}" height="${h}" alt="" style="display:block;width:${size}px;height:${h}px;object-fit:cover;background:${BRAND.tan};border:0;" />`
    : `<div style="width:${size}px;height:${h}px;background:${BRAND.tan};"></div>`;
};

const itemRow = (item, last) => {
  const isBundle = Array.isArray(item.bundleProducts) && item.bundleProducts.length > 0;
  const qty = Number(item.quantity || 1);
  const lineTotal = Number(item.total ?? Number(item.price || 0) * qty);
  const meta = [item.variant && !isBundle ? `Size ${escapeHtml(item.variant)}` : "", `Qty ${qty}`]
    .filter(Boolean)
    .join(" &nbsp;/&nbsp; ");
  const line = last ? "" : `border-bottom:1px solid ${BRAND.border};`;

  const bundleList = isBundle
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;">
        ${item.bundleProducts
          .map(
            (p) => `
        <tr>
          <td valign="middle" style="padding:3px 10px 3px 0;">${thumb(p.mainImage, 28)}</td>
          <td valign="middle" style="padding:3px 0;font-family:${MONO};font-size:11px;line-height:17px;color:${BRAND.muted};">
            ${escapeHtml(p.title)}${p.variant ? ` &nbsp;/&nbsp; Size ${escapeHtml(p.variant)}` : ""}
          </td>
        </tr>`,
          )
          .join("")}
      </table>`
    : "";

  return `
<tr>
  <td valign="top" width="72" style="width:72px;padding:16px 14px 16px 0;${line}">${thumb(item.mainImage, 72)}</td>
  <td valign="top" style="padding:16px 0;${line}">
    ${isBundle ? `<span style="display:inline-block;margin-bottom:6px;padding:3px 8px;background:${BRAND.black};color:${BRAND.paper};font-family:${MONO};font-size:9px;line-height:12px;font-weight:700;letter-spacing:1px;">${item.customBundle ? "CUSTOM BUNDLE" : "BUNDLE"}</span>` : ""}
    <div style="font-family:${MONO};font-size:13px;line-height:20px;font-weight:700;color:${BRAND.text};">${escapeHtml(item.title)}</div>
    <div style="margin-top:4px;font-family:${MONO};font-size:11px;line-height:18px;color:${BRAND.muted};">${meta}</div>
    ${bundleList}
  </td>
  <td valign="top" align="right" style="padding:16px 0 16px 12px;white-space:nowrap;font-family:${MONO};font-size:13px;line-height:20px;font-weight:700;color:${BRAND.text};${line}">${money(lineTotal)}</td>
</tr>`;
};

const itemsCard = (order) => {
  const items = Array.isArray(order?.items) ? order.items : [];
  if (!items.length) return "";
  const count = items.reduce((n, i) => n + Number(i.quantity || 1), 0);
  return card(`
${label(`Your items (${count})`)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  ${items.map((item, i) => itemRow(item, i === items.length - 1)).join("")}
</table>`);
};

const priceCard = (order) => {
  const subtotal = Number(order?.subtotal || 0);
  const coupon = Number(order?.couponDiscount || 0);
  const totalSaving = Number(order?.discountAmount || 0);
  const otherSaving = Math.max(0, totalSaving - coupon); // bundle / product discounts
  const shipping = Number(order?.shippingFee || 0);
  const green = (v) => `<span style="color:${BRAND.green};">${v}</span>`;

  const rows = [
    ["Subtotal", money(subtotal)],
    otherSaving > 0 ? ["Bundle &amp; product savings", green(`−${money(otherSaving)}`)] : null,
    coupon > 0 ? [`Coupon${order?.discountCode ? ` (${escapeHtml(order.discountCode)})` : ""}`, green(`−${money(coupon)}`)] : null,
    [isPrepaid(order) ? "Shipping" : "Shipping &amp; COD fee", shipping > 0 ? money(shipping) : green("FREE")],
  ];

  return card(`
${label("Payment summary")}
${spacer(8)}
${keyValues(rows)}
<div style="height:1px;line-height:1px;font-size:1px;background:${BRAND.border};margin:12px 0;">&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td style="font-family:${MONO};font-size:12px;line-height:22px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;color:${BRAND.text};">
      ${isPaid(order) ? "Total paid" : isPrepaid(order) ? "Order total" : "To pay on delivery"}
    </td>
    <td align="right" style="font-family:${DISPLAY};font-size:30px;line-height:34px;font-weight:700;color:${BRAND.accent};">${money(orderTotal(order))}</td>
  </tr>
</table>
${
  totalSaving > 0
    ? `${spacer(12)}<div style="padding:10px 12px;background:${BRAND.soft};font-family:${MONO};font-size:11px;line-height:17px;font-weight:700;letter-spacing:0.3px;text-transform:uppercase;color:${BRAND.green};text-align:center;">You saved ${money(totalSaving)} on this order</div>`
    : ""
}`);
};

// Address + order info side by side (stacked on phones).
const detailsCard = (order, showEta) => {
  const a = order?.shippingAddress || {};
  const cityLine = [a.city, a.state].filter(Boolean).join(", ") + (a.zip ? ` - ${a.zip}` : "");
  const address = [
    [a.firstName, a.lastName].filter(Boolean).join(" "),
    [a.address, a.apartment].filter(Boolean).join(", "),
    cityLine,
    a.country,
    a.phone ? `Phone: ${a.phone}` : "",
  ]
    .map((l) => String(l || "").trim())
    .filter(Boolean)
    .map(escapeHtml)
    .join("<br/>");

  const tracking = trackingInfo(order);
  const info = keyValues([
    ["Order", escapeHtml(order?.orderNumber)],
    ["Placed on", formatDate(order?.createdAt)],
    ["Payment", paymentLabel(order)],
    ["Arriving by", showEta ? formatDate(order?.estimatedDelivery) : ""],
    ["Courier", escapeHtml(tracking?.carrier)],
    ["Tracking no.", escapeHtml(tracking?.number)],
  ]);

  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td class="stack" width="50%" valign="top" style="padding-right:6px;">
      ${card(`${label("Delivering to")}${spacer(8)}<div style="font-family:${MONO};font-size:12px;line-height:20px;color:${BRAND.text};">${address || "—"}</div>`)}
    </td>
    <td class="stack stack-gap" width="50%" valign="top" style="padding-left:6px;">
      ${card(`${label("Order details")}${spacer(4)}${info}`)}
    </td>
  </tr>
</table>`;
};

const helpCard = (order) =>
  card(
    `
<div style="font-family:${MONO};font-size:12px;line-height:18px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;color:${BRAND.text};">Need help with this order?</div>
<div style="margin-top:5px;font-family:${MONO};font-size:12px;line-height:20px;color:${BRAND.muted};">
  Write to <a href="mailto:${BRAND.support}" style="color:${BRAND.text};font-weight:700;">${BRAND.support}</a>
  with your order number <strong style="color:${BRAND.text};">${escapeHtml(order?.orderNumber)}</strong> and we'll sort it out.
</div>`,
    { bg: BRAND.soft },
  );

/* =========================================================
   PAGE SHELL (shared by every email)
========================================================= */

// Wraps `rows` (table rows inside the 600px column) in the common page: head, header, footer.
// `rightOfLogo` is the small text at the right of the header; `footerNote` the line above the copyright.
const shell = ({ preheader, rightOfLogo, rows, footerLinks, footerNote }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light only" />
<title>${BRAND.name}</title>
<link href="${FONT_LINK}" rel="stylesheet" />
<style>
  @media only screen and (max-width:620px) {
    .container { width:100% !important; }
    .px { padding-left:20px !important; padding-right:20px !important; }
    .stack { display:block !important; width:100% !important; padding:0 !important; }
    .stack-gap { padding-top:12px !important; }
    .title { font-size:36px !important; line-height:38px !important; }
    .code { font-size:34px !important; letter-spacing:8px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.bg};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.bg};">
<tr><td align="center" style="padding:28px 12px;">

<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:${BRAND.paper};border:1px solid ${BRAND.border};">

  <!-- Brand bar -->
  <tr>
    <td class="px" style="background:${BRAND.black};padding:22px 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td>
            <a href="${BRAND.url}" style="text-decoration:none;font-family:'Archivo Black','Arial Black',Arial,sans-serif;font-size:22px;line-height:26px;font-weight:900;font-style:italic;letter-spacing:-0.5px;color:${BRAND.paper};">${BRAND.name}</a>
          </td>
          <td align="right" style="font-family:${MONO};font-size:11px;line-height:16px;letter-spacing:0.6px;text-transform:uppercase;color:${BRAND.tan};">${rightOfLogo || ""}</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr><td style="height:4px;background:${BRAND.accent};font-size:1px;line-height:4px;">&nbsp;</td></tr>

  ${rows}

  <!-- Footer -->
  <tr>
    <td class="px" align="center" style="background:${BRAND.black};padding:30px 32px;">
      <div style="font-family:'Archivo Black','Arial Black',Arial,sans-serif;font-size:18px;line-height:22px;font-weight:900;font-style:italic;letter-spacing:-0.4px;color:${BRAND.paper};">${BRAND.name}</div>
      <div style="margin-top:4px;font-family:${MONO};font-size:10px;line-height:15px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.accent};">Wear your story.</div>
      <div style="margin-top:16px;font-family:${MONO};font-size:11px;line-height:18px;letter-spacing:0.5px;text-transform:uppercase;">
        ${footerLinks
          .map((l) => `<a href="${escapeHtml(l.url)}" style="color:${BRAND.tan};text-decoration:none;">${l.label}</a>`)
          .join("&nbsp;&nbsp;/&nbsp;&nbsp;")}
      </div>
      <div style="margin-top:16px;font-family:${MONO};font-size:11px;line-height:17px;color:#A89A8D;">
        ${footerNote}<br/>
        © ${new Date().getFullYear()} ${BRAND.name}. All rights reserved.
      </div>
    </td>
  </tr>

</table>
</td></tr>
</table>
</body>
</html>`;

/* =========================================================
   ORDER / RETURN EMAIL LAYOUT
========================================================= */

const layout = ({ preheader, badge, title, intro, flow, step, notices, cta, secondary, order }) =>
  shell({
    preheader,
    rightOfLogo: order?.orderNumber ? escapeHtml(order.orderNumber) : "",
    footerLinks: [
      { label: "Shop", url: BRAND.url },
      { label: "Track order", url: trackUrl(order) },
      { label: "Help", url: `mailto:${BRAND.support}` },
    ],
    footerNote: "You're getting this email because you placed an order at garrib.com.",
    rows: `
  <!-- Hero -->
  <tr>
    <td class="px" style="background:${BRAND.paper};padding:38px 32px 8px;">
      ${label(escapeHtml(badge))}
      <div class="title" style="margin-top:14px;font-family:${DISPLAY};font-size:44px;line-height:46px;font-weight:700;letter-spacing:-0.5px;text-transform:uppercase;color:${BRAND.text};">${title}</div>
      <div style="margin-top:16px;font-family:${MONO};font-size:13px;line-height:22px;color:${BRAND.muted};">${intro}</div>
      ${order?.orderNumber ? `<div style="margin-top:16px;font-family:${MONO};font-size:11px;line-height:18px;letter-spacing:0.4px;text-transform:uppercase;color:${BRAND.muted};">Order <strong style="color:${BRAND.text};">${escapeHtml(order.orderNumber)}</strong>${order.createdAt ? ` &nbsp;/&nbsp; ${formatDate(order.createdAt)}` : ""}</div>` : ""}
    </td>
  </tr>

  ${flow ? `<tr><td class="px" style="background:${BRAND.paper};padding:24px 32px 4px;">${progress(flow, step)}</td></tr>` : ""}

  <tr>
    <td class="px" align="center" style="background:${BRAND.paper};padding:28px 32px 6px;">
      ${button(cta.label, cta.url)}
      ${secondary ? `<div style="margin-top:16px;font-family:${MONO};font-size:11px;line-height:18px;letter-spacing:0.4px;text-transform:uppercase;"><a href="${escapeHtml(secondary.url)}" style="color:${BRAND.text};text-decoration:underline;">${escapeHtml(secondary.label)}</a></div>` : ""}
    </td>
  </tr>

  <!-- Cards -->
  <tr>
    <td class="px" style="background:${BRAND.paper};padding:26px 32px 34px;">
      ${notices.map((n) => n + spacer(12)).join("")}
      ${itemsCard(order)}
      ${spacer(12)}
      ${priceCard(order)}
      ${spacer(12)}
      ${detailsCard(order, flow === "order" && step < 4)}
      ${spacer(12)}
      ${helpCard(order)}
    </td>
  </tr>`,
  });

/* =========================================================
   SIGN-IN CODE EMAIL
========================================================= */

export const getOtpEmail = (otp, minutes = 10) => {
  const code = escapeHtml(otp);

  return {
    subject: "Your ENDPOINT sign-in code",
    text: [
      BRAND.name,
      "",
      `Your sign-in code is ${otp}`,
      "",
      `It works for ${minutes} minutes. If you didn't ask for it, ignore this email. Never share this code with anyone.`,
      "",
      `Help: ${BRAND.support}`,
    ].join("\n"),
    html: shell({
      preheader: `${otp} is your ENDPOINT sign-in code`,
      rightOfLogo: "Sign in",
      footerLinks: [
        { label: "Shop", url: BRAND.url },
        { label: "Help", url: `mailto:${BRAND.support}` },
      ],
      footerNote: "You're getting this email because someone asked to sign in to ENDPOINT with this address.",
      rows: `
  <tr>
    <td class="px" style="background:${BRAND.paper};padding:38px 32px 10px;">
      ${label("Verification code")}
      <div class="title" style="margin-top:14px;font-family:${DISPLAY};font-size:44px;line-height:46px;font-weight:700;letter-spacing:-0.5px;text-transform:uppercase;color:${BRAND.text};">Your sign-in code.</div>
      <div style="margin-top:16px;font-family:${MONO};font-size:13px;line-height:22px;color:${BRAND.muted};">Enter this code to continue signing in to your ENDPOINT account. It works for <strong style="color:${BRAND.text};">${minutes} minutes</strong>.</div>
    </td>
  </tr>
  <tr>
    <td class="px" style="background:${BRAND.paper};padding:22px 32px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="center" bgcolor="${BRAND.black}" style="background:${BRAND.black};padding:30px 12px;">
            <div class="code" style="font-family:${MONO};font-size:44px;line-height:48px;font-weight:700;letter-spacing:12px;color:${BRAND.paper};">${code}</div>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td class="px" style="background:${BRAND.paper};padding:22px 32px 34px;">
      ${notice("Keep it private", "Never share this code with anyone. ENDPOINT will never ask you for it. If you didn't ask for it, you can safely ignore this email.", "info")}
    </td>
  </tr>`,
    }),
  };
};

/* =========================================================
   PLAIN-TEXT VERSION (for clients that block HTML)
========================================================= */

const plainText = ({ heading, message, order, url }) =>
  [
    BRAND.name,
    "",
    heading,
    "",
    `Hi ${firstNameRaw(order)}, ${message}`,
    "",
    `Order: ${order?.orderNumber || ""}`,
    ...(order?.items || []).map(
      (i) => `- ${i.title}${i.variant ? ` (Size ${i.variant})` : ""} x${i.quantity || 1}: ${money(i.total ?? i.price)}`,
    ),
    `Total: ${money(orderTotal(order))} (${paymentLabel(order)})`,
    "",
    `Track your order: ${url}`,
    `Help: ${BRAND.support}`,
  ].join("\n");

/* =========================================================
   STATUS CONTENT
   Each status sets: subject, badge, title, message (one sentence after
   "Hi <name>, "), optional progress flow/step, notices and button.
========================================================= */

const refundNotice = (order) =>
  isPaid(order)
    ? notice(
        "Your refund",
        `${money(orderTotal(order))} goes back to your original payment method. Banks usually show it within 5–7 working days.`,
        "good",
      )
    : notice("Nothing was charged", "This order wasn't paid online, so there is nothing to refund.", "info");

const reasonNotice = (reason, title = "Note from our team") =>
  reason ? notice(title, escapeHtml(reason), "info") : "";

const declinedNotice = (reason) =>
  reasonNotice(reason, "Reason") || notice("Questions?", `Write to ${BRAND.support} and our team will help.`, "info");

const trackingNotice = (order) => {
  const t = trackingInfo(order);
  return t
    ? notice(
        "Tracking details",
        `${t.carrier ? `${escapeHtml(t.carrier)} &nbsp;·&nbsp; ` : ""}Tracking no. <strong style="color:${BRAND.text};">${escapeHtml(t.number)}</strong>`,
        "good",
      )
    : "";
};

const codNotice = (order) =>
  isPrepaid(order)
    ? ""
    : notice(
        "Pay on delivery",
        `Please keep <strong style="color:${BRAND.text};">${money(orderTotal(order))}</strong> ready (cash or UPI) when your order arrives.`,
        "info",
      );

const CONTENT = {
  placed: (order) => ({
    subject: "Thanks for your order",
    badge: "Order placed",
    title: "Thanks for your order.",
    message: "we've got your order and we're getting it ready.",
    flow: "order",
    step: 0,
    notices: [codNotice(order)],
  }),

  pending: () => ({
    subject: "We're confirming your payment",
    badge: "Payment pending",
    title: "We're confirming your payment.",
    message:
      "we've received your order and are waiting for the payment confirmation. This usually takes a few minutes, and we'll email you as soon as it's confirmed.",
    flow: "order",
    step: 0,
  }),

  confirmed: (order) => ({
    subject: "Your order is confirmed",
    badge: "Confirmed",
    title: "Your order is confirmed.",
    message: "thanks for shopping with ENDPOINT. We're packing your order now and will email you the moment it ships.",
    flow: "order",
    step: 1,
    notices: [codNotice(order)],
  }),

  dispatched: (order) => ({
    subject: "Your order has shipped",
    badge: "Shipped",
    title: "Your order is on its way.",
    message: "your package has left our warehouse and is with our delivery partner.",
    flow: "order",
    step: 2,
    notices: [trackingNotice(order), codNotice(order)],
  }),

  shipped: (order) => ({
    subject: "Your order has shipped",
    badge: "Shipped",
    title: "Your order is on its way.",
    message: "your package is moving through the courier network towards you.",
    flow: "order",
    step: 2,
    notices: [trackingNotice(order), codNotice(order)],
  }),

  "out for delivery": (order) => ({
    subject: "Your order arrives today",
    badge: "Out for delivery",
    title: "Your order arrives today.",
    message: "our delivery partner is on the way to you. Please keep your phone close in case they need to call.",
    flow: "order",
    step: 3,
    notices: [trackingNotice(order), codNotice(order)],
  }),

  delivered: () => ({
    subject: "Delivered. Enjoy your new fit",
    badge: "Delivered",
    title: "Delivered. Enjoy the fit.",
    message:
      "your order has been delivered. We hope you love it. If something isn't right, you can request a return, exchange or repair from your order page.",
    flow: "order",
    step: 4,
    cta: { label: "View order" },
    secondary: { label: "Shop new arrivals", url: BRAND.url },
  }),

  cancelled: (order, { reason }) => ({
    subject: "Your order has been cancelled",
    badge: "Cancelled",
    title: "Your order has been cancelled.",
    message: "this order has been cancelled and nothing will be shipped.",
    notices: [reasonNotice(reason || order?.cancelReason, "Reason"), refundNotice(order)],
    cta: { label: "Continue shopping", url: BRAND.url },
    secondary: { label: "View order" },
  }),

  refunded: (order, { reason }) => ({
    subject: "Your refund has been processed",
    badge: "Refunded",
    title: "Your refund is on its way.",
    message: "we've processed the refund for this order.",
    notices: [
      notice(
        "Refund details",
        isPrepaid(order)
          ? "The money goes back to your original payment method. Banks usually show it within 5–7 working days."
          : "For Cash on Delivery orders, our team will contact you to send the refund to your bank account or UPI.",
        "good",
      ),
      reasonNotice(reason),
    ],
  }),

  /* ---------- Returns ---------- */

  "return requested": () => ({
    subject: "We've received your return request",
    badge: "Return requested",
    title: "Return request received.",
    message: "our team will review it shortly and email you the next steps.",
    flow: "return",
    step: 0,
  }),

  "return approved": (order, { reason }) => ({
    subject: "Your return is approved",
    badge: "Return approved",
    title: "Your return is approved.",
    message: "please pack the item(s) with their tags attached. Our courier partner will contact you to arrange the pickup.",
    flow: "return",
    step: 1,
    notices: [reasonNotice(reason)],
  }),

  "return rejected": (order, { reason }) => ({
    subject: "Update on your return request",
    badge: "Return declined",
    title: "We couldn't approve this return.",
    message: "after reviewing your request, we aren't able to accept this return.",
    notices: [declinedNotice(reason)],
  }),

  returned: (order, { reason }) => ({
    subject: "We've received your return",
    badge: "Return received",
    title: "We've got your return.",
    message: "your item(s) reached us. Once our quality check is done, we'll start your refund and email you.",
    flow: "return",
    step: 2,
    notices: [reasonNotice(reason)],
  }),

  /* ---------- Exchanges ---------- */

  "exchange requested": () => ({
    subject: "We've received your exchange request",
    badge: "Exchange requested",
    title: "Exchange request received.",
    message: "our team will review it shortly and email you the next steps.",
    flow: "exchange",
    step: 0,
  }),

  "exchange approved": (order, { reason }) => ({
    subject: "Your exchange is approved",
    badge: "Exchange approved",
    title: "Your exchange is approved.",
    message: "please pack the item(s) with their tags attached. Our courier partner will contact you to arrange the pickup.",
    flow: "exchange",
    step: 1,
    notices: [reasonNotice(reason)],
  }),

  "exchange rejected": (order, { reason }) => ({
    subject: "Update on your exchange request",
    badge: "Exchange declined",
    title: "We couldn't approve this exchange.",
    message: "after reviewing your request, we aren't able to accept this exchange.",
    notices: [declinedNotice(reason)],
  }),

  "exchange processing": (order, { reason }) => ({
    subject: "Your exchange is being prepared",
    badge: "Exchange processing",
    title: "We're preparing your exchange.",
    message: "we've received your item(s) and are getting the replacement ready to ship.",
    flow: "exchange",
    step: 2,
    notices: [reasonNotice(reason)],
  }),

  exchanged: () => ({
    subject: "Your exchange is complete",
    badge: "Exchange complete",
    title: "Your exchange is complete.",
    message: "your replacement is with you. Enjoy the new fit.",
    flow: "exchange",
    step: 3,
    cta: { label: "Shop new arrivals", url: BRAND.url },
  }),

  /* ---------- Repairs ---------- */

  "repair requested": () => ({
    subject: "We've received your repair request",
    badge: "Repair requested",
    title: "Repair request received.",
    message: "our team will review it shortly and email you the next steps.",
    flow: "repair",
    step: 0,
  }),

  "repair approved": (order, { reason }) => ({
    subject: "Your repair is approved",
    badge: "Repair approved",
    title: "Your repair is approved.",
    message: "please pack the item(s). Our courier partner will contact you to arrange the pickup.",
    flow: "repair",
    step: 1,
    notices: [reasonNotice(reason)],
  }),

  "repair rejected": (order, { reason }) => ({
    subject: "Update on your repair request",
    badge: "Repair declined",
    title: "We couldn't approve this repair.",
    message: "after reviewing your request, we aren't able to accept this repair.",
    notices: [declinedNotice(reason)],
  }),

  "repair processing": (order, { reason }) => ({
    subject: "Your item is being repaired",
    badge: "Repair in progress",
    title: "Your item is being repaired.",
    message: "it's with our team now. We'll email you as soon as it's on its way back.",
    flow: "repair",
    step: 2,
    notices: [reasonNotice(reason)],
  }),

  repaired: () => ({
    subject: "Your repair is complete",
    badge: "Repair complete",
    title: "Your repair is complete.",
    message: "your item has been repaired and sent back to you.",
    flow: "repair",
    step: 3,
  }),

  /* ---------- Admin "send the customer an update" ---------- */

  update: (order) => ({
    subject: "An update on your order",
    badge: "Order update",
    title: "An update on your order.",
    message: `your order status is now "${String(order?.orderStatus || "updated")}".`,
    flow: (() => {
      const step = ORDER_STEP[String(order?.orderStatus || "").toLowerCase()];
      return step === undefined ? null : "order";
    })(),
    step: ORDER_STEP[String(order?.orderStatus || "").toLowerCase()],
  }),

  /* ---------- Tracking link on request ---------- */

  tracking: (order) => {
    const step = ORDER_STEP[String(order?.orderStatus || "").toLowerCase()];
    return {
      subject: "Your order tracking link",
      badge: "Tracking",
      title: "Here's your tracking link.",
      message: "follow your order anytime with the button below. We'll also email you at every step.",
      flow: step === undefined ? null : "order",
      step,
      notices: [trackingNotice(order)],
    };
  },
};

// Where an order is in the order flow (for the tracking email's progress bar).
const ORDER_STEP = { pending: 0, placed: 0, confirmed: 1, dispatched: 2, shipped: 2, "out for delivery": 3, delivered: 4 };

/* =========================================================
   EXPORT
========================================================= */

export const getEmailTemplate = ({ status, order, actor, reason }) => {
  const s = String(status || "").toLowerCase();
  const build = CONTENT[s] || CONTENT.pending;
  const c = build(order, { actor, reason });

  const url = trackUrl(order);
  const cta = { label: "Track order", url, ...(c.cta || {}) };
  const secondary = c.secondary ? { url, ...c.secondary } : null;

  return {
    // Order number at the end keeps each order's emails easy to find.
    subject: `${c.subject} • ${order?.orderNumber || ""}`,
    text: plainText({ heading: c.title, message: c.message, order, url }),
    html: layout({
      preheader: `${c.title} Order ${order?.orderNumber || ""}`,
      badge: c.badge,
      title: escapeHtml(c.title),
      intro: `Hi <strong style="color:${BRAND.text};">${firstName(order)}</strong>, ${c.message}`,
      flow: c.flow,
      step: c.step,
      notices: (c.notices || []).filter(Boolean),
      cta,
      secondary,
      order,
    }),
  };
};

/* =========================================================
   ADMIN: TEMPLATE LIST + CAMPAIGN EMAIL
========================================================= */

// What the admin can pick when (re)sending an order email.
const TEMPLATE_LABELS = [
  ["Order", [["placed", "Order placed"], ["pending", "Payment pending"], ["confirmed", "Order confirmed"], ["shipped", "Shipped"], ["out for delivery", "Out for delivery"], ["delivered", "Delivered"], ["cancelled", "Cancelled"], ["refunded", "Refunded"], ["tracking", "Tracking link"], ["update", "Status update"]]],
  ["Return", [["return requested", "Return requested"], ["return approved", "Return approved"], ["return rejected", "Return declined"], ["returned", "Return received"]]],
  ["Exchange", [["exchange requested", "Exchange requested"], ["exchange approved", "Exchange approved"], ["exchange rejected", "Exchange declined"], ["exchange processing", "Exchange processing"], ["exchanged", "Exchange complete"]]],
  ["Repair", [["repair requested", "Repair requested"], ["repair approved", "Repair approved"], ["repair rejected", "Repair declined"], ["repair processing", "Repair in progress"], ["repaired", "Repair complete"]]],
];

export const EMAIL_TEMPLATES = TEMPLATE_LABELS.flatMap(([group, items]) => items.map(([key, name]) => ({ key, label: name, group })));

export const isEmailTemplate = (key) => EMAIL_TEMPLATES.some((t) => t.key === String(key || "").toLowerCase());

// "Hi {{firstName}}" in the subject or message becomes the customer's first name ("there" when unknown).
const mergeFields = (text, firstNameValue) => String(text ?? "").replace(/\{\{\s*firstName\s*\}\}/gi, firstNameValue || "there");

/**
 * A message the admin wrote (Admin → Customers → Email). `type` "marketing" adds the unsubscribe link,
 * "service" is an account/order notice.
 */
export const getCampaignEmail = ({ subject, heading, message, ctaLabel, ctaUrl, firstName: first, unsubscribeUrl, type = "marketing" }) => {
  const name = String(first || "").trim() || "there";
  const finalSubject = mergeFields(subject, name);
  const body = String(message ?? "")
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((p) => mergeFields(p, name).trim())
    .filter(Boolean);
  const title = mergeFields(heading || subject, name);
  const marketing = type !== "service";
  const hasCta = ctaLabel && /^https?:\/\//i.test(String(ctaUrl || ""));

  const html = shell({
    preheader: body[0] ? body[0].slice(0, 110) : finalSubject,
    rightOfLogo: marketing ? "News" : "Notice",
    footerLinks: [
      { label: "Shop", url: BRAND.url },
      { label: "Help", url: `mailto:${BRAND.support}` },
      ...(marketing && unsubscribeUrl ? [{ label: "Unsubscribe", url: unsubscribeUrl }] : []),
    ],
    footerNote: marketing
      ? "You're getting this email because you shop with or subscribed to ENDPOINT at garrib.com."
      : "This is a service message about your ENDPOINT account or orders.",
    rows: `
  <tr>
    <td class="px" style="background:${BRAND.paper};padding:38px 32px 8px;">
      ${label(marketing ? "From ENDPOINT" : "Important")}
      <div class="title" style="margin-top:14px;font-family:${DISPLAY};font-size:44px;line-height:46px;font-weight:700;letter-spacing:-0.5px;text-transform:uppercase;color:${BRAND.text};">${escapeHtml(title)}</div>
      <div style="margin-top:18px;font-family:${MONO};font-size:13px;line-height:22px;color:${BRAND.text};">
        ${body.map((p) => `<p style="margin:0 0 14px;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`).join("")}
      </div>
    </td>
  </tr>
  ${hasCta ? `<tr><td class="px" align="center" style="background:${BRAND.paper};padding:14px 32px 6px;">${button(ctaLabel, ctaUrl)}</td></tr>` : ""}
  <tr><td class="px" style="background:${BRAND.paper};padding:26px 32px 34px;">
    ${card(`<div style="font-family:${MONO};font-size:12px;line-height:20px;color:${BRAND.muted};">Questions? Write to <a href="mailto:${BRAND.support}" style="color:${BRAND.text};font-weight:700;">${BRAND.support}</a> and we'll help.</div>`, { bg: BRAND.soft })}
  </td></tr>`,
  });

  const text = [
    BRAND.name,
    "",
    title,
    "",
    ...body.flatMap((p) => [p, ""]),
    ...(hasCta ? [`${ctaLabel}: ${ctaUrl}`, ""] : []),
    `Help: ${BRAND.support}`,
    ...(marketing && unsubscribeUrl ? [`Unsubscribe: ${unsubscribeUrl}`] : []),
  ].join("\n");

  return { subject: finalSubject, text, html };
};
