// The bundle's pieces as numbered steps. One step is open at a time: pick a size and that step closes
// (it shows the chosen size) and the next piece that still needs a size opens.
// Used by the bundle drawer (BundleModal) and the bundle page (BundlePDP). Stock rules come in as props,
// because the two places read stock from slightly different data.

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";

const EASE = [0.16, 1, 0.3, 1];

const fmt = (v) => Number(v || 0).toLocaleString("en-IN");

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "3XL", "4XL"];
const sizeRank = (name) => {
  const i = SIZE_ORDER.indexOf(String(name).toUpperCase());
  if (i >= 0) return i;
  const n = Number(name);
  return Number.isFinite(n) ? 100 + n : 1000;
};

/**
 * products        the bundle's products
 * sizes           { [productId]: "M" } chosen sizes (kept by the page)
 * onSizeChange    (productId, sizeName) => void
 * getSizeNames    (product) => string[]          active size names
 * getStock        (product, sizeName) => number  Infinity when stock is unknown / not tracked
 * isProductSoldOut(product) => boolean           nothing can be bought of this piece
 * waiting         (product) => boolean           stock is still loading for this piece
 * flashId         product id to open + point at (the page sets it when buy is pressed too early)
 */
export default function BundleSteps({
  products,
  sizes,
  onSizeChange,
  getSizeNames,
  getStock,
  isProductSoldOut,
  waiting = () => false,
  flashId = null,
  resetKey = "",
}) {
  const [active, setActive] = useState(0);

  const firstMissing = () => {
    const i = products.findIndex((p) => !sizes?.[p._id] && !isProductSoldOut(p));
    return i === -1 ? 0 : i;
  };

  // Start on the first piece that needs a size, and again whenever the bundle / popup is reopened.
  useEffect(() => {
    setActive(firstMissing());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  // Pressing buy too early points at the next missing piece: open it.
  useEffect(() => {
    if (!flashId) return;
    const i = products.findIndex((p) => p._id === flashId);
    if (i !== -1) setActive(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flashId]);

  // Keep the open piece fully visible inside the scrolling list (after its panel has expanded).
  useEffect(() => {
    if (active < 0 || !products[active]) return undefined;
    const id = setTimeout(() => {
      document.getElementById(`bundle-row-${products[active]._id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const pickSize = (productId, name, index) => {
    onSizeChange(productId, name);

    // close this step and open the next piece that still needs a size
    setTimeout(() => {
      const next = products.findIndex((p, i) => i !== index && !sizes?.[p._id] && !isProductSoldOut(p));
      setActive(next);
    }, 380);
  };

  return (
    <div className="relative">
      <span className="absolute bottom-6 left-[27px] top-6 w-px bg-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)]" aria-hidden="true" />

      <div className="space-y-2.5">
        {products.map((p, idx) => {
          const isWaiting = waiting(p);
          const soldOut = !isWaiting && isProductSoldOut(p);
          const names = [...getSizeNames(p)].sort((a, b) => sizeRank(a) - sizeRank(b));
          const selected = sizes?.[p._id] ?? "";
          const isOpen = active === idx && !soldOut;
          const pointed = flashId === p._id;

          return (
            <motion.div
              key={p._id || idx}
              id={`bundle-row-${p._id}`}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, ease: EASE, delay: 0.15 + idx * 0.08 }}
              className={`relative border bg-[var(--ed-cream)] transition-all duration-300 ${
                isOpen || pointed ? "border-[var(--ed-brown)]" : "ed-hair"
              } ${pointed ? "ring-2 ring-[var(--ed-orange)]" : ""}`}
            >
              <button
                type="button"
                disabled={soldOut}
                onClick={() => setActive(isOpen ? -1 : idx)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 p-3 text-left disabled:cursor-not-allowed sm:gap-4"
              >
                <span
                  className={`ed-mono relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    selected
                      ? "bg-[var(--ed-orange)] text-white"
                      : "border border-[var(--ed-brown)] bg-[var(--ed-cream)]"
                  }`}
                >
                  {selected ? <Check className="h-4 w-4" /> : String(idx + 1).padStart(2, "0")}
                </span>

                <span className="ed-cut-tr h-16 w-12 shrink-0 overflow-hidden bg-[var(--ed-tan)]">
                  <img
                    src={p.images?.[0] || "/images/placeholder.png"}
                    alt=""
                    className={`ed-tint h-full w-full object-cover ${soldOut ? "opacity-50" : ""}`}
                  />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="ed-display block line-clamp-2 text-[18px] leading-[1.05]">{p.title}</span>
                  <span className="ed-mono ed-muted mt-1.5 block text-[11px]">
                    ₹{fmt(p.price)}
                    {" · "}
                    {soldOut ? (
                      <span className="font-bold text-[var(--ed-orange)]">Out of stock</span>
                    ) : selected ? (
                      <span className="font-bold text-[var(--ed-brown)]">Size {selected}</span>
                    ) : (
                      "Choose a size"
                    )}
                  </span>
                </span>

                {!soldOut && (
                  <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                )}
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <div
                      className="grid grid-cols-4 gap-2 px-3 pb-4 pt-1 sm:grid-cols-5"
                      role="group"
                      aria-label={`Size for ${p.title}`}
                    >
                      {names.map((name) => {
                        const stock = getStock(p, name);
                        const out = !isWaiting && stock <= 0;
                        const isSel = selected === name;
                        const low = !out && !isWaiting && Number.isFinite(stock) && stock <= 3;

                        return (
                          <button
                            key={name}
                            type="button"
                            disabled={out || isWaiting}
                            aria-pressed={isSel}
                            onClick={() => pickSize(p._id, name, idx)}
                            className={`ed-mono relative flex h-14 flex-col items-center justify-center overflow-hidden border text-sm font-bold transition-colors ${
                              isSel
                                ? "border-[var(--ed-orange)] text-white"
                                : out
                                  ? "cursor-not-allowed ed-hair bg-[var(--ed-sand)] opacity-60"
                                  : "border-[var(--ed-brown)] hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                            }`}
                          >
                            {isSel && (
                              <motion.span
                                layoutId={`bundle-size-${p._id}`}
                                className="absolute inset-0 bg-[var(--ed-orange)]"
                                transition={{ duration: 0.35, ease: EASE }}
                              />
                            )}
                            <span className={`relative text-base ${out ? "line-through" : ""}`}>{name}</span>
                            <span
                              className={`relative text-[9px] font-bold uppercase leading-none ${
                                isSel ? "text-white/80" : low ? "text-[var(--ed-orange)]" : "ed-muted"
                              }`}
                            >
                              {isWaiting ? "…" : out ? "Sold out" : low ? `${stock} left` : "In stock"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
