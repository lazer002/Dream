import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import BrandLoader from "@/components/BrandLoader";
import {
  CheckCircle2,
  Truck,
  CreditCard,
  MapPin,
  Package,
  ArrowRight,
  ShoppingBag,
  Copy,
  ExternalLink,
  ShieldCheck,
  Clock3,
} from "lucide-react";
import api from "@/utils/config";
import { useGetProductsQuery } from "@/store/api";
import Suggestions from "@/components/Suggestions";
import { SplitHeading } from "@/components/home/Reveal";
import { prefersReducedMotion } from "@/components/home/gsap";

export default function ThankYouPage() {
  const { state } = useLocation();
  const { publicOrderId } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(state?.order || null);
  const [loading, setLoading] = useState(!state?.order);
  const [copied, setCopied] = useState(false);

  // Online payments are confirmed by the payment webhook a few seconds after
  // the customer lands here, so keep checking (every 3s, up to 1 minute).
  const [checks, setChecks] = useState(0);

  // Ideas shown at the bottom of the page.
  const { data: suggestionData } = useGetProductsQuery({ limit: 12 });

  const awaitingPayment =
    order?.paymentMethod === "razorpay" &&
    order?.paymentStatus !== "paid" &&
    order?.orderStatus !== "cancelled";

  useEffect(() => {
    if (!publicOrderId) return;
    if (order && !awaitingPayment) return;
    if (checks > 20) return;

    const timer = setTimeout(
      async () => {
        try {
          const res = await api.get(`/orders/${publicOrderId}`);
          setOrder(res.data.order);
        } catch {
          // shown as "Order not found" below
        } finally {
          setLoading(false);
          setChecks((n) => n + 1);
        }
      },
      order ? 3000 : 0
    );

    return () => clearTimeout(timer);
  }, [publicOrderId, order, awaitingPayment, checks]);

  if (loading) {
    return (
      <div className="min-h-screen">
        <BrandLoader fullScreen label="Loading your order" />
      </div>
    );
  }

  if (!order) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-[1500px] flex-col justify-center px-5 py-16 text-[var(--ed-brown)] md:px-10">
        <p className="ed-eyebrow ed-muted mb-5">[ Your order ]</p>
        <SplitHeading
          lines={["Order", "not found"]}
          className="ed-display text-[clamp(52px,11vw,170px)] text-[var(--ed-brown)]"
        />
        <motion.p {...rise(3)} className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
          We couldn't find the order you're looking for.
        </motion.p>
        <motion.div {...rise(4)} className="mt-9">
          <button
            onClick={() => navigate("/")}
            className="ed-btn h-14 gap-2 px-9"
          >
            Continue shopping
            <ArrowRight className="h-4 w-4" />
          </button>
        </motion.div>
      </section>
    );
  }

  const {
    items = [],
    shippingAddress = {},
    subtotal = 0,
    discountAmount = 0,
    couponDiscount = 0,
    discountCode = "",
    shippingFee = 0,
    total = 0,
    orderNumber,
    paymentStatus,
    paymentMethod,
  } = order;

  const isPaid = paymentStatus === "paid";

  // discountAmount = product savings + discount code; show them on separate lines.
  const codeDiscount = Math.max(0, Number(couponDiscount) || 0);
  const productDiscount = Math.max(0, (Number(discountAmount) || 0) - codeDiscount);
  const isOnline = paymentMethod === "razorpay";
  const isCancelled = order.orderStatus === "cancelled";
  const confirming = isOnline && !isPaid && !isCancelled;

  const paymentBadge = isPaid
    ? "Payment successful"
    : isCancelled
      ? "Order cancelled"
      : isOnline
        ? checks > 20
          ? "Payment being confirmed"
          : "Confirming payment…"
        : "Cash on Delivery";

  const statusHeadline = isCancelled
    ? "This order was cancelled"
    : isOnline && !isPaid
      ? "We're confirming your payment"
      : "Your order is confirmed";

  const heroLines = isCancelled
    ? ["Order", "cancelled."]
    : confirming
      ? ["Confirming", "payment…"]
      : ["Order", "confirmed."];

  const formatPrice = (value = 0) =>
    `₹${Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const copyOrderNumber = async () => {
    try {
      await navigator.clipboard.writeText(orderNumber || "");
      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      // clipboard not available
    }
  };

  const getDeliveryDate = () => {
    const date = new Date();
    date.setDate(date.getDate() + 7);

    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  };

  const ORDER_STEPS = [
    { key: "confirmed", label: "Confirmed", icon: CheckCircle2 },
    { key: "processing", label: "Processing", icon: Package },
    { key: "shipped", label: "Shipped", icon: Truck },
    { key: "delivered", label: "Delivered", icon: ShoppingBag },
  ];

  const statusIndex = {
    confirmed: 0,
    processing: 1,
    shipped: 2,
    delivered: 3,
  };

  const currentStatus = order.orderStatus?.toLowerCase() || "confirmed";
  const currentIndex = statusIndex[currentStatus] ?? 0;

  const suggestions = (suggestionData?.items || []).filter((p) => p.images?.[0]).slice(0, 8);

  return (
    <div className="text-[var(--ed-brown)]">
      {/* HERO */}
      <section className="ed-cut-br relative overflow-hidden bg-[var(--ed-brown)] text-[var(--ed-cream)]">
        <div className="mx-auto flex max-w-[1500px] flex-col-reverse items-start justify-between gap-10 px-5 py-14 md:px-10 md:py-20 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <p className="ed-eyebrow mb-6 flex items-center gap-3 text-[var(--ed-orange)]">
              <span className="h-px w-10 bg-[var(--ed-orange)]" />
              {isCancelled ? "Order cancelled" : confirming ? "Almost there" : "Order successfully placed"}
            </p>

            <SplitHeading
              as="h1"
              lines={heroLines}
              delay={0.2}
              className="ed-display text-[clamp(52px,11vw,176px)] text-[var(--ed-cream)]"
            />

            <motion.p {...rise(5)} className="ed-mono mt-7 max-w-xl text-[13px] leading-[1.7] text-[var(--ed-tan)]">
              {confirming
                ? "Your payment is being confirmed. This usually takes a few seconds — please don't pay again. You'll get an email as soon as it's confirmed."
                : isCancelled
                  ? "This order was cancelled. If you think this is a mistake, contact us with your order number."
                  : "Your order has been confirmed. We'll carefully prepare your items and get them on their way to you."}
            </motion.p>

            <motion.div {...rise(6)} className="mt-8 flex flex-wrap items-center gap-3">
              <div className="ed-mono flex items-center gap-3 border border-[color-mix(in_srgb,var(--ed-cream)_35%,transparent)] py-2 pl-5 pr-2">
                <span className="text-[11px] uppercase text-[var(--ed-tan)]">Order number</span>
                <span className="text-[13px] font-bold">#{orderNumber}</span>
                <button
                  type="button"
                  onClick={copyOrderNumber}
                  aria-label="Copy order number"
                  className="flex h-9 w-9 items-center justify-center bg-[color-mix(in_srgb,var(--ed-cream)_12%,transparent)] transition hover:bg-[var(--ed-orange)] hover:text-white"
                >
                  {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>

              <span
                className={`ed-mono px-4 py-3 text-[11px] font-bold uppercase ${
                  isPaid
                    ? "bg-[var(--ed-orange)] text-white"
                    : "bg-[color-mix(in_srgb,var(--ed-cream)_12%,transparent)] text-[var(--ed-cream)]"
                }`}
              >
                {paymentBadge}
              </span>
            </motion.div>
          </div>

          <StatusMark state={isCancelled ? "cancelled" : confirming ? "pending" : "done"} />
        </div>
      </section>

      <main className="mx-auto max-w-[1500px] px-5 pb-20 pt-10 md:px-10 md:pt-14">
        {/* PROGRESS */}
        <motion.section
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: EASE }}
          className="ed-panel-line mb-8 p-6 sm:p-8"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="ed-eyebrow ed-muted">[ Order status ]</p>
              <h2 className="ed-display mt-2 text-[28px] sm:text-[34px]">{statusHeadline}</h2>
            </div>

            <div className="ed-mono ed-muted flex items-center gap-2 text-[12px]">
              <Clock3 className="h-4 w-4 text-[var(--ed-orange)]" />
              Estimated delivery by <span className="font-bold text-[var(--ed-brown)]">{getDeliveryDate()}</span>
            </div>
          </div>

          <div className="mt-10 px-2 sm:px-[6%]">
            <div className="relative">
              <div className="absolute left-5 right-5 top-5 h-[2px] bg-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)]" />
              <motion.div
                className="absolute left-5 top-5 h-[2px] origin-left bg-[var(--ed-orange)]"
                style={{ right: "1.25rem" }}
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: currentIndex / (ORDER_STEPS.length - 1) }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, ease: EASE, delay: 0.3 }}
              />

              <div className="relative flex justify-between">
                {ORDER_STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const active = index <= currentIndex;
                  const current = index === currentIndex;

                  return (
                    <div key={step.key} className="flex flex-col items-center">
                      <motion.div
                        initial={{ scale: 0.6, opacity: 0 }}
                        whileInView={{ scale: 1, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6, ease: EASE, delay: 0.15 + index * 0.15 }}
                        className={`relative flex h-10 w-10 items-center justify-center border-4 border-[var(--ed-cream)] ${
                          active ? "bg-[var(--ed-orange)] text-white" : "bg-[var(--ed-sand)] ed-muted"
                        }`}
                      >
                        {current && !isCancelled && (
                          <span className="absolute inset-[-6px] animate-ping border border-[var(--ed-orange)]" />
                        )}
                        <Icon className="h-4 w-4" />
                      </motion.div>
                      <span
                        className={`ed-mono mt-3 text-[11px] font-bold uppercase ${
                          active ? "text-[var(--ed-brown)]" : "ed-muted"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.section>

        {/* INFO CARDS */}
        <section className="mb-10 grid gap-4 md:grid-cols-3">
          <InfoCard icon={Truck} title="Delivery" index={0}>
            <p className="ed-muted">
              Your order should arrive by <b className="text-[var(--ed-brown)]">{getDeliveryDate()}</b>
            </p>
          </InfoCard>

          <InfoCard icon={CreditCard} title="Payment" index={1}>
            <p className="ed-muted">{paymentMethod === "razorpay" ? "Online payment" : "Cash on delivery"}</p>
            <span
              className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase ${
                isPaid ? "bg-[var(--ed-orange)] text-white" : "ed-panel text-[var(--ed-brown)]"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isPaid ? "Paid" : "Pay on delivery"}
            </span>
          </InfoCard>

          <InfoCard icon={MapPin} title="Shipping address" index={2}>
            <div className="ed-muted">
              <p className="font-bold text-[var(--ed-brown)]">
                {shippingAddress.firstName} {shippingAddress.lastName}
              </p>
              <p>{shippingAddress.address}</p>
              {shippingAddress.apartment && <p>{shippingAddress.apartment}</p>}
              <p>
                {shippingAddress.city}, {shippingAddress.state}
              </p>
              {shippingAddress.zip && <p>{shippingAddress.zip}</p>}
            </div>
          </InfoCard>
        </section>

        {/* ITEMS + SUMMARY */}
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12">
          <section>
            <div className="mb-5 flex items-end justify-between">
              <div>
                <p className="ed-eyebrow ed-muted mb-2">[ Order contents ]</p>
                <h2 className="ed-display text-[clamp(32px,3.6vw,52px)]">
                  Your items
                </h2>
              </div>
              <span className="ed-mono flex h-10 min-w-10 items-center justify-center rounded-full bg-[var(--ed-orange)] px-3 text-sm font-bold text-white">
                {items.length}
              </span>
            </div>

            <div className="space-y-4">
              {items.map((item, index) => {
                const isBundle = !!item.bundleId || !!item.customBundle;

                const image =
                  item.mainImage && item.mainImage !== "default.jpg"
                    ? item.mainImage
                    : item.bundleProducts?.find((bp) => bp.mainImage && bp.mainImage !== "default.jpg")?.mainImage ||
                      "/placeholder.jpg";

                return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 36 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "0px 0px -6% 0px" }}
                    transition={{ duration: 0.7, ease: EASE, delay: Math.min(index, 4) * 0.06 }}
                    className="ed-panel-line p-4 sm:p-5"
                  >
                    <div className="flex gap-4 sm:gap-5">
                      <div className="ed-cut-tr h-28 w-24 shrink-0 overflow-hidden bg-[var(--ed-tan)] sm:h-36 sm:w-28">
                        <img src={image} alt={item.title || "Product"} className="ed-tint h-full w-full object-cover" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="ed-display text-[20px] leading-[1.05] sm:text-[24px]">
                                {item.title || "Product"}
                              </h3>
                              {isBundle && (
                                <span className="ed-mono bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-cream)]">
                                  {item.customBundle ? "Custom bundle" : "Bundle"}
                                </span>
                              )}
                            </div>

                            <div className="mt-3 flex flex-wrap gap-2">
                              {!isBundle && item.variant && (
                                <span className="ed-mono ed-panel px-3 py-1 text-[11px] font-bold uppercase">
                                  Size {item.variant}
                                </span>
                              )}
                              <span className="ed-mono ed-panel px-3 py-1 text-[11px] font-bold uppercase">
                                Qty {item.quantity}
                              </span>
                            </div>
                          </div>

                          <p className="ed-display text-[24px]">
                            {formatPrice(item.total ?? item.price * item.quantity)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {isBundle && item.bundleProducts?.length > 0 && (
                      <div className="ed-panel mt-4 p-4">
                        <p className="ed-eyebrow ed-muted mb-3 flex items-center gap-2">
                          <Package className="h-4 w-4 text-[var(--ed-orange)]" />
                          Bundle includes
                        </p>

                        <div className="grid gap-3 sm:grid-cols-2">
                          {item.bundleProducts.map((bp, idx) => (
                            <div key={idx} className="flex items-center gap-3">
                              <div className="h-14 w-11 shrink-0 overflow-hidden bg-[var(--ed-tan)]">
                                <img
                                  src={bp.mainImage || "/placeholder.jpg"}
                                  alt={bp.title || "Bundle item"}
                                  className="ed-tint h-full w-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="ed-display line-clamp-2 text-[14px] leading-tight">{bp.title}</p>
                                <p className="ed-mono ed-muted mt-1 text-[11px] uppercase">
                                  {bp.variant && `Size ${bp.variant} · `}Qty {bp.quantity}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* SUMMARY (stays in view while you read the items) */}
          <aside className="lg:self-stretch">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: EASE }}
              className="ed-cut-p-tr overflow-hidden bg-[var(--ed-brown)] p-7 text-[var(--ed-cream)] md:p-8 lg:sticky lg:top-[112px]"
            >
              <p className="ed-eyebrow text-[var(--ed-tan)]">[ Payment summary ]</p>

              <div className="ed-mono mt-7 space-y-4 text-[12px] uppercase">
                <div className="flex justify-between">
                  <span className="text-[var(--ed-tan)]">Subtotal</span>
                  <span className="font-bold">{formatPrice(subtotal)}</span>
                </div>

                {productDiscount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--ed-tan)]">Discount</span>
                    <span className="font-bold">-{formatPrice(productDiscount)}</span>
                  </div>
                )}

                {codeDiscount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--ed-tan)]">Discount code{discountCode ? ` (${discountCode})` : ""}</span>
                    <span className="font-bold">-{formatPrice(codeDiscount)}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-[var(--ed-tan)]">{isOnline ? "Shipping" : "Shipping & COD fee"}</span>
                  <span className="font-bold">{shippingFee > 0 ? formatPrice(shippingFee) : "Free"}</span>
                </div>
              </div>

              <div className="mt-7 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="ed-eyebrow text-[var(--ed-tan)]">Total</p>
                    <p className="ed-mono mt-1 text-[11px] text-[var(--ed-tan)]">INR</p>
                  </div>
                  <p className="ed-display text-[40px] text-[var(--ed-cream)]">
                    {formatPrice(total)}
                  </p>
                </div>
              </div>

              <div className="mt-7 flex items-start gap-3 bg-[color-mix(in_srgb,var(--ed-cream)_10%,transparent)] p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ed-orange)]" />
                <p className="ed-mono text-[11px] leading-[1.7] text-[var(--ed-tan)]">
                  Your order and payment information are securely processed.
                </p>
              </div>

              <div className="ed-mono mt-6 flex items-center justify-between border border-[color-mix(in_srgb,var(--ed-cream)_25%,transparent)] py-2 pl-5 pr-2">
                <span className="text-[13px] font-bold">#{orderNumber}</span>
                <button
                  type="button"
                  onClick={copyOrderNumber}
                  className="bg-[color-mix(in_srgb,var(--ed-cream)_12%,transparent)] px-4 py-2 text-[11px] font-bold uppercase transition hover:bg-[var(--ed-orange)] hover:text-white"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </motion.div>
          </aside>
        </div>

        {/* ACTIONS */}
        <motion.section
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px 0px -8% 0px" }}
          transition={{ duration: 0.9, ease: EASE }}
          className="ed-panel ed-cut-p-tr mt-16 p-8 md:p-14"
        >
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="ed-eyebrow ed-muted mb-3">[ What's next ]</p>
              <h2 className="ed-display text-[clamp(34px,4.6vw,68px)]">
                On its way to
                <br />
                becoming <span className="ed-script text-[1.5em] normal-case text-[var(--ed-orange)]">yours.</span>
              </h2>
              <p className="ed-mono ed-muted mt-4 max-w-md text-[12px] leading-[1.7]">
                Track your delivery anytime using your order number.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => navigate(`/trackorder?orderNumber=${orderNumber}`)}
                className="ed-btn group h-14 gap-2 px-8"
              >
                Track order
                <ExternalLink className="h-4 w-4" />
              </button>

              <button
                onClick={() => navigate("/")}
                className="ed-btn-line group h-14 gap-2 px-8"
              >
                Continue shopping
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </motion.section>

        {suggestions.length > 0 && <Suggestions products={suggestions} inline />}
      </main>
    </div>
  );
}

/* ---------------------------------------------------------------- */

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

function InfoCard({ icon: Icon, title, index, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, ease: EASE, delay: index * 0.1 }}
      className="ed-panel-line p-6 transition-colors hover:border-[var(--ed-brown)]"
    >
      <span className="flex h-12 w-12 items-center justify-center bg-[var(--ed-sand)] text-[var(--ed-orange)]">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="ed-display mt-6 text-[24px]">{title}</h3>
      <div className="ed-mono mt-3 text-[12px] leading-[1.7]">{children}</div>
    </motion.div>
  );
}

// Big animated mark in the hero: a check that draws itself (with a confetti burst), a spinner while the
// payment is being confirmed, or a cross for a cancelled order.
function StatusMark({ state }) {
  return (
    <div className="relative flex h-40 w-40 shrink-0 items-center justify-center text-[var(--ed-cream)] md:h-52 md:w-52">
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 rounded-full border border-[var(--ed-orange)]"
        animate={state === "pending" ? { scale: [1, 1.15, 1], opacity: [0.6, 0.15, 0.6] } : { scale: [1, 1.25], opacity: [0.5, 0] }}
        transition={{ duration: state === "pending" ? 2 : 1.6, repeat: state === "pending" ? Infinity : 2, ease: "easeOut" }}
      />

      {state === "pending" ? (
        <svg viewBox="0 0 96 96" className="h-28 w-28 animate-spin md:h-36 md:w-36" aria-label="Confirming payment" role="img">
          <circle cx="48" cy="48" r="42" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="4" />
          <path d="M48 6 a42 42 0 0 1 42 42" fill="none" stroke="var(--ed-orange)" strokeWidth="4" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 96 96" className="h-28 w-28 md:h-36 md:w-36" role="img" aria-label={state === "cancelled" ? "Cancelled" : "Confirmed"}>
          <motion.circle
            cx="48"
            cy="48"
            r="44"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: EASE }}
          />
          <motion.path
            d={state === "cancelled" ? "M32 32 L64 64 M64 32 L32 64" : "M28 50 L43 64 L69 34"}
            fill="none"
            stroke="var(--ed-orange)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, delay: 0.7, ease: EASE }}
          />
        </svg>
      )}

      {state === "done" && <Confetti />}
    </div>
  );
}

const CONFETTI = [
  "var(--ed-orange)",
  "var(--ed-cream)",
  "var(--ed-tan)",
  "var(--ed-orange)",
  "var(--ed-cream)",
  "var(--ed-sand)",
];

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => {
        const angle = (Math.PI * 2 * i) / 40 + Math.random() * 0.3;
        const dist = 120 + Math.random() * 240;
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          size: 6 + Math.random() * 8,
          rotate: Math.random() * 720 - 360,
          color: CONFETTI[i % CONFETTI.length],
          round: i % 3 === 0,
          delay: 0.9 + Math.random() * 0.15,
        };
      }),
    []
  );

  if (prefersReducedMotion()) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className={`absolute block ${p.round ? "rounded-full" : "rounded-[2px]"}`}
          style={{ width: p.size, height: p.size, background: p.color, left: -p.size / 2, top: -p.size / 2 }}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 90], scale: [0, 1, 1], opacity: [1, 1, 0], rotate: p.rotate }}
          transition={{ duration: 2, delay: p.delay, ease: EASE, times: [0, 0.45, 1] }}
        />
      ))}
    </div>
  );
}
