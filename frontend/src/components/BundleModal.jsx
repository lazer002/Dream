// Bundle size picker, shared by the Home and Collections pages.
// Same props and rules as before (sold-out products block the bundle, sizes are kept by the page).
// Look: a side drawer on desktop / bottom sheet on phones. The bundle's items are numbered steps;
// pick a size for one item and the next one opens.

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ShoppingBag, X } from "lucide-react";

import { useGetProductsByIdsQuery } from "@/store/api";
import BundleSteps from "@/components/collections/BundleSteps";

const EASE = [0.16, 1, 0.3, 1];

const fmt = (v) => Number(v || 0).toLocaleString("en-IN");

// Active size names of a product (sizes can be plain strings or { name, active }).
const sizeNames = (product) =>
  (Array.isArray(product?.sizes) ? product.sizes : [])
    .filter((size) => typeof size === "string" || size?.active !== false)
    .map((size) => (typeof size === "string" ? size : size?.name))
    .filter(Boolean);

// Stock per size, in the shape the server uses: inventory = { stock: { S: 2, M: 0 }, trackInventory, allowBackorder }.
// (A plain { S: 2 } map is understood too.) null = stock not known yet.
const stockMap = (product) => {
  const inv = product?.inventory;
  if (!inv || typeof inv !== "object") return null;
  return inv.stock && typeof inv.stock === "object" ? inv.stock : inv;
};

// Products that are not tracked, or may be back-ordered, are never "sold out" (same rule as the server).
const isUntracked = (product) =>
  product?.inventory?.trackInventory === false || product?.inventory?.allowBackorder === true;

const stockOf = (product, name) => {
  const map = stockMap(product);
  if (!map || isUntracked(product)) return Infinity;
  return Number(map[name] ?? 0);
};

const isSoldOut = (product, name) => stockOf(product, name) <= 0;

const productSoldOut = (product) => {
  if (product?.isOutOfStock === true) return true; // kept up to date by the backend
  const names = sizeNames(product);
  return names.length === 0 || names.every((name) => isSoldOut(product, name));
};

const useIsDesktop = () => {
  const [desktop, setDesktop] = useState(
    typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const onChange = (e) => setDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return desktop;
};

export default function BundleModal({
  open,
  onOpenChange,
  bundle,
  sizes,
  onSizeChange,
  onAdd,
  onViewDetails,
  adding = false,
}) {
  const desktop = useIsDesktop();
  const bundleProducts = bundle?.products || [];

  // The bundle API sends each product's sizes but not its stock, so fetch the real stock when the popup
  // opens. Without it every size would look available and the server would refuse the add.
  const stockIds = useMemo(
    () => bundleProducts.map((p) => String(p.publicId || "")).filter(Boolean),
    [bundle] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const { data: stockData, isFetching: stockLoading } = useGetProductsByIdsQuery(stockIds, {
    skip: !open || stockIds.length === 0,
  });

  const products = useMemo(() => {
    const byId = new Map((stockData?.items || []).map((p) => [String(p.publicId), p.inventory]));
    return bundleProducts.map((p) => (p.inventory ? p : { ...p, inventory: byId.get(String(p.publicId)) ?? p.inventory }));
  }, [bundleProducts, stockData]);

  // A bundle is sold as a whole: one sold-out product blocks it.
  const blocked = products.find(productSoldOut) || null;

  const chosen = products.filter((p) => sizes?.[p._id]).length;

  const price = Number(bundle?.price || bundle?.bundlePrice || 0);
  const oldPrice = Number(bundle?.oldPrice) > price ? Number(bundle.oldPrice) : 0;
  const off = oldPrice ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;

  // Escape closes; the page behind does not scroll.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onOpenChange(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onOpenChange]);

  if (typeof document === "undefined") return null;

  const panelMotion = desktop
    ? { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } }
    : { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } };

  return createPortal(
    <AnimatePresence>
      {open && bundle && (
        <div className="fixed inset-0 z-[99999]">
          <motion.button
            type="button"
            aria-label="Close"
            onClick={() => onOpenChange(false)}
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--ed-brown)_60%,transparent)] backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Choose sizes for this bundle"
            {...panelMotion}
            transition={{ duration: 0.55, ease: EASE }}
            className="absolute inset-x-0 bottom-0 flex max-h-[92vh] flex-col overflow-hidden bg-[var(--ed-cream)] text-[var(--ed-brown)] shadow-2xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[520px]"
          >
            {/* HEADER */}
            <div className="relative shrink-0 overflow-hidden bg-[var(--ed-brown)] px-6 pb-6 pt-6 text-[var(--ed-cream)] sm:px-8 sm:pb-8 sm:pt-8">
              <button
                type="button"
                aria-label="Close"
                onClick={() => onOpenChange(false)}
                className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center bg-[var(--ed-orange)] text-white transition hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)]"
              >
                <X className="h-5 w-5" />
              </button>

              <p className="ed-eyebrow text-[var(--ed-orange)]">[ Complete the look ]</p>

              <h2 className="ed-display mt-2 pr-14 text-[clamp(34px,4.4vw,52px)]">
                {bundle?.title}
              </h2>

              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="flex -space-x-3">
                  {products.slice(0, 5).map((p, i) => (
                    <img
                      key={p._id || i}
                      src={p.images?.[0] || "/images/placeholder.png"}
                      alt=""
                      className="h-12 w-12 rounded-full border-2 border-[var(--ed-brown)] bg-[var(--ed-tan)] object-cover"
                    />
                  ))}
                </div>

                <div className="text-right">
                  <p className="ed-mono text-2xl font-bold leading-none">₹{fmt(price)}</p>
                  {oldPrice > 0 && (
                    <p className="ed-mono mt-1.5 text-[11px] text-[color-mix(in_srgb,var(--ed-cream)_70%,transparent)]">
                      <span className="line-through">₹{fmt(oldPrice)}</span>
                      {off > 0 && <span className="ml-2 font-bold text-[var(--ed-orange)]">Save {off}%</span>}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* STEPS */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5" data-lenis-prevent>
              <BundleSteps
                products={products}
                sizes={sizes}
                onSizeChange={onSizeChange}
                getSizeNames={(p) => sizeNames(p)}
                getStock={stockOf}
                isProductSoldOut={productSoldOut}
                waiting={(p) => stockLoading && !p.inventory}
                resetKey={open ? `${bundle?.publicId || bundle?._id}-open` : "closed"}
              />

              <button
                type="button"
                onClick={() => bundle?.publicId && onViewDetails?.(bundle)}
                className="ed-mono mt-5 flex w-full items-center justify-center text-[12px] font-bold uppercase underline underline-offset-4 transition hover:text-[var(--ed-orange)]"
              >
                View full bundle →
              </button>
            </div>

            {/* FOOTER */}
            <div className="shrink-0 border-t ed-hair bg-[var(--ed-cream)] px-5 py-4 sm:px-7 sm:py-5">
              <AnimatePresence initial={false}>
                {blocked && (
                  <motion.p
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="ed-mono ed-panel mb-3 flex items-start gap-2 overflow-hidden px-4 py-3 text-[12px] font-bold text-[var(--ed-orange)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{blocked.title} is out of stock, so this bundle can&apos;t be added right now.</span>
                  </motion.p>
                )}
              </AnimatePresence>

              <div className="mb-3 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden bg-[var(--ed-tan)]">
                  <motion.div
                    className="h-full bg-[var(--ed-orange)]"
                    initial={false}
                    animate={{ width: products.length ? `${(chosen / products.length) * 100}%` : "0%" }}
                    transition={{ duration: 0.5, ease: EASE }}
                  />
                </div>
                <span className="ed-mono text-[11px] font-bold tabular-nums">
                  {chosen} of {products.length} sizes
                </span>
              </div>

              <button
                type="button"
                onClick={onAdd}
                disabled={adding || !!blocked}
                className="ed-btn !h-14 w-full !gap-2.5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ShoppingBag className="h-4 w-4" />
                {blocked ? "Sold out" : adding ? "Adding..." : `Add to bag · ₹${fmt(price)}`}
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
