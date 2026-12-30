// Shared pieces for the profile page (helpers, modal, badges, form fields).
// The helper functions are the same as before; only the look changed.

import { useEffect, useId, useState } from "react";
import { motion } from "framer-motion";
import { Phone } from "lucide-react";

import { SplitHeading } from "@/components/home/Reveal";

export const EASE = [0.16, 1, 0.3, 1];

export const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

/* =====================================================
   HELPERS
===================================================== */

export const formatCurrency = (value) => {
  const amount = Number(value) || 0;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatShortDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const getAvatar = (user) => {
  if (user?.avatar) return user.avatar;

  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.name || "User"
  )}&background=3a1a0b&color=f6f2ea&size=256`;
};

// Same rule as the backend (routes/user.js): optional +, then 8-20 of digits, space, ( ) -.
export const PHONE_PATTERN = /^\+?[0-9 ()-]{8,20}$/;

export const getOrderStatus = (order) =>
  String(order?.orderStatus || order?.status || "pending").toLowerCase();

export const getOrderNumber = (order) => order?.orderNumber || order?._id || order?.id || "—";

export const getProductImage = (item) => item?.mainImage || item?.image || item?.images?.[0] || "";

export const getProductPublicId = (item) => item?.publicId || item?.product?.publicId || null;

export const getBundleId = (item) => item?.publicId || item?.bundle?.publicId || item?.bundle?.id || null;

/** true on screens 1024px and wider (the profile shows a side rail there, tabs on top elsewhere). */
export function useIsDesktop() {
  const query = "(min-width: 1024px)";
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return matches;
}

/* =====================================================
   MODAL
===================================================== */

export function Modal({ children, onClose, className = "" }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    // The page behind does not scroll while a dialog is open.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[99999] flex items-end justify-center sm:items-center sm:p-4">
      <motion.button
        type="button"
        aria-label="Close"
        className="absolute inset-0 cursor-default bg-[color-mix(in_srgb,var(--ed-brown)_60%,transparent)] backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={onClose}
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        data-lenis-prevent
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.45, ease: EASE }}
        className={`ed-mono relative z-10 max-h-[94vh] w-full overflow-y-auto rounded-none border-t-4 border-[var(--ed-orange)] bg-[var(--ed-cream)] text-[var(--ed-brown)] shadow-2xl ${className}`}
      >
        {children}
      </motion.div>
    </div>
  );
}

/** Small square close button used in the dialog headers. */
export const closeBtnClass =
  "flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--ed-brown)] text-[var(--ed-brown)] transition-colors hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)] disabled:opacity-50";

/* =====================================================
   STATUS BADGE (sand / tan / brown, muted red only for problems)
===================================================== */

const PENDING = "bg-[var(--ed-sand)] text-[var(--ed-brown)]";
const DONE = "bg-[var(--ed-brown)] text-[var(--ed-cream)]";
const PROBLEM = "bg-transparent text-[#C42A1F] ring-1 ring-[#C42A1F]/40";

const STATUS = {
  pending: ["Pending", PENDING],
  confirmed: ["Confirmed", PENDING],
  processing: ["Processing", PENDING],
  shipped: ["Shipped", "bg-[var(--ed-tan)] text-[var(--ed-brown)]"],
  delivered: ["Delivered", DONE],
  fulfilled: ["Fulfilled", DONE],
  completed: ["Completed", DONE],
  cancelled: ["Cancelled", PROBLEM],
  canceled: ["Cancelled", PROBLEM],
  failed: ["Failed", PROBLEM],
};

export function StatusBadge({ status }) {
  const normalized = String(status || "pending").toLowerCase();

  const [label, className] = STATUS[normalized] || [
    normalized.charAt(0).toUpperCase() + normalized.slice(1),
    PENDING,
  ];

  return (
    <span
      className={`ed-mono inline-flex items-center gap-1.5 rounded-none px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.04em] ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

/* =====================================================
   TAB HEADER
===================================================== */

export function TabHeader({ eyebrow, title, description, children }) {
  return (
    <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="ed-eyebrow mb-3 text-[var(--ed-orange)]">[ {eyebrow} ]</p>
        <SplitHeading
          as="h2"
          lines={[title]}
          className="ed-display text-[clamp(30px,4.4vw,60px)] text-[var(--ed-brown)]"
        />
        {description && <p className="ed-mono ed-muted mt-3 max-w-md text-[12px] leading-[1.7]">{description}</p>}
      </div>

      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/* =====================================================
   FORM FIELDS
   The storefront resets every text input / textarea / select with !important (no border, transparent
   background, fixed padding), so the box is drawn on an .ed-field wrapper and the control inside stays plain.
===================================================== */

const labelClass = "ed-mono mb-2 block text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ed-brown)]";

export function Input({
  label,
  value,
  onChange,
  placeholder,
  disabled = false,
  readOnly = false,
  inputMode,
  maxLength,
}) {
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>

      <div className={`ed-field flex h-12 items-center px-1 ${disabled ? "!bg-[var(--ed-sand)]" : ""}`}>
        <input
          id={id}
          value={value}
          onChange={onChange}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          inputMode={inputMode}
          maxLength={maxLength}
          className={`h-full w-full min-w-0 ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
        />
      </div>
    </div>
  );
}

export function TextArea({ label, value, onChange, placeholder, rows = 3 }) {
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>

      <div className="ed-field px-1 py-1">
        <textarea
          id={id}
          value={value}
          onChange={onChange}
          rows={rows}
          placeholder={placeholder}
          className="w-full resize-none"
        />
      </div>
    </div>
  );
}

/** A native <select> inside a drawn box (with our own arrow). */
export function SelectBox({ value, onChange, label, children, className = "" }) {
  return (
    <div className={`ed-field relative flex h-12 items-center pr-9 ${className}`}>
      <select
        value={value}
        onChange={onChange}
        aria-label={label}
        className="h-full w-full cursor-pointer font-bold uppercase"
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-4 h-4 w-4 text-[var(--ed-brown)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}

/* =====================================================
   SMALL COMPONENTS
===================================================== */

export function AccountInfo({ label, value }) {
  return (
    <div className="ed-panel p-4">
      <p className="ed-eyebrow ed-muted">{label}</p>
      <p className="ed-mono mt-1.5 text-[13px] font-bold text-[var(--ed-brown)]">{value}</p>
    </div>
  );
}

export function InfoCard({ icon, title, children }) {
  return (
    <div className="ed-panel-line p-5">
      <div className="ed-eyebrow mb-4 flex items-center gap-2 text-[var(--ed-orange)]">
        {icon}
        {title}
      </div>

      {children}
    </div>
  );
}

export function SummaryRow({ label, value, strong = false }) {
  return (
    <div
      className={`ed-mono flex items-center justify-between gap-4 ${
        strong ? "text-[14px] font-bold text-[var(--ed-brown)]" : ""
      }`}
    >
      <span className={strong ? "text-[var(--ed-brown)]" : "ed-muted"}>{label}</span>

      <span>{value}</span>
    </div>
  );
}

export function AddressDisplay({ address }) {
  if (!address) {
    return <p className="ed-mono ed-muted text-[12px]">No shipping address available.</p>;
  }

  return (
    <div className="ed-mono ed-muted text-[12px] leading-[1.7]">
      <p className="font-bold text-[var(--ed-brown)]">
        {address.firstName || address.name || ""} {address.lastName || ""}
      </p>

      <p>{address.address || ""}</p>

      {address.apartment && <p>{address.apartment}</p>}

      <p>
        {address.city || ""}
        {address.city && address.state ? ", " : ""}
        {address.state || ""}
        {address.zip ? ` - ${address.zip}` : ""}
      </p>

      {address.country && <p>{address.country}</p>}

      {address.phone && (
        <p className="mt-2 flex items-center gap-2">
          <Phone size={13} />
          {address.phone}
        </p>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="ed-panel ed-cut-p-tr relative flex min-h-[320px] flex-col items-start justify-center px-6 py-12 sm:px-12">
      <div className="flex h-12 w-12 items-center justify-center bg-[var(--ed-brown)] text-[var(--ed-cream)]">{icon}</div>

      <h3 className="ed-display mt-6 text-[clamp(30px,4.4vw,60px)] text-[var(--ed-brown)]">{title}</h3>

      <p className="ed-mono ed-muted mt-3 max-w-md text-[12px] leading-[1.7]">{description}</p>

      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
