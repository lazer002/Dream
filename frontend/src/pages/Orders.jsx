import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Package,
  Search,
  Clock3,
  Truck,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { useOrdersQuery } from "@/store/api";
import BrandLoader, { BrandSpinner } from "@/components/BrandLoader";
import { CountUp, SplitHeading } from "@/components/home/Reveal";

const STATUS_TABS = [
  {
    key: "all",
    label: "All Orders",
  },
  {
    key: "processing",
    label: "Processing",
  },
  {
    key: "shipped",
    label: "Shipped",
  },
  {
    key: "delivered",
    label: "Delivered",
  },
  {
    key: "returns",
    label: "Returns",
  },
  {
    key: "cancelled",
    label: "Cancelled",
  },
];

const formatPrice = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getLatestStatus = (order) => {
  // orderStatus is the source of truth; history is only a fallback.
  if (order?.orderStatus) {
    return order.orderStatus;
  }

  if (
    Array.isArray(order?.statusHistory) &&
    order.statusHistory.length
  ) {
    return (
      order.statusHistory[
        order.statusHistory.length - 1
      ]?.status ||
      order.orderStatus ||
      "confirmed"
    );
  }

  return order?.orderStatus || "confirmed";
};

// Return / exchange / repair statuses (incl. returned, refunded, ...).
const isAfterSalesStatus = (value) =>
  /^(return|exchange|repair)|^(returned|refunded|exchanged|repaired)$/.test(
    value
  );

const prettyStatus = (status) =>
  String(status || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const normalizeStatus = (status) => {
  const value = String(status || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .trim();

  if (isAfterSalesStatus(value)) {
    return "returns";
  }

  if (
    [
      "pending",
      "confirmed",
      "processing",
      "placed",
    ].includes(value)
  ) {
    return "processing";
  }

  if (
    [
      "dispatched",
      "shipped",
      "out for delivery",
    ].includes(value)
  ) {
    return "shipped";
  }

  if (value === "delivered") {
    return "delivered";
  }

  if (
    [
      "cancelled",
      "canceled",
    ].includes(value)
  ) {
    return "cancelled";
  }

  return "processing";
};

const getStatusConfig = (status) => {
  const normalized = normalizeStatus(status);

  if (normalized === "delivered") {
    return {
      label: "Delivered",
      icon: CheckCircle2,
      className:
        "bg-[var(--ed-brown)] text-[var(--ed-cream)]",
    };
  }

  if (normalized === "shipped") {
    return {
      label:
        status === "out for delivery"
          ? "Out for Delivery"
          : status === "dispatched"
          ? "Dispatched"
          : "Shipped",
      icon: Truck,
      className:
        "bg-[var(--ed-orange)] text-white",
    };
  }

  if (normalized === "returns") {
    return {
      label: prettyStatus(status),
      icon: Package,
      className:
        "bg-[var(--ed-tan)] text-[var(--ed-brown)]",
    };
  }

  if (normalized === "cancelled") {
    return {
      label: "Cancelled",
      icon: XCircle,
      className:
        "border border-[#C42A1F] text-[#C42A1F]",
    };
  }

  return {
    label:
      status === "pending"
        ? "Pending"
        : "Processing",
    icon: Clock3,
    className:
      "bg-[var(--ed-orange)] text-white",
  };
};

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

const detailsUrl = (order) =>
  `/order-details/${encodeURIComponent(order?.orderNumber)}${
    order?.email ? `?email=${encodeURIComponent(order.email)}` : ""
  }`;

const TRACK = ["Placed", "Shipped", "Delivered"];

// How far along the order is (0 = placed, 1 = shipped, 2 = delivered). Cancelled / returns have no track.
const trackIndex = (status) => {
  const n = normalizeStatus(status);
  if (n === "delivered") return 2;
  if (n === "shipped") return 1;
  if (n === "processing") return 0;
  return -1;
};

function StatusBadge({ status }) {
  const config = getStatusConfig(status);
  const Icon = config.icon;

  return (
    <span
      className={`ed-mono inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.04em] ${config.className}`}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
}

function OrderCard({ order, index }) {
  const navigate = useNavigate();
  const status = getLatestStatus(order);
  const items = order?.items || [];

  const itemCount = useMemo(
    () => items.reduce((total, item) => total + Number(item?.quantity || 0), 0),
    [items]
  );

  const firstItem = items[0];
  const extraItems = Math.max(0, items.length - 1);
  const hasCustomBundle = items.some((item) => item?.customBundle === true);
  const progress = trackIndex(status);

  const open = () => navigate(detailsUrl(order));

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -6% 0px" }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.8, ease: EASE, delay: Math.min(index, 4) * 0.06 }}
      className="group overflow-hidden border ed-hair bg-[var(--ed-cream)] transition-colors hover:border-[var(--ed-brown)]"
    >
      <div className="grid gap-6 p-5 sm:p-7 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center">
        {/* PHOTOS */}
        <button
          type="button"
          onClick={open}
          aria-label={`Open order ${order?.orderNumber}`}
          className="relative flex h-40 w-full shrink-0 gap-2 md:h-44 md:w-[210px]"
        >
          <span className="ed-cut-tr relative block h-full flex-1 overflow-hidden bg-[var(--ed-tan)]">
            <img
              src={firstItem?.mainImage || "/images/placeholder-400.png"}
              alt={firstItem?.title || "Product"}
              loading="lazy"
              className="ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
            />
          </span>

          {items.length > 1 && (
            <span className="flex w-14 flex-col gap-2">
              {items.slice(1, 4).map((item, i) => (
                <span key={item?._id || item?.productId || i} className="relative block flex-1 overflow-hidden bg-[var(--ed-tan)]">
                  <img
                    src={item?.mainImage || "/images/placeholder-400.png"}
                    alt=""
                    loading="lazy"
                    className="ed-tint h-full w-full object-cover"
                  />
                  {i === 2 && items.length > 4 && (
                    <span className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--ed-brown)_75%,transparent)] ed-mono text-xs font-bold text-[var(--ed-cream)]">
                      +{items.length - 4}
                    </span>
                  )}
                </span>
              ))}
            </span>
          )}
        </button>

        {/* INFO */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="ed-display text-[clamp(24px,2.4vw,34px)]">{order?.orderNumber}</p>
            <StatusBadge status={status} />
          </div>

          <p className="ed-eyebrow ed-muted mt-2 !font-normal">
            Placed on {formatDate(order?.createdAt)} · {itemCount} {itemCount === 1 ? "item" : "items"}
          </p>

          <h3 className="ed-mono mt-4 line-clamp-1 text-[13px] font-bold">{firstItem?.title || "Product"}</h3>

          <div className="mt-2 flex flex-wrap gap-2">
            {firstItem?.customBundle && (
              <span className="ed-mono bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-cream)]">
                Custom bundle
              </span>
            )}
            {!firstItem?.customBundle && firstItem?.variant && (
              <span className="ed-mono bg-[var(--ed-sand)] px-2.5 py-1 text-[11px] font-bold">Size {firstItem.variant}</span>
            )}
            <span className="ed-mono bg-[var(--ed-sand)] px-2.5 py-1 text-[11px] font-bold">
              Qty {firstItem?.quantity || 1}
            </span>
            {hasCustomBundle && firstItem?.bundleProducts?.length > 0 && (
              <span className="ed-mono bg-[var(--ed-sand)] px-2.5 py-1 text-[11px] font-bold">
                {firstItem.bundleProducts.length} items in bundle
              </span>
            )}
            {extraItems > 0 && (
              <span className="ed-mono bg-[var(--ed-sand)] px-2.5 py-1 text-[11px] font-bold">
                + {extraItems} more item{extraItems > 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* mini track */}
          {progress >= 0 && (
            <div className="mt-5 max-w-[360px]">
              <div className="relative grid grid-cols-3">
                <span className="absolute left-1.5 right-1.5 top-[5px] h-[2px] bg-[var(--ed-tan)]" />
                <motion.span
                  className="absolute left-1.5 top-[5px] h-[2px] origin-left bg-[var(--ed-orange)]"
                  style={{ right: "0.375rem" }}
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: progress / (TRACK.length - 1) }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, ease: EASE, delay: 0.3 }}
                />
                {TRACK.map((label, i) => (
                  <span
                    key={label}
                    className={`relative flex flex-col gap-1.5 ${i === 0 ? "items-start" : i === TRACK.length - 1 ? "items-end" : "items-center"}`}
                  >
                    <span className={`h-3 w-3 rounded-full border-2 border-[var(--ed-cream)] ring-1 ${i <= progress ? "bg-[var(--ed-orange)] ring-[var(--ed-orange)]" : "bg-[var(--ed-cream)] ring-[var(--ed-tan)]"}`} />
                    <span className={`ed-mono text-[10px] font-bold uppercase ${i <= progress ? "text-[var(--ed-brown)]" : "text-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)]"}`}>
                      {label}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* TOTAL + ACTION */}
        <div className="flex items-end justify-between gap-4 border-t ed-hair pt-5 md:flex-col md:items-end md:border-0 md:pt-0">
          <div className="md:text-right">
            <p className="ed-eyebrow ed-muted">Total</p>
            <p className="ed-display mt-1 text-[30px]">{formatPrice(order?.total ?? order?.grandTotal)}</p>
            <p className="ed-mono ed-muted mt-1 text-[11px]">
              {order?.paymentMethod === "cod"
                ? "Cash on delivery"
                : order?.paymentStatus === "paid"
                  ? "Paid online"
                  : "Payment pending"}
            </p>
          </div>

          <button
            type="button"
            onClick={open}
            className="ed-btn h-12 px-6"
          >
            View details
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export default function Orders() {
  const { data, isLoading, isFetching, isError, refetch } = useOrdersQuery();

  const orders = data?.orders || [];

  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((order) => {
      const status = getLatestStatus(order);
      const normalized = normalizeStatus(status);

      const matchesTab = activeTab === "all" || normalized === activeTab;

      const matchesSearch =
        !query ||
        String(order?.orderNumber || "").toLowerCase().includes(query) ||
        String(order?.publicOrderId || "").toLowerCase().includes(query) ||
        (order?.items || []).some((item) => String(item?.title || "").toLowerCase().includes(query));

      return matchesTab && matchesSearch;
    });
  }, [orders, search, activeTab]);

  const counts = useMemo(() => {
    const countOf = (key) => orders.filter((order) => normalizeStatus(getLatestStatus(order)) === key).length;

    return {
      all: orders.length,
      processing: countOf("processing"),
      shipped: countOf("shipped"),
      delivered: countOf("delivered"),
      returns: countOf("returns"),
      cancelled: countOf("cancelled"),
    };
  }, [orders]);

  if (isLoading) {
    return (
      <main className="min-h-screen">
        <BrandLoader label="Loading orders" className="min-h-[70vh]" />
      </main>
    );
  }

  if (isError) {
    return (
      <main className="min-h-screen text-[var(--ed-brown)]">
        <section className="mx-auto flex min-h-[60vh] max-w-[1500px] flex-col justify-center px-5 py-16 md:px-10">
          <p className="ed-eyebrow mb-5 text-[var(--ed-orange)]">[ ACCOUNT ]</p>
          <SplitHeading
            lines={["Couldn't", "load orders"]}
            className="ed-display text-[clamp(48px,9vw,140px)] text-[var(--ed-brown)]"
          />
          <motion.p {...rise(3)} className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
            We couldn't load your orders right now.
          </motion.p>
          <motion.div {...rise(4)} className="mt-8">
            <button
              type="button"
              onClick={() => refetch()}
              className="ed-btn h-14"
            >
              Try again
            </button>
          </motion.div>
        </section>
      </main>
    );
  }

  const noOrdersAtAll = orders.length === 0;

  return (
    <main className="min-h-screen text-[var(--ed-brown)]">
      {/* HEADER */}
      <section className="mx-auto max-w-[1500px] px-5 pt-8 md:px-10 md:pt-12">
        <div className="flex flex-col justify-between gap-6 border-b ed-hair pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="ed-eyebrow mb-4 text-[var(--ed-orange)]">[ ACCOUNT ]</p>
            <div className="flex items-end gap-4">
              <SplitHeading
                as="h1"
                lines={["My orders"]}
                className="ed-display text-[clamp(52px,8.5vw,128px)] text-[var(--ed-brown)]"
              />
              {orders.length > 0 && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.6, ease: EASE, delay: 0.3 }}
                  className="ed-mono mb-2 flex h-10 min-w-10 items-center justify-center rounded-full bg-[var(--ed-orange)] px-3 text-sm font-bold text-white md:mb-4 md:h-12 md:min-w-12 md:text-base"
                >
                  {orders.length}
                </motion.span>
              )}
            </div>
          </div>

          <Link to="/trackorder" className="group ed-mono flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.02em] transition-colors hover:text-[var(--ed-orange)]">
            <span className="border-b-2 border-[var(--ed-orange)] pb-1">Track an order</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        {/* quick numbers */}
        {orders.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "All orders", n: counts.all },
              { label: "In progress", n: counts.processing },
              { label: "On the way", n: counts.shipped },
              { label: "Delivered", n: counts.delivered },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                {...rise(i + 2)}
                className="ed-panel ed-cut-p-tr px-5 py-5"
              >
                <p className="ed-display text-[56px] leading-none">
                  <CountUp to={stat.n} />
                </p>
                <p className="ed-eyebrow ed-muted mt-3">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* CONTROLS (sticks under the site header) */}
      {!noOrdersAtAll && (
        <section className="sticky top-[96px] z-20 mt-8 border-y ed-hair bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] backdrop-blur">
          <div className="mx-auto max-w-[1500px] px-5 py-3 md:px-10">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {STATUS_TABS.map((tab) => {
                  const active = activeTab === tab.key;

                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      aria-pressed={active}
                      className={`ed-mono relative flex shrink-0 items-center gap-2 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.02em] transition-colors ${
                        active ? "text-[var(--ed-cream)]" : "ed-muted hover:text-[var(--ed-brown)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="orders-tab"
                          className="absolute inset-0 bg-[var(--ed-brown)]"
                          transition={{ duration: 0.4, ease: EASE }}
                        />
                      )}
                      <span className="relative">{tab.label}</span>
                      <span
                        className={`relative flex h-5 min-w-5 items-center justify-center px-1 text-[10px] font-bold ${
                          active ? "bg-[var(--ed-orange)] text-white" : "bg-[var(--ed-sand)]"
                        }`}
                      >
                        {counts[tab.key]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* The storefront resets input borders/padding globally, so the box is drawn by the wrapper. */}
              <div className="ed-field flex h-12 w-full items-center pl-4 lg:max-w-[320px]">
                <Search className="ed-muted h-4 w-4 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search orders..."
                  aria-label="Search orders"
                  className="ed-mono h-full w-full min-w-0 text-[13px]"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* LIST */}
      <section className="mx-auto max-w-[1500px] px-5 pb-24 pt-8 md:px-10 md:pt-10">
        {isFetching && (
          <div className="mb-5 flex items-center justify-center">
            <BrandSpinner size={20} />
          </div>
        )}

        {noOrdersAtAll ? (
          <div className="py-8 md:py-14">
            <SplitHeading
              lines={["No orders", "yet"]}
              className="ed-display text-[clamp(52px,10vw,150px)] text-[var(--ed-brown)]"
            />
            <motion.p {...rise(3)} className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
              When you place an order it will show up here, with its delivery progress.
            </motion.p>
            <motion.div {...rise(4)} className="mt-8">
              <Link
                to="/products"
                className="ed-btn h-14"
              >
                Start shopping
              </Link>
            </motion.div>
          </div>
        ) : !filteredOrders.length ? (
          <div className="py-10 text-center md:py-16">
            <Package className="mx-auto h-10 w-10 text-[var(--ed-orange)]" strokeWidth={1.5} />
            <h2 className="ed-display mt-5 text-[clamp(32px,4vw,52px)]">No matching orders</h2>
            <p className="ed-mono ed-muted mx-auto mt-3 max-w-sm text-[12px] leading-[1.7]">
              Try changing your search or selecting another order status.
            </p>
            {(search || activeTab !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveTab("all");
                }}
                className="ed-btn mt-7 h-12"
              >
                View all orders
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <AnimatePresence initial={false}>
              {filteredOrders.map((order, i) => (
                <OrderCard
                  key={order?.id || order?._id || order?.publicOrderId || order?.orderNumber}
                  order={order}
                  index={i}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>
    </main>
  );
}
