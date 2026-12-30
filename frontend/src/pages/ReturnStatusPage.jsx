import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { SplitHeading } from "@/components/home/Reveal";
import { Rise } from "@/components/home/editorial/shared";
import api from "@/utils/config";
import { errorMessage } from "@/utils/session";

const RETURN_STATUS_STEPS = [
  "submitted",
  "awaiting_shipment",
  "received",
  "inspecting",
  "approved",
  "refunded",
  "completed",
  "rejected",
  "cancelled",
];

const STATUS_LABELS = {
  submitted: "Submitted",
  awaiting_shipment: "Awaiting Shipment",
  received: "Received",
  inspecting: "Inspecting",
  approved: "Approved",
  refunded: "Refunded",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const STATUS_HINTS = {
  submitted: "We’ve received your request and are reviewing it.",
  awaiting_shipment:
    "Please ship the items back using the instructions shared over email.",
  received: "Your parcel has reached our facility and will be inspected soon.",
  inspecting: "Our team is inspecting the items for quality and eligibility.",
  approved:
    "Your return has been approved. Refund or exchange will be processed soon.",
  refunded:
    "Refund has been processed. It may take 2–7 business days to reflect in your account.",
  completed: "Your return request is completed.",
  rejected: "This return was rejected. Check the status notes for more details.",
  cancelled: "This return was cancelled.",
};

async function fetchReturnRequest(orderNumber, email) {
  try {
    const res = await api.get(
      `/returns/order/${encodeURIComponent(orderNumber)}`,
      { params: email ? { email } : {} }
    );
    const data = res.data;
    const returnRequest = Array.isArray(data) ? data[0] : data;

    if (!returnRequest) {
      throw new Error("No return request for this order yet.");
    }

    return returnRequest;
  } catch (error) {
    // 404 = no return request for this order (or not your order).
    if (error.response && error.response.status === 404) {
      throw new Error("No return request for this order yet.");
    }

    if (error.response) {
      console.error("Error fetching return:", error);
      throw new Error(
        errorMessage(error, `Failed to fetch return for order ${orderNumber}`)
      );
    }

    throw error;
  }
}

const formatCurrency = (amount) => {
  if (typeof amount !== "number") return amount;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹ ${amount}`;
  }
};

// "WRONG_ITEM" / "size_fit" -> "Wrong item" / "Size fit": return reasons are stored as codes or free text.
const prettyReason = (value) => {
  const text = String(value || "").trim();
  if (!text || /\s/.test(text) && text !== text.toUpperCase()) return text;
  const words = text.replace(/[_-]+/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export default function ReturnStatusPage() {
  const params = useParams();
  const orderNumber = params.orderNumber || "";
  const [searchParams] = useSearchParams();
  const email = (searchParams.get("email") || "").trim();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!orderNumber) {
      setError("Missing order number in URL.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const result = await fetchReturnRequest(orderNumber, email);
        if (!cancelled) {
          setData(result);
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err && err.message ? err.message : "Something went wrong.";
          setError(message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [orderNumber, email]);

  const currentIndex =
    data && data.status ? RETURN_STATUS_STEPS.indexOf(data.status) : -1;

  const stats = useMemo(() => {
    if (!data || !Array.isArray(data.items)) return null;
    const totalItems = data.items.length;
    const totalQty = data.items.reduce(
      (sum, item) => sum + (item.qty || 0),
      0
    );
    const subtotal = data.items.reduce(
      (sum, item) => sum + (item.price || 0) * (item.qty || 0),
      0
    );
    return { totalItems, totalQty, subtotal };
  }, [data]);

  const currentStatusHint =
    data && data.status ? STATUS_HINTS[data.status] : null;

  const createdDate =
    data && data.createdAt ? new Date(data.createdAt).toLocaleString() : null;

  if (loading) {
    return (
      <div className="bg-[var(--ed-cream)] text-[var(--ed-brown)]">
        <div className="mx-auto max-w-[1500px] animate-pulse px-5 pb-24 pt-10 motion-reduce:animate-none md:px-10">
          <div className="mb-3 h-3 w-28 bg-[var(--ed-sand)]" />
          <div className="mb-10 h-20 w-80 max-w-full bg-[var(--ed-sand)]" />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="space-y-5">
              <div className="h-48 bg-[var(--ed-sand)]" />
              <div className="h-40 bg-[var(--ed-sand)]" />
              <div className="h-40 bg-[var(--ed-sand)]" />
            </div>
            <div className="ed-cut-tr h-80 bg-[var(--ed-tan)]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <section className="mx-auto flex min-h-[55vh] max-w-[1500px] flex-col justify-center bg-[var(--ed-cream)] px-5 py-16 text-[var(--ed-brown)] md:px-10">
        <Rise>
          <p className="ed-eyebrow ed-muted mb-5">[ Return center ]</p>
        </Rise>
        <SplitHeading
          as="h1"
          lines={["Return", "not found"]}
          className="ed-display text-[clamp(48px,9.5vw,148px)] leading-[0.9] text-[var(--ed-brown)]"
        />
        <motion.p {...rise(3)} role="alert" className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
          {error || "Return not found."}
        </motion.p>
        <motion.div {...rise(4)} className="mt-8">
          <Link to="/orders" className={BTN_DARK}>
            Back to orders
          </Link>
        </motion.div>
      </section>
    );
  }

  const history = Array.isArray(data.statusHistory) ? data.statusHistory : [];
  const lastIndex = RETURN_STATUS_STEPS.length - 1;

  return (
    <div className="bg-[var(--ed-cream)] text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1500px] px-5 pb-24 pt-8 md:px-10 md:pt-12">
        {/* HEADER */}
        <header className="ed-hair mb-10 flex flex-col justify-between gap-6 border-b pb-8 md:mb-12 lg:flex-row lg:items-end">
          <div>
            <Rise>
              <p className="ed-eyebrow ed-muted mb-4 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--ed-orange)]" />
                [ Return center ]
              </p>
            </Rise>
            <SplitHeading
              as="h1"
              lines={["Return /", "exchange"]}
              className="ed-display text-[clamp(44px,8vw,128px)] leading-[0.9] text-[var(--ed-brown)]"
            />
            <motion.div {...rise(3)} className="ed-mono ed-muted mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px]">
              <span>
                Order <b className="text-[var(--ed-brown)]">{data.orderNumber}</b>
              </span>
              <span>
                RMA <b className="text-[var(--ed-brown)]">{data.rmaNumber}</b>
              </span>
              {createdDate && <span>Created {createdDate}</span>}
            </motion.div>
          </div>

          <motion.div {...rise(4)} className="flex flex-wrap items-center gap-3">
            <span className="ed-mono bg-[var(--ed-orange)] px-5 py-3 text-[12px] font-bold uppercase tracking-[0.04em] text-white">
              {STATUS_LABELS[data.status]}
            </span>
            <Link to="/orders" className="ed-mono group flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.02em]">
              <span className="border-b-2 border-[var(--ed-orange)] pb-1">Back to orders</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </motion.div>
        </header>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12">
          <div className="min-w-0 space-y-8">
            {/* STATUS TRACK */}
            <motion.section
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: EASE }}
              className="ed-panel p-5 sm:p-8"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="ed-eyebrow ed-muted">
                    [ Step {currentIndex >= 0 ? currentIndex + 1 : "-"} of {RETURN_STATUS_STEPS.length} ]
                  </p>
                  <h2 className="ed-display mt-3 text-[clamp(28px,3vw,42px)]">
                    {STATUS_LABELS[data.status]}
                  </h2>
                </div>
              </div>

              <div className="-mx-2 mt-8 overflow-x-auto px-2 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="flex min-w-[860px]">
                  {RETURN_STATUS_STEPS.map((step, index) => {
                    const isCompleted = currentIndex !== -1 && index < currentIndex;
                    const isCurrent = index === currentIndex;

                    return (
                      <div key={step} className="relative flex flex-1 flex-col items-center text-center">
                        {index > 0 && (
                          <span className="absolute right-1/2 top-[15px] h-[2px] w-full bg-[var(--ed-tan)]">
                            <motion.span
                              className="absolute inset-0 origin-left bg-[var(--ed-orange)]"
                              initial={{ scaleX: 0 }}
                              whileInView={{ scaleX: index <= currentIndex ? 1 : 0 }}
                              viewport={{ once: true }}
                              transition={{ duration: 0.7, ease: EASE, delay: 0.1 + index * 0.1 }}
                            />
                          </span>
                        )}
                        <span
                          className={`ed-mono relative z-10 flex h-8 w-8 items-center justify-center border-2 border-[var(--ed-sand)] text-[11px] font-bold ${
                            isCompleted || isCurrent
                              ? "bg-[var(--ed-orange)] text-white"
                              : "bg-[var(--ed-tan)] text-[color-mix(in_srgb,var(--ed-brown)_55%,transparent)]"
                          }`}
                        >
                          {isCurrent && (
                            <span className="absolute inset-[-6px] animate-ping border border-[var(--ed-orange)] motion-reduce:animate-none" />
                          )}
                          {isCompleted ? <Check className="h-3.5 w-3.5" /> : index + 1}
                        </span>
                        <span
                          className={`ed-mono mt-3 px-1 text-[11px] font-bold uppercase leading-tight tracking-[0.04em] ${
                            isCompleted || isCurrent ? "text-[var(--ed-brown)]" : "ed-muted"
                          }`}
                        >
                          {STATUS_LABELS[step]}
                        </span>
                        {isCurrent && <span className="ed-mono mt-1 text-[10px] font-bold uppercase text-[var(--ed-orange)]">In progress</span>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="ed-mono mt-6 bg-[var(--ed-cream)] px-5 py-4 text-[12px] leading-[1.7]">
                {currentStatusHint || "We’ll keep you updated as your return progresses."}
              </div>
            </motion.section>

            {/* ITEMS */}
            <section>
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="ed-eyebrow ed-muted mb-3">[ Items in this return ]</p>
                  <h2 className="ed-display text-[clamp(30px,3.6vw,52px)]">Your items</h2>
                </div>
                <p className="ed-mono ed-muted text-[12px]">
                  {data.items.length} item{data.items.length > 1 ? "s" : ""} ·{" "}
                  <b className="text-[var(--ed-brown)]">{stats ? formatCurrency(stats.subtotal) : "-"}</b>
                </p>
              </div>

              <div className="space-y-4">
                {data.items.map((item, idx) => {
                  const photos = Array.isArray(item.photos) ? item.photos.filter(Boolean) : [];
                  // the customer's own photo first, otherwise the product photo kept from the order
                  const firstPhoto = photos[0] || item.image || null;

                  const actionLabel =
                    item.action === "exchange"
                      ? "Exchange"
                      : item.action === "refund"
                      ? "Refund"
                      : item.action === "repair"
                      ? "Repair"
                      : item.action || "Return";

                  return (
                    <motion.div
                      key={item.orderItemId}
                      initial={{ opacity: 0, y: 36 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "0px 0px -6% 0px" }}
                      transition={{ duration: 0.7, ease: EASE, delay: Math.min(idx, 4) * 0.06 }}
                      className="ed-panel-line group flex gap-4 p-4 sm:gap-5 sm:p-5"
                    >
                      <div className="flex shrink-0 flex-col gap-2">
                        <div className="ed-cut-tr h-28 w-24 overflow-hidden bg-[var(--ed-tan)] sm:h-36 sm:w-28">
                          {firstPhoto ? (
                            <img
                              src={firstPhoto}
                              alt={item.title}
                              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                            />
                          ) : (
                            <div className="ed-mono ed-muted flex h-full w-full items-center justify-center text-[11px]">
                              No image
                            </div>
                          )}
                        </div>

                        {photos.length > 1 && (
                          <div className="flex max-w-[112px] items-center gap-1 overflow-x-auto">
                            {photos.map((url, idx2) => (
                              <Link
                                key={idx2}
                                to={url}
                                target="_blank"
                                rel="noreferrer"
                                className="h-8 w-8 shrink-0 cursor-pointer overflow-hidden bg-[var(--ed-tan)]"
                              >
                                <img src={url} alt={`${item.title} ${idx2 + 1}`} className="h-full w-full object-cover" />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <p className="ed-display line-clamp-2 text-[clamp(18px,1.6vw,22px)] leading-[1.05]">{item.title}</p>
                            <span className="ed-mono shrink-0 bg-[var(--ed-brown)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.04em] text-[var(--ed-cream)]">
                              {actionLabel}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <span className="ed-mono bg-[var(--ed-sand)] px-3 py-1 text-[11px] font-bold uppercase">Variant {item.variant}</span>
                            <span className="ed-mono bg-[var(--ed-sand)] px-3 py-1 text-[11px] font-bold uppercase">Qty {item.qty}</span>
                            {item.action === "exchange" && item.exchangeSize && (
                              <span className="ed-mono bg-[var(--ed-orange)] px-3 py-1 text-[11px] font-bold uppercase text-white">
                                Exchange to {item.exchangeSize}
                              </span>
                            )}
                            {item.reason && (
                              <span className="ed-mono bg-[var(--ed-sand)] px-3 py-1 text-[11px] font-bold uppercase">
                                Reason: {prettyReason(item.reason)}
                              </span>
                            )}
                          </div>

                          {item.details && (
                            <p className="ed-mono ed-muted mt-3 line-clamp-2 text-[12px] italic leading-[1.7]">“{item.details}”</p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                          <span className="ed-mono ed-muted text-[11px] font-bold uppercase">Per item</span>
                          <span className="ed-display text-[clamp(20px,1.8vw,26px)]">{formatCurrency(item.price)}</span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </section>

            {/* HISTORY */}
            <motion.section
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -6% 0px" }}
              transition={{ duration: 0.8, ease: EASE }}
              className="ed-panel-line p-5 sm:p-8"
            >
              <p className="ed-eyebrow ed-muted">[ Every change ]</p>
              <h2 className="ed-display mt-3 text-[clamp(28px,3vw,42px)]">Status history</h2>

              <ol className="mt-6">
                {history.map((entry, idx) => {
                  const statusKey = entry.to || entry.status;
                  const label = STATUS_LABELS[statusKey] || statusKey || "-";
                  const dateValue = entry.at || entry.createdAt;
                  const isLast = idx === history.length - 1;

                  return (
                    <li key={idx} className="relative flex gap-4 pb-6 last:pb-0">
                      {!isLast && <span className="absolute left-[7px] top-4 h-full w-px bg-[var(--ed-tan)]" />}
                      <span className={`relative mt-1.5 h-4 w-4 shrink-0 rounded-full border-2 border-[var(--ed-cream)] ${idx === 0 ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-tan)]"}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <p className="ed-mono text-[12px] font-bold uppercase">
                            {label}
                          </p>
                          {dateValue && (
                            <span className="ed-mono ed-muted text-[11px]">{new Date(dateValue).toLocaleString()}</span>
                          )}
                        </div>
                        {entry.note && <p className="ed-mono ed-muted mt-1 text-[12px] leading-[1.7]">{entry.note}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </motion.section>
          </div>

          {/* OVERVIEW (stays in view) */}
          <aside className="lg:self-stretch">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: EASE }}
              className="ed-cut-p-tr overflow-hidden bg-[var(--ed-brown)] p-7 text-[var(--ed-cream)] md:p-8 lg:sticky lg:top-[112px]"
            >
              <p className="ed-eyebrow text-[var(--ed-orange)]">[ Overview ]</p>

              {stats && (
                <div className="mt-6 grid grid-cols-3 gap-3">
                  {[
                    { label: "Items", value: stats.totalItems },
                    { label: "Total qty", value: stats.totalQty },
                    { label: "Subtotal", value: formatCurrency(stats.subtotal) },
                  ].map((s) => (
                    <div key={s.label}>
                      <p className="ed-mono text-[10px] font-bold uppercase tracking-[0.04em] text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">{s.label}</p>
                      <p className="ed-display mt-2 text-[clamp(20px,1.8vw,26px)] leading-[1]">{s.value}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-7 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6">
                <p className="ed-eyebrow text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">[ Current status ]</p>
                <p className="ed-display mt-3 text-[clamp(26px,2.4vw,34px)]">
                  {STATUS_LABELS[data.status]}
                </p>
                <p className="ed-mono mt-3 text-[12px] leading-[1.7] text-[color-mix(in_srgb,var(--ed-cream)_75%,transparent)]">
                  {currentStatusHint || "We’ll keep you updated as your return progresses."}
                </p>
              </div>

              <div className="mt-7 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6">
                <p className="ed-eyebrow text-[color-mix(in_srgb,var(--ed-cream)_65%,transparent)]">[ Need help? ]</p>
                <p className="ed-mono mt-3 text-[12px] leading-[1.7] text-[color-mix(in_srgb,var(--ed-cream)_75%,transparent)]">
                  If something doesn’t look right, reach out to our support team with your RMA number.
                </p>
                <Link
                  to="/contact"
                  className="ed-btn mt-4 h-12 px-6"
                >
                  Contact support
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>
          </aside>
        </div>
      </div>
    </div>
  );
}

const BTN_DARK = "ed-btn h-14 px-8";

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});
