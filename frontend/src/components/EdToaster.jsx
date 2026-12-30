// Storefront toasts (react-hot-toast) in the editorial theme: brown card with an angled corner, a square icon that
// pops in, mono text, a close button and an orange timer line that runs down while the toast is on screen.
// Admin keeps the plain toaster (see App.jsx). Every existing toast.success / error / loading / toast(...) call works
// unchanged; this only changes how they look and move.

import { Toaster, resolveValue, toast } from "react-hot-toast";
import { motion } from "framer-motion";
import { Check, Info, X } from "lucide-react";

const EASE = [0.16, 1, 0.3, 1];
const CUT = "polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 0 100%)";

const DEFAULT_MS = { success: 3000, error: 4500, blank: 3200, custom: 3200 };

function Spinner() {
  return (
    <span className="block h-4 w-4 animate-spin rounded-full border-2 border-[var(--ed-brown)] border-t-transparent" />
  );
}

function ToastCard({ t }) {
  const type = t.type;
  const loading = type === "loading";
  const ms = t.duration && Number.isFinite(t.duration) ? t.duration : DEFAULT_MS[type] || 3200;

  const tone =
    type === "success"
      ? "bg-[var(--ed-orange)] text-white"
      : type === "error"
        ? "bg-[#C42A1F] text-white"
        : "bg-[var(--ed-cream)] text-[var(--ed-brown)]";

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 48, scale: 0.94 }}
      animate={t.visible ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.96 }}
      transition={{ duration: 0.55, ease: EASE }}
      style={{ clipPath: CUT }}
      className="ed-toast group relative flex w-[min(92vw,420px)] items-center gap-3 overflow-hidden bg-[var(--ed-brown)] py-3 pl-3 pr-12 text-[var(--ed-cream)] shadow-2xl"
    >
      <motion.span
        initial={{ scale: 0, rotate: -90 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.12 }}
        className={`flex h-9 w-9 shrink-0 items-center justify-center ${tone}`}
      >
        {t.icon ? (
          <span className="text-[16px] leading-none">{t.icon}</span>
        ) : loading ? (
          <Spinner />
        ) : type === "success" ? (
          <Check size={18} strokeWidth={3} />
        ) : type === "error" ? (
          <X size={18} strokeWidth={3} />
        ) : (
          <Info size={18} strokeWidth={2.5} />
        )}
      </motion.span>

      <div className="ed-mono min-w-0 flex-1 text-[12px] font-bold leading-[1.55]">{resolveValue(t.message, t)}</div>

      {!loading && (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => toast.dismiss(t.id)}
          className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center text-[var(--ed-cream)] opacity-60 transition hover:text-[var(--ed-orange)] hover:opacity-100"
        >
          <X size={15} />
        </button>
      )}

      {/* timer line */}
      {!loading && (
        <span
          key={t.id}
          className="ed-toast-bar absolute inset-x-0 bottom-0 h-[3px] origin-left bg-[var(--ed-orange)]"
          style={{ animation: `ed-toast-timer ${ms}ms linear forwards` }}
        />
      )}
    </motion.div>
  );
}

export default function EdToaster() {
  return (
    <Toaster
      position="bottom-center"
      containerStyle={{
        bottom: "80px",
        zIndex: 100001, // above every modal (the quick view / bundle modals are z-99999)
      }}
      gutter={10}
    >
      {(t) => <ToastCard t={t} />}
    </Toaster>
  );
}
