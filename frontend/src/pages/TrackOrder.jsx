// src/pages/TrackOrder.jsx

import React, {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import { motion } from "framer-motion";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  Mail,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";

import api from "@/utils/config";
import { errorMessage } from "@/utils/session";

// A guest order opens by itself only on the browser that placed it. Anywhere else the lookup says "not found",
// so tell people the way in: the link in their confirmation email (or signing in).
const notFoundHelp = (err, fallback) =>
  err?.response?.status === 404
    ? "We couldn't find this order here. If you ordered as a guest on another device, open the tracking link in your confirmation email, or sign in to your account."
    : errorMessage(err, fallback);
import { useAuth } from "../state/AuthContext.jsx";
import { Magnetic, SplitHeading } from "@/components/home/Reveal";
import { Arrow, Rise } from "@/components/home/editorial/shared";
import Stepper from "@/components/orders/Stepper";


/* =========================================================
   HELPERS
========================================================= */

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

const date = (value) => {
  if (!value) return "—";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }

  return parsed.toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
};

const dateTime = (value) => {
  if (!value) return "";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  return parsed.toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
};

const normalizeStatus = (value = "") =>
  String(value)
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .trim();

// Return / exchange / repair statuses only happen after delivery.
const isAfterSalesStatus = (value) =>
  /^(return|exchange|repair)|^(returned|refunded|exchanged|repaired)$/.test(
    normalizeStatus(value)
  );

const getStatusStep = (value) => {
  const status = normalizeStatus(value);

  if (
    status.includes("cancel") ||
    status.includes("failed")
  ) {
    return -1;
  }

  // Checked before "deliver": "out for delivery" also contains "deliver".
  if (
    status.includes("out for")
  ) {
    return 3;
  }

  if (
    status === "delivered" ||
    isAfterSalesStatus(status)
  ) {
    return 4;
  }

  if (
    status.includes("ship") ||
    status.includes("dispatch") ||
    status.includes("transit")
  ) {
    return 2;
  }

  if (
    status.includes("process") ||
    status.includes("confirm") ||
    status.includes("pack")
  ) {
    return 1;
  }

  return 0;
};

const progressTitle = (value) => {
  const status = normalizeStatus(value);

  if (isAfterSalesStatus(status)) {
    return prettyStatus(status);
  }

  if (status === "delivered") {
    return "Your order has been delivered";
  }

  if (status === "pending" || !status) {
    return "We've received your order";
  }

  // confirmed / processing / packed: not shipped yet, so don't say it is on its way
  if (["confirmed", "processing", "packed"].includes(status)) {
    return "We're preparing your order";
  }

  return "Your order is on its way";
};

const prettyStatus = (value) => {
  if (!value) return "Processing";

  return String(value)
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );
};


/* =========================================================
   STATUS STEPS
========================================================= */

const STATUS_STEPS = [
  {
    key: "placed",
    title: "Order placed",
    text: "We've received your order.",
    icon: Package,
  },
  {
    key: "processing",
    title: "Processing",
    text: "Your order is being prepared.",
    icon: Box,
  },
  {
    key: "shipped",
    title: "Shipped",
    text: "Your package is on the way.",
    icon: Truck,
  },
  {
    key: "out",
    title: "Out for delivery",
    text: "Your package is arriving today.",
    icon: MapPin,
  },
  {
    key: "delivered",
    title: "Delivered",
    text: "Your order has arrived.",
    icon: CheckCircle2,
  },
];


/* =========================================================
   LOOK
========================================================= */

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

const reveal = {
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "0px 0px -6% 0px" },
  transition: { duration: 0.8, ease: EASE },
};

// semantic error tone (muted red on cream)
const ERROR_BOX =
  "border border-[color-mix(in_srgb,#C42A1F_40%,transparent)] bg-[color-mix(in_srgb,#C42A1F_8%,transparent)]";

// small mono label used above values
const LABEL = "ed-mono text-[11px] font-bold uppercase tracking-[0.04em] ed-muted";

/* =========================================================
   PROGRESS TRACK (orange line fills up to the current step)
   lg and up: steps in a row. Smaller: steps stacked.
========================================================= */

function Dot({ done, active, Icon, index }) {
  return (
    <motion.span
      initial={{ scale: 0.5, opacity: 0 }}
      whileInView={{ scale: 1, opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, ease: EASE, delay: 0.15 + index * 0.12 }}
      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center border-4 border-[var(--ed-cream)] ${
        done
          ? "bg-[var(--ed-orange)] text-white"
          : "bg-[var(--ed-tan)] text-[color-mix(in_srgb,var(--ed-brown)_55%,transparent)]"
      }`}
    >
      {active && (
        <span className="absolute inset-[-7px] animate-ping border border-[var(--ed-orange)] motion-reduce:animate-none" />
      )}
      {Icon ? <Icon className="h-4 w-4" /> : done ? <Check className="h-4 w-4" /> : null}
    </motion.span>
  );
}


/* =========================================================
   INPUT (the storefront resets input borders globally, so the box is drawn by the wrapper)
========================================================= */

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}) {
  return (
    <label className="block">
      <span className={`${LABEL} mb-2 block`}>{label}</span>

      <span className="ed-field flex h-14 items-center px-4">
        <input
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={type === "email" ? "email" : "off"}
          className="h-full w-full min-w-0 bg-transparent outline-none"
        />
      </span>
    </label>
  );
}


/* =========================================================
   SEARCH CARD
========================================================= */

function SearchCard({
  signedIn,
  email,
  setEmail,
  orderNumber,
  setOrderNumber,
  remember,
  setRemember,
  loading,
  error,
  notFound,
  linkSent,
  onEmailLink,
  onSubmit,
}) {
  return (
    <motion.div {...rise(3)} className="ed-panel-line p-6 sm:p-8">
      <div className="flex items-start justify-between gap-5">
        <div>
          <p className="ed-eyebrow ed-muted">[ Find an order ]</p>
          <h2 className="ed-display mt-3 text-[clamp(30px,3.6vw,48px)]">Order lookup</h2>
        </div>

        <span className="ed-cut-tr flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white">
          <Search className="h-5 w-5" />
        </span>
      </div>

      <form onSubmit={onSubmit} className="mt-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label={signedIn ? "Email address (optional)" : "Email address"}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />

          <Field
            label="Order number"
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value.toUpperCase())}
            placeholder="GAR-2026-0001"
          />
        </div>

        {error && (
          <div role="alert" className={`mt-5 flex items-start gap-3 px-4 py-3.5 ${ERROR_BOX}`}>
            <X className="mt-0.5 h-4 w-4 shrink-0 text-[#C42A1F]" />
            <p className="ed-mono text-[12px] leading-[1.7] text-[#C42A1F]">{error}</p>
          </div>
        )}

        {notFound && email.trim() && orderNumber.trim() && (
          linkSent ? (
            <p role="status" className="ed-mono mt-4 text-[12px] leading-[1.7] text-[var(--ed-brown)]">
              We've emailed a tracking link to {email.trim()}. Open it on this device.
            </p>
          ) : (
            <button
              type="button"
              onClick={onEmailLink}
              disabled={loading}
              className="ed-btn-line mt-4 w-full sm:w-auto"
            >
              Email me a tracking link
            </button>
          )
        )}

        <div className="ed-hair mt-8 flex flex-col gap-5 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex cursor-pointer items-center gap-3">
            <span
              className={`flex h-5 w-5 items-center justify-center border transition ${
                remember
                  ? "border-[var(--ed-orange)] bg-[var(--ed-orange)]"
                  : "border-[color-mix(in_srgb,var(--ed-brown)_50%,transparent)]"
              }`}
            >
              {remember && <Check className="h-3.5 w-3.5 text-white" />}
            </span>

            <input
              type="checkbox"
              checked={remember}
              onChange={() => setRemember((current) => !current)}
              className="sr-only"
            />

            <span className="ed-mono ed-muted text-[12px]">Remember my order details</span>
          </label>

          <Magnetic>
            <button type="submit" disabled={loading} className="ed-btn group h-14 px-9">
              {loading ? "Searching..." : "Track order"}
              {!loading && (
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              )}
            </button>
          </Magnetic>
        </div>
      </form>
    </motion.div>
  );
}


/* =========================================================
   HELP CARD
========================================================= */

function HelpCard() {
  return (
    <motion.div
      {...rise(4)}
      className="ed-cut-p-tr relative overflow-hidden bg-[var(--ed-brown)] p-7 text-[var(--ed-cream)] sm:p-8"
    >
      <div className="relative">
        <span className="mb-8 flex h-12 w-12 items-center justify-center border border-[color-mix(in_srgb,var(--ed-cream)_30%,transparent)]">
          <ShieldCheck className="h-5 w-5 stroke-[1.4]" />
        </span>

        <p className="ed-eyebrow text-[var(--ed-orange)]">[ Need help? ]</p>

        <h3 className="ed-display mt-3 text-[clamp(30px,3.2vw,44px)]">We've got you.</h3>

        <p className="ed-mono mt-4 max-w-xs text-[12px] leading-[1.7] text-[color-mix(in_srgb,var(--ed-cream)_70%,transparent)]">
          Your order number can be found in your confirmation email.
        </p>

        <div className="mt-8 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-5">
          {[
            "Use the email from checkout",
            "Order number is case insensitive",
            "Tracking updates appear automatically",
          ].map((item) => (
            <div key={item} className="flex items-center gap-3 py-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--ed-orange)]" />
              <span className="ed-mono text-[12px] leading-[1.7] text-[color-mix(in_srgb,var(--ed-cream)_85%,transparent)]">
                {item}
              </span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}


/* =========================================================
   ORDER HEADER
========================================================= */

function OrderHeader({
  order,
  copied,
  onCopy,
}) {
  return (
    <header className="ed-hair flex flex-col justify-between gap-8 border-b pb-8 lg:flex-row lg:items-end">
      <div className="min-w-0">
        <p className="ed-eyebrow ed-muted mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
          [ Order confirmed
          <span className="h-1 w-1 rounded-full bg-[var(--ed-orange)]" />
          {date(order.createdAt)} ]
        </p>

        <SplitHeading
          as="h2"
          lines={[String(order.orderNumber || order._id || "")]}
          className="ed-display break-all text-[clamp(34px,6.5vw,104px)] leading-[0.92] text-[var(--ed-brown)]"
        />

        <motion.div {...rise(3)} className="mt-5">
          <button type="button" onClick={onCopy} className="ed-btn-line h-10 px-5 text-[11px]">
            <Copy className="h-3.5 w-3.5" />
            {copied ? "Copied" : "Copy order number"}
          </button>
        </motion.div>
      </div>

      <motion.div {...rise(4)} className="flex items-center gap-8">
        <div>
          <p className={LABEL}>Status</p>
          <p className="ed-display mt-2 text-[clamp(20px,2vw,28px)] text-[var(--ed-orange)]">
            {prettyStatus(order.orderStatus)}
          </p>
        </div>

        <div className="ed-hair h-10 w-px border-l" />

        <div>
          <p className={LABEL}>Total</p>
          <p className="ed-display mt-2 text-[clamp(20px,2vw,28px)]">{money(order.total ?? order.grandTotal)}</p>
        </div>
      </motion.div>
    </header>
  );
}


/* =========================================================
   PROGRESS
========================================================= */

function Progress({
  order,
}) {
  const current = getStatusStep(order.orderStatus);

  const cancelled = current === -1;

  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  const steps = STATUS_STEPS.map((step, index) => {
    const historyItem = history.find(
      (item) => getStatusStep(item.status) === index && !isAfterSalesStatus(item.status)
    );

    return {
      key: step.key,
      title: step.title,
      icon: step.icon,
      text: historyItem?.note || step.text,
      meta: historyItem
        ? dateTime(historyItem.updatedAt || historyItem.createdAt)
        : index === current
          ? "Current"
          : "",
    };
  });

  return (
    <motion.section {...reveal} className="ed-panel mt-8 p-6 sm:p-8 lg:p-10">
      <div className="mb-9 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="ed-eyebrow ed-muted">[ Delivery status ]</p>

          <h3 className="ed-display mt-3 text-[clamp(26px,3.2vw,44px)]">
            {cancelled ? "Order cancelled" : progressTitle(order.orderStatus)}
          </h3>
        </div>

        {!cancelled && current < 4 && (
          <div className="sm:text-right">
            <p className={LABEL}>Estimated delivery</p>

            <p className="ed-display mt-2 text-[clamp(18px,1.8vw,24px)]">
              {order.estimatedDelivery ? date(order.estimatedDelivery) : "We'll update you"}
            </p>
          </div>
        )}
      </div>

      {cancelled ? (
        <div className={`flex items-start gap-4 p-5 ${ERROR_BOX}`}>
          <X className="h-5 w-5 shrink-0 text-[#C42A1F]" />

          <div>
            <p className="ed-mono text-[12px] font-bold text-[#C42A1F]">This order has been cancelled.</p>
            <p className="ed-mono mt-1 text-[12px] leading-[1.7] text-[#C42A1F]/80">
              Contact support if you need further assistance.
            </p>
          </div>
        </div>
      ) : (
        <Stepper steps={steps} current={current} />
      )}
    </motion.section>
  );
}


/* =========================================================
   SHIPPING
========================================================= */

function ShippingCard({
  order,
}) {
  const address = order.shippingAddress || order.address || {};

  return (
    <motion.div {...reveal} className="ed-panel-line overflow-hidden">
      <div className="ed-hair flex items-center gap-3 border-b px-6 py-5 sm:px-8">
        <span className="flex h-10 w-10 items-center justify-center bg-[var(--ed-sand)]">
          <MapPin className="h-4 w-4" />
        </span>
        <h3 className="ed-display text-[clamp(22px,2vw,28px)]">Delivery details</h3>
      </div>

      <div className="grid sm:grid-cols-2">
        <div className="ed-hair p-6 sm:border-r sm:p-8">
          <p className={LABEL}>Shipping address</p>

          <div className="ed-mono mt-4 space-y-1 text-[12px] leading-[1.7] ed-muted">
            <p className="font-bold text-[var(--ed-brown)]">
              {address.name || `${address.firstName || ""} ${address.lastName || ""}`.trim() || "—"}
            </p>

            <p>{address.address || address.line1 || "—"}</p>

            {address.apartment && <p>{address.apartment}</p>}

            <p>
              {[address.city, address.state, address.zip || address.postalCode].filter(Boolean).join(", ") || "—"}
            </p>

            {address.phone && <p className="pt-2 font-bold text-[var(--ed-brown)]">{address.phone}</p>}
          </div>
        </div>

        <div className="ed-hair border-t p-6 sm:border-t-0 sm:p-8">
          <p className={LABEL}>Shipping method</p>

          <div className="mt-4 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--ed-orange)]">
              <Truck className="h-4 w-4 text-white" />
            </span>

            <div>
              <p className="ed-mono text-[12px] font-bold">{order.shippingMethod || "Standard delivery"}</p>

              <p className="ed-mono ed-muted mt-1 text-[12px] leading-[1.7]">
                {order.trackingId
                  ? `Tracking ID: ${order.trackingId}`
                  : "Tracking information will appear once your order ships."}
              </p>
            </div>
          </div>

          {order.trackingId && (
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(order.trackingId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-btn-line mt-5 h-12 w-full"
            >
              Track package
              <ArrowUpRight className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
}


/* =========================================================
   ITEM
========================================================= */

function OrderItem({
  item,
}) {
  const productId = item.productId || item.publicId;

  const image =
    item.mainImage ||
    item.image ||
    item.images?.[0] ||
    item.bundleProducts?.[0]?.mainImage ||
    "/placeholder.svg";

  return (
    <div className="ed-hair group flex gap-4 border-b py-5 last:border-0 sm:gap-5">
      <Link
        to={productId ? `/product/${productId}` : "#"}
        className="ed-cut-tr h-32 w-24 shrink-0 overflow-hidden bg-[var(--ed-tan)] sm:h-36 sm:w-28"
      >
        <img
          src={image}
          alt={item.title || "Product"}
          className="ed-tint h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <Link
              to={productId ? `/product/${productId}` : "#"}
              className="ed-display text-[clamp(18px,1.6vw,22px)] leading-[1.05] hover:text-[var(--ed-orange)]"
            >
              {item.title || "Product"}
            </Link>

            <div className="mt-3 flex flex-wrap gap-2">
              {item.variant && (
                <span className="ed-mono bg-[var(--ed-sand)] px-3 py-1 text-[11px] font-bold uppercase">
                  {item.variant}
                </span>
              )}
              <span className="ed-mono bg-[var(--ed-sand)] px-3 py-1 text-[11px] font-bold uppercase">
                Qty {item.quantity || 1}
              </span>
            </div>
          </div>

          <p className="ed-display shrink-0 text-[clamp(20px,1.8vw,26px)]">
            {money(item.total ?? Number(item.price || 0) * Number(item.quantity || 1))}
          </p>
        </div>

        {Array.isArray(item.bundleProducts) && item.bundleProducts.length > 0 && (
          <div className="mt-4 bg-[var(--ed-sand)] p-3.5">
            <p className={`${LABEL} mb-3`}>Bundle contents</p>

            <div className="space-y-2.5">
              {item.bundleProducts.map((product, index) => (
                <div
                  key={product._id || product.productId || index}
                  className="ed-mono flex items-center gap-3 text-[11px] leading-[1.6]"
                >
                  {product.mainImage && (
                    <span className="h-10 w-8 shrink-0 bg-[var(--ed-tan)]">
                      <img src={product.mainImage} alt="" className="ed-tint h-full w-full object-cover" />
                    </span>
                  )}

                  <span className="min-w-0 flex-1">
                    {product.title}
                    {" × "}
                    {product.quantity || 1}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


/* =========================================================
   ORDER ITEMS
========================================================= */

function ItemsCard({
  order,
}) {
  const items = Array.isArray(order.items) ? order.items : [];

  return (
    <motion.div {...reveal} className="ed-panel-line overflow-hidden">
      <div className="ed-hair flex items-end justify-between border-b px-6 py-6 sm:px-8">
        <div>
          <p className="ed-eyebrow ed-muted">[ Your purchase ]</p>
          <h3 className="ed-display mt-2 text-[clamp(26px,2.6vw,36px)]">Items</h3>
        </div>

        <span className="ed-display flex h-9 min-w-9 items-center justify-center rounded-full bg-[var(--ed-orange)] px-3 text-[16px] text-white">
          {items.length}
        </span>
      </div>

      <div className="px-6 sm:px-8">
        {items.length ? (
          items.map((item, index) => <OrderItem key={item._id || item.productId || index} item={item} />)
        ) : (
          <div className="ed-mono ed-muted py-10 text-center text-[12px]">No item details available.</div>
        )}
      </div>

      <div className="ed-hair border-t bg-[var(--ed-sand)] px-6 py-6 sm:px-8">
        <div className="ed-mono space-y-3 text-[12px]">
          <div className="flex justify-between">
            <span className="ed-muted">Subtotal</span>
            <span className="font-bold">{money(order.subtotal)}</span>
          </div>

          <div className="flex justify-between">
            <span className="ed-muted">Shipping</span>
            <span className="font-bold">{money(order.shippingFee || order.shipping || 0)}</span>
          </div>

          {Number(order.discountAmount ?? order.discount) > 0 && (
            <div className="flex justify-between">
              <span className="ed-muted">Discount</span>
              <span className="font-bold text-[var(--ed-orange)]">-{money(order.discountAmount ?? order.discount)}</span>
            </div>
          )}

          <div className="ed-hair flex items-end justify-between border-t pt-4">
            <span className="font-bold uppercase">Total</span>
            <span className="ed-display text-[clamp(28px,2.8vw,38px)]">{money(order.total ?? order.grandTotal)}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}


/* =========================================================
   SIDE CARD (stays in view while you read the items)
========================================================= */

const ASIDE_BTN =
  "ed-mono flex h-14 w-full items-center justify-between border border-[color-mix(in_srgb,var(--ed-cream)_35%,transparent)] px-6 text-[12px] font-bold uppercase tracking-[0.02em] transition hover:border-[var(--ed-cream)] hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)]";

function TrackAside({
  order,
  status,
  onEmail,
  emailSent,
  loading,
}) {
  return (
    <motion.div
      {...rise(3)}
      className="ed-cut-p-tr overflow-hidden bg-[var(--ed-brown)] p-7 text-[var(--ed-cream)] md:p-8 lg:sticky lg:top-[112px] lg:max-h-[calc(100svh-132px)] lg:overflow-y-auto lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="ed-eyebrow text-[var(--ed-orange)]">[ Current status ]</p>
          <p className="ed-display mt-3 text-[clamp(30px,3vw,42px)]">{status}</p>
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white">
          <Truck className="h-5 w-5" />
        </span>
      </div>

      {order.trackingId && (
        <div className="mt-6 bg-[color-mix(in_srgb,var(--ed-cream)_10%,transparent)] px-5 py-4">
          <p className="ed-eyebrow text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">Tracking number</p>
          <p className="ed-mono mt-1 break-all text-[13px] font-bold">{order.trackingId}</p>
        </div>
      )}

      <div className="mt-6 space-y-3">
        <button
          type="button"
          onClick={onEmail}
          disabled={loading}
          className="ed-mono flex h-14 w-full items-center justify-between bg-[var(--ed-orange)] px-6 text-[12px] font-bold uppercase tracking-[0.02em] text-white transition hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)] disabled:opacity-50"
        >
          <span className="flex items-center gap-3">
            <Mail className="h-4 w-4" />
            {emailSent ? "Tracking email sent" : "Email me tracking"}
          </span>
          <ChevronRight className="h-4 w-4" />
        </button>

        <button type="button" onClick={() => window.print()} className={ASIDE_BTN}>
          <span className="flex items-center gap-3">
            <Package className="h-4 w-4" />
            Print order
          </span>
          <ChevronRight className="h-4 w-4" />
        </button>

        <Link to="/" className={ASIDE_BTN}>
          <span className="flex items-center gap-3">
            <ArrowLeft className="h-4 w-4" />
            Continue shopping
          </span>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {emailSent && (
        <p className="ed-mono mt-5 text-[11px] leading-[1.7] text-[color-mix(in_srgb,var(--ed-cream)_70%,transparent)]">
          Tracking information has been sent to <span className="font-bold text-[var(--ed-cream)]">{order.email}</span>.
        </p>
      )}

      <div className="mt-7 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6">
        <p className="ed-eyebrow text-[var(--ed-orange)]">[ ENDPOINT care ]</p>
        <p className="ed-mono mt-3 text-[12px] leading-[1.7] text-[color-mix(in_srgb,var(--ed-cream)_75%,transparent)]">
          If your order hasn't moved as expected, our support team can help with delivery updates.
        </p>
        <Link
          to="/contact"
          className="ed-mono group mt-4 inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.02em]"
        >
          <span className="border-b-2 border-[var(--ed-orange)] pb-0.5">Contact support</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </motion.div>
  );
}



export default function TrackOrder() {
  const [searchParams] = useSearchParams();

  // Signed-in users can track their own orders by order number alone
  // (GET /orders/track uses the Bearer token); guests also need the email.
  const { user, loading: authLoading } = useAuth();
  const signedIn = Boolean(user);

  const [email, setEmail] =
    useState("");

  const [orderNumber, setOrderNumber] =
    useState("");

  const [remember, setRemember] =
    useState(true);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [order, setOrder] =
    useState(null);

  const [copied, setCopied] =
    useState(false);

  const [emailSent, setEmailSent] =
    useState(false);

  // "Not found" on a lookup: offer to email the real owner a link that opens on any device.
  const [notFound, setNotFound] = useState(false);
  const [linkSent, setLinkSent] = useState(false);

  /* =======================================================
     RESTORE
  ======================================================= */

  useEffect(() => {
    try {
      const saved =
        localStorage.getItem(
          "track_order_last"
        );

      if (!saved) return;

      const parsed =
        JSON.parse(saved);

      if (parsed?.email) {
        setEmail(
          parsed.email
        );
      }

      if (parsed?.orderNumber) {
        setOrderNumber(
          parsed.orderNumber
        );
      }
    } catch {
      localStorage.removeItem(
        "track_order_last"
      );
    }
  }, []);


useEffect(() => {
  const urlOrderNumber = searchParams
    .get("orderNumber")
    ?.trim()
    .toUpperCase();

  const urlEmail = searchParams
    .get("email")
    ?.trim();

  if (!urlOrderNumber) return;

  setOrderNumber(urlOrderNumber);

  if (urlEmail) setEmail(urlEmail);

  // Guests need order number AND email; signed-in users only the number.
  if (authLoading) return;
  if (!urlEmail && !signedIn) return;

  const fetchOrderFromUrl = async () => {
    setLoading(true);
    setError("");
    setNotFound(false);
    setLinkSent(false);

    try {
      const params = new URLSearchParams();
      params.set("orderNumber", urlOrderNumber);
      if (urlEmail) params.set("email", urlEmail);
      // the link in our emails carries a signed token so it opens on any device
      const urlToken = searchParams.get("token");
      if (urlToken) params.set("token", urlToken);

      const response = await api.get(
        `/orders/track?${params.toString()}`
      );

      const found =
        response.data?.order ||
        response.data?.data ||
        (
          response.data &&
          !Array.isArray(response.data)
            ? response.data
            : null
        );

      if (!found) {
        setError(
          response.data?.message ||
            "We couldn't find this order."
        );
        return;
      }

      setOrder(found);

      if (remember) {
        localStorage.setItem(
          "track_order_last",
          JSON.stringify({
            email: found.email || urlEmail || "",
            orderNumber: urlOrderNumber,
          })
        );
      }
    } catch (err) {
      setNotFound(err?.response?.status === 404);
      setError(notFoundHelp(err, "We couldn't find this order."));
    } finally {
      setLoading(false);
    }
  };

  fetchOrderFromUrl();
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [searchParams, authLoading, signedIn]);


  /* =======================================================
     SEARCH
  ======================================================= */

  const trackOrder = async (
    event
  ) => {
    event?.preventDefault();

    setError("");
    setNotFound(false);
    setLinkSent(false);
    setOrder(null);
    setEmailSent(false);

    const cleanEmail =
      email.trim();

    const cleanOrder =
      orderNumber
        .trim()
        .toUpperCase();

    if (!cleanOrder) {
      setError(
        signedIn
          ? "Enter your order number."
          : "Enter both your email and order number."
      );
      return;
    }

    if (!cleanEmail && !signedIn) {
      setError(
        "Enter both your email and order number."
      );
      return;
    }

    if (
      cleanEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        cleanEmail
      )
    ) {
      setError(
        "Enter a valid email address."
      );
      return;
    }

    setLoading(true);

    try {
      const params =
        new URLSearchParams();

      if (cleanEmail) {
        params.set(
          "email",
          cleanEmail
        );
      }

      if (cleanOrder) {
        params.set(
          "orderNumber",
          cleanOrder
        );
      }

      const response =
        await api.get(
          `/orders/track?${params.toString()}`
        );

      const found =
        response.data?.order ||
        response.data?.data ||
        (
          response.data &&
          !Array.isArray(
            response.data
          )
            ? response.data
            : null
        );

      if (!found) {
        setError(
          response.data?.message ||
            "We couldn't find an order with those details."
        );
        return;
      }

      setOrder(found);

      if (remember) {
        localStorage.setItem(
          "track_order_last",
          JSON.stringify({
            email: cleanEmail,
            orderNumber: cleanOrder,
          })
        );
      }
    } catch (err) {
      setNotFound(err?.response?.status === 404);
      setError(notFoundHelp(err, "We couldn't find an order with those details."));
    } finally {
      setLoading(false);
    }
  };

  /* =======================================================
     COPY
  ======================================================= */

  const copyOrder = async () => {
    const value =
      order?.orderNumber ||
      order?._id;

    if (!value) return;

    try {
      await navigator.clipboard.writeText(
        value
      );

      setCopied(true);

      setTimeout(
        () => setCopied(false),
        1600
      );
    } catch {}
  };

  /* =======================================================
     EMAIL
  ======================================================= */

  const emailLinkForLookup = async () => {
    setLoading(true);

    try {
      await api.post("/orders/track-email", {
        email: email.trim(),
        orderNumber: orderNumber.trim(),
      });

      setLinkSent(true);
    } catch (err) {
      setNotFound(false);
      setError(
        err?.response?.status === 404
          ? "No order matches that email and order number. Check both and try again."
          : errorMessage(err, "Unable to send the tracking email.")
      );
    } finally {
      setLoading(false);
    }
  };

  const sendTrackingEmail =
    async () => {
      if (!order) return;

      setLoading(true);
      setError("");

      try {
        await api.post(
          "/orders/track-email",
          {
            email: order.email,
            orderNumber:
              order.orderNumber,
            orderId: order._id,
          }
        );

        setEmailSent(true);
      } catch (err) {
        setError(
          errorMessage(
            err,
            "Unable to send the tracking email."
          )
        );
      } finally {
        setLoading(false);
      }
    };

  /* =======================================================
     RESULT
  ======================================================= */

  const status = useMemo(
    () =>
      prettyStatus(
        order?.orderStatus
      ),
    [order]
  );

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <main className="min-h-screen bg-[var(--ed-cream)] text-[var(--ed-brown)]">

      {/* ===================================================
         HERO / BACK
      =================================================== */}

      {!order ? (
        <section className="mx-auto max-w-[1500px] px-5 pt-8 md:px-10 md:pt-12">
          <div className="ed-hair flex flex-col justify-between gap-8 border-b pb-10 md:flex-row md:items-end">
            <div className="min-w-0 md:flex-1">
              <Link
                to="/"
                className="ed-mono ed-muted mb-6 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.04em] transition hover:text-[var(--ed-orange)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to shop
              </Link>

              <Rise>
                <p className="ed-eyebrow ed-muted mb-4">[ Order services ]</p>
              </Rise>

              <SplitHeading
                as="h1"
                lines={["Track", "your order."]}
                className="ed-display text-[clamp(48px,8vw,128px)] leading-[0.9] text-[var(--ed-brown)]"
              />
            </div>

            <motion.p
              {...rise(4)}
              className="ed-mono ed-muted max-w-sm text-[13px] leading-[1.7] md:pb-2"
            >
              Follow your order from our warehouse to your doorstep. Enter your details below to see the latest update.
            </motion.p>
          </div>
        </section>
      ) : (
        <section className="mx-auto max-w-[1500px] px-5 pt-8 md:px-10 md:pt-12">
          <button
            type="button"
            onClick={() => {
              setOrder(null);
              setError("");
            }}
            className="ed-mono ed-muted inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.04em] transition hover:text-[var(--ed-orange)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Track another order
          </button>
        </section>
      )}

      {/* ===================================================
         LOOKUP
      =================================================== */}

      {!order && (
        <section className="mx-auto max-w-[1500px] px-5 pb-24 pt-10 md:px-10 lg:pt-14">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
            <SearchCard
              signedIn={signedIn}
              email={email}
              setEmail={setEmail}
              orderNumber={orderNumber}
              setOrderNumber={setOrderNumber}
              remember={remember}
              setRemember={setRemember}
              loading={loading}
              error={error}
              notFound={notFound}
              linkSent={linkSent}
              onEmailLink={emailLinkForLookup}
              onSubmit={trackOrder}
            />

            <HelpCard />
          </div>

          <Rise className="ed-hair mt-10 flex items-start gap-4 border-t pt-7">
            <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ed-orange)]" />

            <div>
              <p className="ed-mono text-[12px] font-bold uppercase">Can't find your order number?</p>

              <p className="ed-mono ed-muted mt-2 max-w-xl text-[12px] leading-[1.7]">
                Check your confirmation email. Your order number is normally included near the top of the message.
              </p>
            </div>
          </Rise>
        </section>
      )}

      {/* ===================================================
         RESULT
      =================================================== */}

      {order && (
        <section className="mx-auto max-w-[1500px] px-5 pb-24 pt-8 md:px-10">
          <OrderHeader order={order} copied={copied} onCopy={copyOrder} />

          <Progress order={order} />

          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12">
            <div className="min-w-0 space-y-8">
              <ItemsCard order={order} />

              <ShippingCard order={order} />
            </div>

            <aside className="lg:self-stretch">
              <TrackAside
                order={order}
                status={status}
                onEmail={sendTrackingEmail}
                emailSent={emailSent}
                loading={loading}
              />
            </aside>
          </div>

          <div className="ed-hair mt-12 flex flex-col justify-between gap-3 border-t pt-6 sm:flex-row sm:items-center">
            <p className="ed-eyebrow ed-muted">[ Thank you for shopping with ENDPOINT ]</p>

            <Link
              to="/"
              className="ed-mono group inline-flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.02em]"
            >
              Continue shopping
              <Arrow className="h-9 w-9" />
            </Link>
          </div>
        </section>
      )}

    </main>
  );
}
