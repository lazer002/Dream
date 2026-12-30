import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Headphones,
  MapPin,
  Navigation,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import toast from "react-hot-toast";

import { errorMessage } from "@/utils/session";
import { useAuth } from "../state/AuthContext.jsx";
import { SplitHeading } from "@/components/home/Reveal";
import Stepper from "@/components/orders/Stepper";

import {
  useTrackOrderQuery,
  useCancelOrderMutation,
} from "@/store/api";

const formatPrice = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

const formatDate = (
  value,
  withTime = false
) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime
      ? {
          hour: "2-digit",
          minute: "2-digit",
        }
      : {}),
  });
};

const STATUS_STEPS = [
  "pending",
  "confirmed",
  "dispatched",
  "shipped",
  "out for delivery",
  "delivered",
];

const DISPLAY_STEPS = [
  {
    key: "placed",
    title: "Order Placed",
  },
  {
    key: "confirmed",
    title: "Confirmed",
  },
  {
    key: "shipped",
    title: "Shipped",
  },
  {
    key: "delivered",
    title: "Delivered",
  },
];

// Return / exchange / repair statuses only happen after delivery.
const isAfterSalesStatus = (status) =>
  /^(return|exchange|repair)|^(returned|refunded|exchanged|repaired)$/.test(
    String(status || "")
      .toLowerCase()
      .replace(/_/g, " ")
  );

const getDisplayIndex = (status) => {
  const normalized = String(
    status || ""
  )
    .toLowerCase()
    .replace(/_/g, " ");

  if (
    normalized === "cancelled" ||
    normalized === "canceled"
  ) {
    return -1;
  }

  if (isAfterSalesStatus(normalized)) {
    return 3;
  }

  const index =
    STATUS_STEPS.indexOf(normalized);

  if (index < 0) return 0;
  if (index >= 5) return 3;
  if (index >= 3) return 2;
  if (index >= 1) return 1;

  return 0;
};

const normalizeStatus = (status) =>
  String(status || "")
    .toLowerCase()
    .replace(/_/g, " ");

const getCurrentStatus = (order) => {
  // orderStatus is the source of truth; history is only a fallback.
  if (order?.orderStatus) {
    return normalizeStatus(
      order.orderStatus
    );
  }

  if (
    Array.isArray(order?.statusHistory) &&
    order.statusHistory.length
  ) {
    return normalizeStatus(
      order.statusHistory[
        order.statusHistory.length - 1
      ]?.status
    );
  }

  return normalizeStatus(
    order?.orderStatus || "processing"
  );
};

const getImage = (item) =>
  item?.mainImage ||
  item?.image ||
  item?.product?.images?.[0] ||
  "/images/placeholder-400.png";

const isBundle = (item) =>
  Array.isArray(item?.bundleProducts) &&
  item.bundleProducts.length > 0 &&
  (!!item?.bundleId ||
    !!item?.customBundle ||
    !!item?.customBundleId ||
    item?.bundleProducts?.length > 0);

const getItemSize = (item) =>
  item?.variant ||
  item?.size ||
  "OS";

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

const STEP_ICONS = {
  placed: Package,
  confirmed: CheckCircle2,
  shipped: Truck,
  delivered: ShoppingBag,
};

const CHIP = "ed-mono bg-[var(--ed-sand)] px-2.5 py-1 text-[11px] font-bold";

function ProgressTimeline({ order, currentStatus }) {
  const displayIndex = getDisplayIndex(currentStatus);

  if (currentStatus === "cancelled" || currentStatus === "canceled") {
    return null;
  }

  const steps = DISPLAY_STEPS.map((step, index) => {
    // First history entry that belongs to this step
    // (history indexes don't line up with the 4 display steps).
    const historyItem = Array.isArray(order?.statusHistory)
      ? order.statusHistory.find(
          (entry) =>
            !isAfterSalesStatus(entry?.status) &&
            getDisplayIndex(entry?.status) === index
        )
      : null;

    return {
      key: step.key,
      title: step.title,
      icon: STEP_ICONS[step.key],
      meta: historyItem?.updatedAt
        ? formatDate(historyItem.updatedAt)
        : index === 0
          ? formatDate(order?.createdAt)
          : "—",
    };
  });

  return (
    <div className="mt-10">
      <Stepper steps={steps} current={displayIndex} />
    </div>
  );
}

function StatusCard({ order, currentStatus, onTrack }) {
  const delivered = currentStatus === "delivered";
  const cancelled = currentStatus === "cancelled" || currentStatus === "canceled";
  const outForDelivery = currentStatus === "out for delivery";
  const afterSales = isAfterSalesStatus(currentStatus);

  const statusLabel = currentStatus.replace(/\b\w/g, (char) => char.toUpperCase());

  const deliveredDate = order?.statusHistory?.find(
    (item) => normalizeStatus(item?.status) === "delivered"
  )?.updatedAt;

  const headline = cancelled
    ? "Cancelled"
    : afterSales
      ? statusLabel
      : delivered
        ? "Delivered"
        : outForDelivery
          ? "Out for delivery"
          : "Order in progress";

  return (
    <motion.section
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, ease: EASE }}
      className="ed-panel-line p-6 sm:p-8"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="ed-eyebrow text-[var(--ed-orange)]">[ STATUS ]</p>
          <div className="mt-2 flex items-center gap-3">
            <h2
              className={`ed-display text-[clamp(32px,3.6vw,52px)] ${
                cancelled ? "text-[#C42A1F]" : "text-[var(--ed-brown)]"
              }`}
            >
              {headline}
            </h2>
            {delivered && (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white">
                <Check className="h-4 w-4" />
              </span>
            )}
          </div>

          <p className="ed-mono ed-muted mt-3 max-w-xl text-[12px] leading-[1.7]">
            {delivered
              ? deliveredDate
                ? `Your order was delivered on ${formatDate(deliveredDate)}.`
                : "Your order has been delivered."
              : cancelled
                ? "This order has been cancelled."
                : afterSales
                  ? "Your request is being handled by our team. We'll update you."
                  : order?.estimatedDelivery
                    ? `Estimated delivery: ${formatDate(order.estimatedDelivery)}.`
                    : "Your order is moving through our delivery network. We'll update you."}
          </p>
        </div>

        <button
          type="button"
          onClick={onTrack}
          className="ed-btn h-12 shrink-0 self-start px-7"
        >
          <Navigation className="h-4 w-4" />
          Track order
        </button>
      </div>

      <ProgressTimeline order={order} currentStatus={currentStatus} />
    </motion.section>
  );
}

function AddressCard({ address }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, ease: EASE }}
      className="ed-panel-line p-6 sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white">
          <MapPin className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="ed-display text-[26px]">Delivery address</h2>

          <p className="ed-mono mt-3 text-[13px] font-bold">
            {[address?.firstName, address?.lastName].filter(Boolean).join(" ") || "—"}
          </p>

          <p className="ed-mono ed-muted mt-1 text-[12px] leading-[1.7]">{address?.address || "Address not available"}</p>

          <p className="ed-mono ed-muted text-[12px] leading-[1.7]">
            {[address?.apartment, address?.city, address?.state, address?.pincode || address?.zip, address?.country]
              .filter(Boolean)
              .join(", ")}
          </p>

          {address?.phone && <p className="ed-mono mt-2 text-[12px] font-bold">{address.phone}</p>}
        </div>
      </div>
    </motion.section>
  );
}

function BundleItems({ products }) {
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="overflow-hidden"
    >
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {products.map((sub, index) => (
          <div
            key={sub?._id || sub?.productId || index}
            className="flex items-center gap-3 bg-[var(--ed-sand)] p-2.5"
          >
            <img
              src={getImage(sub)}
              alt={sub?.title || "Product"}
              className="ed-tint h-16 w-12 shrink-0 bg-[var(--ed-tan)] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="ed-mono line-clamp-2 text-[11px] font-bold leading-snug">
                {sub?.title || sub?.product?.title || "Product"}
              </p>
              <p className="ed-eyebrow ed-muted mt-1 !font-normal">
                Qty {sub?.quantity || 1}
              </p>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function OrderItem({ item, index, expanded, onToggle, onReturn }) {
  const bundle = isBundle(item);

  const paidPrice = Number(item?.total || item?.price || 0);
  const quantity = Number(item?.quantity || 1);

  const originalPrice = bundle
    ? Number(item?.price || paidPrice)
    : Number(item?.price || paidPrice) * quantity;

  const hasDiscount = originalPrice > paidPrice;
  const discountAmount = Math.max(originalPrice - paidPrice, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -6% 0px" }}
      transition={{ duration: 0.7, ease: EASE, delay: Math.min(index, 4) * 0.06 }}
      className="ed-panel-line p-4 transition-colors hover:border-[var(--ed-brown)] sm:p-5"
    >
      <div className="flex gap-4 sm:gap-5">
        <img
          src={getImage(item)}
          alt={item?.title || "Product"}
          className="ed-cut-tr ed-tint h-32 w-24 shrink-0 bg-[var(--ed-tan)] object-cover sm:h-40 sm:w-32"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              {bundle && (
                <span className="ed-mono inline-flex bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-cream)]">
                  Bundle ({item.bundleProducts.length} items)
                </span>
              )}

              <h3 className="ed-display mt-1.5 line-clamp-2 text-[clamp(18px,1.8vw,24px)] !leading-[1.05]">
                {item?.title || "ENDPOINT Product"}
              </h3>

              <div className="mt-3 flex flex-wrap gap-2">
                {!bundle && <span className={CHIP}>Size {getItemSize(item)}</span>}
                {!bundle && item?.color && <span className={CHIP}>{item.color}</span>}
                {bundle && <span className={CHIP}>{item.bundleProducts.length} items</span>}
                <span className={CHIP}>Qty {quantity}</span>
              </div>
            </div>

            <div className="shrink-0 sm:text-right">
              {hasDiscount && <p className="ed-mono ed-muted text-[11px] line-through">{formatPrice(originalPrice)}</p>}
              <p className="ed-display text-[26px]">{formatPrice(paidPrice)}</p>
              {hasDiscount && (
                <p className="ed-mono mt-1 text-[11px] font-bold text-[#C42A1F]">You save {formatPrice(discountAmount)}</p>
              )}
              {item?.status && (
                <p className="ed-mono ed-muted mt-1 text-[11px] capitalize">{item.status}</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            {bundle ? (
              <button
                type="button"
                onClick={onToggle}
                aria-expanded={expanded}
                className="ed-mono flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.02em] transition hover:text-[var(--ed-orange)]"
              >
                <Package className="h-4 w-4" />
                {expanded ? "Hide bundle items" : `View ${item.bundleProducts.length} bundle items`}
                <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>
            ) : onReturn ? (
              <button
                type="button"
                onClick={onReturn}
                className="ed-btn-line h-10 gap-2 px-5 text-[11px]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Return / Exchange
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {bundle && expanded && <BundleItems products={item.bundleProducts} />}
      </AnimatePresence>
    </motion.div>
  );
}

function OrderItems({ items, onReturn }) {
  const [expandedBundle, setExpandedBundle] = useState(null);

  return (
    <section>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <p className="ed-eyebrow mb-2 text-[var(--ed-orange)]">[ ORDER CONTENTS ]</p>
          <h2 className="ed-display text-[clamp(32px,3.6vw,56px)]">
            Your items
          </h2>
        </div>
        <span className="ed-mono flex h-10 min-w-10 items-center justify-center rounded-full bg-[var(--ed-orange)] px-3 text-sm font-bold text-white">
          {items.length}
        </span>
      </div>

      <div className="space-y-4">
        {items.map((item, index) => (
          <OrderItem
            key={item?._id || item?.productId || index}
            item={item}
            index={index}
            onReturn={onReturn}
            expanded={expandedBundle === index}
            onToggle={() => setExpandedBundle((current) => (current === index ? null : index))}
          />
        ))}
      </div>
    </section>
  );
}

// Dark summary: prices, total and the order actions. Pinned next to the items on desktop.
function OrderSummary({ order, itemCount, canCancel, canReturn, onCancel, onReturn }) {
  const discount = Number(order?.discountAmount || 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, ease: EASE }}
      className="ed-cut-p-tr overflow-hidden bg-[var(--ed-brown)] p-7 text-[var(--ed-cream)] md:p-8 lg:sticky lg:top-[112px] lg:max-h-[calc(100svh-132px)] lg:overflow-y-auto lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden"
    >
      <p className="ed-eyebrow text-[var(--ed-orange)]">[ ORDER SUMMARY ]</p>

      <div className="ed-mono mt-6 space-y-4 text-[13px]">
        <div className="flex justify-between gap-4">
          <span className="opacity-70">Price ({itemCount} {itemCount === 1 ? "item" : "items"})</span>
          <span className="font-semibold">{formatPrice(order?.subtotal)}</span>
        </div>

        {discount > 0 && (
          <div className="flex justify-between gap-4">
            <span className="opacity-70">Discount</span>
            <span className="font-semibold">-{formatPrice(discount)}</span>
          </div>
        )}

        <div className="flex justify-between gap-4">
          <span className="opacity-70">Shipping</span>
          <span className="font-semibold">
            {Number(order?.shippingFee || 0) > 0 ? formatPrice(order.shippingFee) : "Free"}
          </span>
        </div>

        {Number(order?.taxAmount || 0) > 0 && (
          <div className="flex justify-between gap-4">
            <span className="opacity-70">Tax</span>
            <span className="font-semibold">{formatPrice(order.taxAmount)}</span>
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="ed-eyebrow opacity-70">Total</p>
            <p className="ed-mono mt-1 text-[11px] opacity-60">
              {order?.paymentMethod === "cod" ? "Cash on delivery" : "Paid via online payment"}
            </p>
          </div>
          <p className="ed-display text-[44px] text-[var(--ed-orange)]">
            {formatPrice(order?.total ?? order?.grandTotal)}
          </p>
        </div>

        <p className="ed-mono mt-4 inline-flex bg-[color-mix(in_srgb,var(--ed-cream)_12%,transparent)] px-3 py-1.5 text-[11px] font-bold uppercase">
          Payment: {order?.paymentStatus || "Pending"}
        </p>
      </div>

      {(canCancel || canReturn) && (
        <div className="mt-7 hidden gap-3 lg:grid">
          {canReturn && (
            <button
              type="button"
              onClick={onReturn}
              className="ed-btn h-14 gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Return / Exchange
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="ed-btn-line h-14 gap-2 !border-[var(--ed-cream)] !text-[var(--ed-cream)] hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)]"
            >
              <XCircle className="h-4 w-4" />
              Cancel order
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}

function SupportCard({ onContact }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8, ease: EASE }}
      className="ed-panel ed-cut-br flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-brown)] text-[var(--ed-cream)]">
        <Headphones className="h-5 w-5" />
      </span>

      <div className="flex-1">
        <h2 className="ed-display text-[26px]">Need help?</h2>
        <p className="ed-mono ed-muted mt-1 max-w-xl text-[12px] leading-[1.7]">
          If you have any issues with your order, our support team is here to help.
        </p>
      </div>

      <button
        type="button"
        onClick={onContact}
        className="ed-btn-dark h-12 shrink-0 px-7"
      >
        Contact support
      </button>
    </motion.section>
  );
}

function BenefitsCard() {
  const benefits = [
    { icon: Truck, title: "Free shipping", text: "On all orders" },
    { icon: RefreshCw, title: "Easy returns", text: "Raise a request from here" },
    { icon: ShieldCheck, title: "Secure payment", text: "100% secure checkout" },
    { icon: Headphones, title: "Support", text: "Mon–Fri, 10 am – 7 pm" },
  ];

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {benefits.map(({ icon: Icon, title, text }, i) => (
        <motion.div
          key={title}
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: EASE, delay: i * 0.07 }}
          className="ed-panel-line flex items-center gap-4 px-5 py-4"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--ed-sand)] text-[var(--ed-orange)]">
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </span>
          <div>
            <p className="ed-display text-[17px]">{title}</p>
            <p className="ed-mono ed-muted mt-0.5 text-[11px]">{text}</p>
          </div>
        </motion.div>
      ))}
    </section>
  );
}

function CancelModal({ open, loading, onClose, onConfirm }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[99999] flex items-end justify-center bg-[color-mix(in_srgb,var(--ed-brown)_60%,transparent)] backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Cancel order"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-md bg-[var(--ed-cream)] p-6 text-[var(--ed-brown)] sm:p-8"
          >
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center border ed-hair transition hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="ed-display pr-12 text-[34px]">Cancel order?</h2>

            <p className="ed-mono ed-muted mt-3 text-[12px] leading-[1.7]">
              Are you sure you want to cancel this order? This action may not be reversible once confirmed.
            </p>

            <div className="mt-7 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onClose}
                className="ed-btn-line h-14 px-4"
              >
                Keep order
              </button>

              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className="ed-btn h-14 px-4"
              >
                {loading ? "Cancelling..." : "Cancel order"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function OrderDetails() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { orderNumber } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Guests need the order email too (backend checks orderNumber + email + guest id).
  const orderEmail = (
    searchParams.get("email") ||
    location.state?.email ||
    ""
  ).trim();

  const decodedOrderNumber =
    decodeURIComponent(
      orderNumber || ""
    );

  const {
    data: orderResponse,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useTrackOrderQuery(
    {
      orderNumber:
        decodedOrderNumber,
      ...(orderEmail
        ? { email: orderEmail }
        : {}),
    },
    {
      // Signed-in users: order number is enough (Bearer token).
      // Guests: backend also needs the order email.
      skip:
        !decodedOrderNumber ||
        authLoading ||
        (!user && !orderEmail),
    }
  );

  const [
    cancelOrder,
    {
      isLoading: isCancelling,
    },
  ] = useCancelOrderMutation();

  const [cancelModalOpen, setCancelModalOpen] =
    useState(false);

  const order =
    orderResponse?.order ||
    orderResponse ||
    null;

  const items = Array.isArray(
    order?.items
  )
    ? order.items
    : [];

  const currentStatus =
    getCurrentStatus(order);

  // Backend only cancels orders that are still pending/confirmed.
  const canCancel = [
    "pending",
    "confirmed",
  ].includes(order?.orderStatus);

  // Backend only accepts returns for delivered orders.
  const canReturn =
    currentStatus === "delivered";

  const goToReturn = () =>
    navigate(
      `/return?orderNumber=${encodeURIComponent(
        order?.orderNumber || ""
      )}`
    );

  const goToTrack = () => {
    const params = new URLSearchParams({
      orderNumber:
        order?.orderNumber || "",
    });

    if (orderEmail) {
      params.set("email", orderEmail);
    }

    navigate(
      `/trackorder?${params.toString()}`
    );
  };

  const itemCount = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total +
          Number(item?.quantity || 1),
        0
      ),
    [items]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        order?.orderNumber || ""
      );

      toast.success(
        "Order ID copied"
      );
    } catch {
      toast.error(
        "Unable to copy order ID"
      );
    }
  };

  const handleCancel = async () => {
    if (!order?._id) return;

    try {
      const result = await cancelOrder(
        order._id
      ).unwrap();

      setCancelModalOpen(false);

      await refetch();

      toast.success(
        result?.message ||
          "Order cancelled"
      );
    } catch (error) {
      toast.error(
        errorMessage(
          error,
          "Unable to cancel order"
        )
      );
    }
  };

  // Guest without the order email: send them to the lookup form.
  if (
    !authLoading &&
    !user &&
    !orderEmail &&
    decodedOrderNumber
  ) {
    return (
      <Navigate
        replace
        to={`/trackorder?orderNumber=${encodeURIComponent(
          decodedOrderNumber
        )}`}
      />
    );
  }

  if (authLoading || isLoading || isFetching) {
    return (
      <main className="min-h-screen text-[var(--ed-brown)]">
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center bg-[var(--ed-sand)] text-[var(--ed-orange)]">
              <Package className="h-6 w-6 animate-pulse" />
            </div>

            <p className="ed-eyebrow ed-muted mt-5">
              Loading order...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-screen text-[var(--ed-brown)]">
        <section className="mx-auto flex min-h-[60vh] max-w-[1500px] flex-col justify-center px-5 py-16 md:px-10">
          <p className="ed-eyebrow mb-5 text-[var(--ed-orange)]">[ ORDER DETAILS ]</p>
          <SplitHeading
            lines={["Order", "not found"]}
            className="ed-display text-[clamp(48px,9vw,140px)] text-[var(--ed-brown)]"
          />
          <motion.p {...rise(3)} className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
            We couldn't load this order.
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

  const hasActions = canCancel || canReturn;

  return (
    <>
      <main className="min-h-screen text-[var(--ed-brown)]">
        <div className={`mx-auto max-w-[1500px] px-5 pt-6 md:px-10 md:pt-10 ${hasActions ? "pb-28 lg:pb-20" : "pb-20"}`}>
          {/* HEADER */}
          <header className="flex flex-col gap-6 border-b ed-hair pb-8 sm:flex-row sm:items-end sm:justify-between md:pb-10">
            <div className="min-w-0">
              <div className="mb-5 flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Go back"
                  onClick={() => navigate(-1)}
                  className="flex h-10 w-10 items-center justify-center border border-[var(--ed-brown)] transition hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <p className="ed-eyebrow text-[var(--ed-orange)]">[ ORDER DETAILS ]</p>
              </div>

              <SplitHeading
                as="h1"
                lines={[`#${order.orderNumber}`]}
                className="ed-display break-all text-[clamp(36px,6.5vw,104px)] text-[var(--ed-brown)]"
              />

              <motion.div {...rise(3)} className="mt-5 flex flex-wrap items-center gap-3">
                <span className="ed-mono ed-muted text-[12px]">Placed on {formatDate(order.createdAt, true)}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="ed-btn-line h-9 gap-2 px-4 text-[11px]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy order ID
                </button>
              </motion.div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/contact")}
              className="group ed-mono flex shrink-0 items-center gap-2 self-start text-[13px] font-bold uppercase tracking-[0.02em] transition-colors hover:text-[var(--ed-orange)] sm:self-auto"
            >
              <Headphones className="h-4 w-4" />
              <span className="border-b-2 border-[var(--ed-orange)] pb-1">Support</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </header>

          <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-14">
            {/* LEFT */}
            <div className="min-w-0 space-y-8">
              <StatusCard order={order} currentStatus={currentStatus} onTrack={goToTrack} />

              <OrderItems items={items} onReturn={canReturn ? goToReturn : undefined} />

              <AddressCard address={order.shippingAddress} />

              <SupportCard onContact={() => navigate("/contact")} />

              <BenefitsCard />
            </div>

            {/* RIGHT: summary stays in view while you read the items */}
            <aside className="lg:self-stretch">
              <OrderSummary
                order={order}
                itemCount={itemCount}
                canCancel={canCancel}
                canReturn={canReturn}
                onCancel={() => setCancelModalOpen(true)}
                onReturn={goToReturn}
              />
            </aside>
          </div>
        </div>
      </main>

      {/* PHONE: order actions */}
      {hasActions && (
        <div className="fixed inset-x-0 bottom-0 z-[9000] border-t ed-hair bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-[600px] gap-3">
            {canCancel && (
              <button
                type="button"
                onClick={() => setCancelModalOpen(true)}
                className="ed-btn h-12 flex-1 gap-2 px-4"
              >
                <XCircle className="h-4 w-4" />
                Cancel order
              </button>
            )}
            {canReturn && (
              <button
                type="button"
                onClick={goToReturn}
                className="ed-btn-line h-12 flex-1 gap-2 px-4"
              >
                <RefreshCw className="h-4 w-4" />
                Return / Exchange
              </button>
            )}
          </div>
        </div>
      )}

      <CancelModal
        open={cancelModalOpen}
        loading={isCancelling}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={handleCancel}
      />
    </>
  );
}
