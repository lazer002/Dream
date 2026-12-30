// Order / return / exchange / repair emails.
// One layout for every email; each status only sets its words, progress step
// and extra cards. Built with tables + inline styles so Gmail, Outlook and
// Apple Mail all render it, and stacks into one column on phones.

const BRAND = {
  name: "ENDPOINT",
  url: "https://garrib.com",
  support: "support@garrib.com",

  accent: "#B6FF2E",
  black: "#111111",
  bg: "#F2F2EF",
  white: "#FFFFFF",
  border: "#E6E6E1",
  text: "#171717",
  muted: "#6B6B66",
  soft: "#F7F7F5",
  green: "#3C7A00",
  red: "#C8312B",
  redSoft: "#FDF1F0",
};

const FONT = "Arial,Helvetica,sans-serif";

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
  `&orderNumber=${encodeURIComponent(order?.orderNumber || "")}`;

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

const label = (text) => `
<div style="font-family:${FONT};font-size:10px;line-height:14px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#8A8A84;">${text}</div>`;

const card = (inner, { bg = BRAND.white } = {}) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background:${bg};border:1px solid ${BRAND.border};border-radius:14px;">
  <tr><td style="padding:20px;">${inner}</td></tr>
</table>`;

const spacer = (h = 16) => `<div style="height:${h}px;line-height:${h}px;font-size:1px;">&nbsp;</div>`;

const button = (text, url) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
  <tr>
    <td align="center" bgcolor="${BRAND.black}" style="border-radius:999px;">
      <a href="${escapeHtml(url)}" target="_blank" style="display:inline-block;padding:15px 34px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;text-decoration:none;color:${BRAND.accent};border-radius:999px;">${escapeHtml(text)}</a>
    </td>
  </tr>
</table>`;

// tone: "info" (grey), "good" (lime), "bad" (red)
const notice = (title, body, tone = "info") => {
  const t = {
    info: { bg: BRAND.soft, border: BRAND.border, bar: BRAND.black, color: BRAND.text },
    good: { bg: "#F6FDE9", border: "#DDF5B0", bar: BRAND.accent, color: BRAND.text },
    bad: { bg: BRAND.redSoft, border: "#F4D3D0", bar: BRAND.red, color: BRAND.red },
  }[tone];
  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background:${t.bg};border:1px solid ${t.border};border-radius:14px;">
  <tr>
    <td width="4" style="width:4px;background:${t.bar};border-radius:14px 0 0 14px;font-size:1px;">&nbsp;</td>
    <td style="padding:16px 18px;">
      <div style="font-family:${FONT};font-size:14px;line-height:20px;font-weight:700;color:${t.color};">${title}</div>
      <div style="margin-top:4px;font-family:${FONT};font-size:13px;line-height:20px;color:${BRAND.muted};">${body}</div>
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
    <td style="padding:5px 0;font-family:${FONT};font-size:13px;line-height:19px;color:${BRAND.muted};">${key}</td>
    <td align="right" style="padding:5px 0 5px 10px;font-family:${FONT};font-size:13px;line-height:19px;font-weight:700;color:${BRAND.text};">${value}</td>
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
      <div style="height:6px;line-height:6px;font-size:1px;border-radius:3px;background:${done ? (current ? BRAND.accent : BRAND.black) : "#DEDED8"};">&nbsp;</div>
      <div style="margin-top:8px;font-family:${FONT};font-size:10px;line-height:13px;font-weight:${current ? 700 : 400};color:${done ? BRAND.text : "#A3A39D"};">${name}</div>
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
    ? `<img src="${escapeHtml(url)}" width="${size}" height="${h}" alt="" style="display:block;width:${size}px;height:${h}px;object-fit:cover;border-radius:${size > 40 ? 10 : 6}px;background:${BRAND.soft};border:0;" />`
    : `<div style="width:${size}px;height:${h}px;border-radius:${size > 40 ? 10 : 6}px;background:${BRAND.soft};"></div>`;
};

const itemRow = (item, last) => {
  const isBundle = Array.isArray(item.bundleProducts) && item.bundleProducts.length > 0;
  const qty = Number(item.quantity || 1);
  const lineTotal = Number(item.total ?? Number(item.price || 0) * qty);
  const meta = [item.variant && !isBundle ? `Size ${escapeHtml(item.variant)}` : "", `Qty ${qty}`]
    .filter(Boolean)
    .join(" &nbsp;·&nbsp; ");
  const line = last ? "" : `border-bottom:1px solid ${BRAND.border};`;

  const bundleList = isBundle
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;">
        ${item.bundleProducts
          .map(
            (p) => `
        <tr>
          <td valign="middle" style="padding:3px 10px 3px 0;">${thumb(p.mainImage, 28)}</td>
          <td valign="middle" style="padding:3px 0;font-family:${FONT};font-size:12px;line-height:17px;color:${BRAND.muted};">
            ${escapeHtml(p.title)}${p.variant ? ` &nbsp;·&nbsp; Size ${escapeHtml(p.variant)}` : ""}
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
    ${isBundle ? `<span style="display:inline-block;margin-bottom:6px;padding:3px 8px;border-radius:999px;background:${BRAND.black};color:${BRAND.accent};font-family:${FONT};font-size:9px;line-height:12px;font-weight:700;letter-spacing:1.2px;">${item.customBundle ? "CUSTOM BUNDLE" : "BUNDLE"}</span>` : ""}
    <div style="font-family:${FONT};font-size:14px;line-height:20px;font-weight:700;color:${BRAND.text};">${escapeHtml(item.title)}</div>
    <div style="margin-top:4px;font-family:${FONT};font-size:12px;line-height:18px;color:${BRAND.muted};">${meta}</div>
    ${bundleList}
  </td>
  <td valign="top" align="right" style="padding:16px 0 16px 12px;white-space:nowrap;font-family:${FONT};font-size:14px;line-height:20px;font-weight:700;color:${BRAND.text};${line}">${money(lineTotal)}</td>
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
    <td style="font-family:${FONT};font-size:15px;line-height:22px;font-weight:700;color:${BRAND.text};">
      ${isPaid(order) ? "Total paid" : isPrepaid(order) ? "Order total" : "To pay on delivery"}
    </td>
    <td align="right" style="font-family:${FONT};font-size:20px;line-height:26px;font-weight:900;color:${BRAND.text};">${money(orderTotal(order))}</td>
  </tr>
</table>
${
  totalSaving > 0
    ? `${spacer(12)}<div style="padding:10px 12px;border-radius:10px;background:#F6FDE9;font-family:${FONT};font-size:12px;line-height:17px;font-weight:700;color:${BRAND.green};text-align:center;">You saved ${money(totalSaving)} on this order</div>`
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
      ${card(`${label("Delivering to")}${spacer(8)}<div style="font-family:${FONT};font-size:13px;line-height:20px;color:${BRAND.text};">${address || "—"}</div>`)}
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
<div style="font-family:${FONT};font-size:14px;line-height:20px;font-weight:700;color:${BRAND.text};">Need help with this order?</div>
<div style="margin-top:3px;font-family:${FONT};font-size:13px;line-height:19px;color:${BRAND.muted};">
  Write to <a href="mailto:${BRAND.support}" style="color:${BRAND.text};font-weight:700;">${BRAND.support}</a>
  with your order number <strong style="color:${BRAND.text};">${escapeHtml(order?.orderNumber)}</strong> and we'll sort it out.
</div>`,
    { bg: BRAND.soft },
  );

/* =========================================================
   PAGE LAYOUT
========================================================= */

const layout = ({ preheader, badge, title, intro, flow, step, notices, cta, secondary, order }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light only" />
<title>${BRAND.name}</title>
<style>
  @media only screen and (max-width:620px) {
    .container { width:100% !important; }
    .px { padding-left:18px !important; padding-right:18px !important; }
    .stack { display:block !important; width:100% !important; padding:0 !important; }
    .stack-gap { padding-top:12px !important; }
    .title { font-size:26px !important; line-height:32px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.bg};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.bg};">
<tr><td align="center" style="padding:28px 12px;">

<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">

  <!-- Brand bar -->
  <tr>
    <td class="px" style="background:${BRAND.black};border-radius:18px 18px 0 0;padding:22px 32px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td>
            <a href="${BRAND.url}" style="text-decoration:none;font-family:${FONT};font-size:22px;line-height:26px;font-weight:900;letter-spacing:6px;color:${BRAND.white};">${BRAND.name}</a>
          </td>
          <td align="right">
            <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${BRAND.accent};font-family:${FONT};font-size:10px;line-height:12px;font-weight:700;letter-spacing:1.4px;color:${BRAND.black};text-transform:uppercase;">${escapeHtml(badge)}</span>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr><td style="height:4px;background:${BRAND.accent};font-size:1px;line-height:4px;">&nbsp;</td></tr>

  <!-- Hero -->
  <tr>
    <td class="px" style="background:${BRAND.white};padding:36px 32px 8px;">
      <div class="title" style="font-family:${FONT};font-size:30px;line-height:36px;font-weight:900;letter-spacing:-0.5px;color:${BRAND.text};">${title}</div>
      <div style="margin-top:12px;font-family:${FONT};font-size:15px;line-height:24px;color:${BRAND.muted};">${intro}</div>
      ${order?.orderNumber ? `<div style="margin-top:14px;font-family:${FONT};font-size:12px;line-height:18px;color:${BRAND.muted};">Order <strong style="color:${BRAND.text};">${escapeHtml(order.orderNumber)}</strong>${order.createdAt ? ` &nbsp;·&nbsp; ${formatDate(order.createdAt)}` : ""}</div>` : ""}
    </td>
  </tr>

  ${flow ? `<tr><td class="px" style="background:${BRAND.white};padding:22px 32px 4px;">${progress(flow, step)}</td></tr>` : ""}

  <tr>
    <td class="px" align="center" style="background:${BRAND.white};padding:26px 32px 6px;">
      ${button(cta.label, cta.url)}
      ${secondary ? `<div style="margin-top:14px;font-family:${FONT};font-size:12px;line-height:18px;"><a href="${escapeHtml(secondary.url)}" style="color:${BRAND.muted};text-decoration:underline;">${escapeHtml(secondary.label)}</a></div>` : ""}
    </td>
  </tr>

  <!-- Cards -->
  <tr>
    <td class="px" style="background:${BRAND.white};padding:24px 32px 32px;border-radius:0 0 18px 18px;">
      ${notices.map((n) => n + spacer(12)).join("")}
      ${itemsCard(order)}
      ${spacer(12)}
      ${priceCard(order)}
      ${spacer(12)}
      ${detailsCard(order, flow === "order" && step < 4)}
      ${spacer(12)}
      ${helpCard(order)}
    </td>
  </tr>

  <!-- Footer -->
  <tr>
    <td class="px" align="center" style="padding:26px 32px 8px;">
      <div style="font-family:${FONT};font-size:14px;line-height:18px;font-weight:900;letter-spacing:5px;color:${BRAND.text};">${BRAND.name}</div>
      <div style="margin-top:12px;font-family:${FONT};font-size:12px;line-height:18px;">
        <a href="${BRAND.url}" style="color:${BRAND.muted};text-decoration:none;">Shop</a>
        &nbsp;&nbsp;·&nbsp;&nbsp;
        <a href="${escapeHtml(trackUrl(order))}" style="color:${BRAND.muted};text-decoration:none;">Track order</a>
        &nbsp;&nbsp;·&nbsp;&nbsp;
        <a href="mailto:${BRAND.support}" style="color:${BRAND.muted};text-decoration:none;">Help</a>
      </div>
      <div style="margin-top:14px;font-family:${FONT};font-size:11px;line-height:17px;color:#9A9A94;">
        You're getting this email because you placed an order at garrib.com.<br/>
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
