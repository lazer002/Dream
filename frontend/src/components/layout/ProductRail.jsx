// A titled, horizontally scrolling row of product / bundle cards. Used by "Related products" and
// "Recently viewed" so both match the rest of the site. Scrolling logic stays with the caller.

import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { SplitHeading } from "@/components/home/Reveal";

const EASE = [0.16, 1, 0.3, 1];

const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

export function RailCard({ item, isBundle = false, index = 0, onOpen }) {
  const image = isBundle
    ? item.mainImages?.[0] || item.images?.[0]
    : item.images?.[0];

  const secondImage = isBundle
    ? item.mainImages?.[1] || null
    : item.images?.[1] || null;

  const price = Number(item.price || 0);
  const oldPrice = Number(item.oldPrice || 0) > price ? Number(item.oldPrice) : 0;
  const off = oldPrice ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
  const isNew = item.isNewProduct || item.isNewBundle;
  const soldOut = item.isOutOfStock === true;

  return (
    <motion.article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen(item);
      }}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.8, ease: EASE, delay: Math.min(index, 5) * 0.06 }}
      className="group w-[52vw] shrink-0 cursor-pointer snap-start sm:w-[34vw] md:w-[26vw] lg:w-[calc((100%-60px)/4)]"
    >
      <div className="ed-cut-br relative aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
        {image ? (
          <>
            <img
              src={image}
              alt={item.title || "Product"}
              loading="lazy"
              className={`ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05] ${
                soldOut ? "opacity-60 grayscale-[20%]" : ""
              }`}
              onError={(e) => {
                // Fall back once only, so a missing placeholder can't loop.
                if (e.currentTarget.dataset.fallback) return;
                e.currentTarget.dataset.fallback = "1";
                e.currentTarget.src = "/images/placeholder.png";
              }}
            />
            {secondImage && !soldOut && (

              <div className="absolute inset-0 isolate bg-[var(--ed-tan)] opacity-0 transition-opacity duration-500 group-hover:opacity-100">

                <img
                src={secondImage}
                alt=""
                loading="lazy"
                className="ed-tint h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.parentElement.style.display = "none";
                }}
              />

              </div>

            )}
          </>
        ) : (
          <div className="flex h-full items-center justify-center ed-mono text-[12px] ed-muted">No image</div>
        )}

        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {soldOut ? (
            <span className="ed-mono bg-[var(--ed-brown)] px-3 py-1.5 text-[10px] font-bold uppercase text-[var(--ed-cream)]">
              Sold out
            </span>
          ) : (
            <>
              {off > 0 && (
                <span className="ed-mono bg-[var(--ed-orange)] px-3 py-1.5 text-[10px] font-bold uppercase text-white">
                  {off}% off
                </span>
              )}
              {item.onSale && off === 0 && (
                <span className="ed-mono bg-[var(--ed-orange)] px-3 py-1.5 text-[10px] font-bold uppercase text-white">
                  Sale
                </span>
              )}
              {isNew && (
                <span className="ed-mono bg-[var(--ed-cream)] px-3 py-1.5 text-[10px] font-bold uppercase text-[var(--ed-brown)]">
                  New
                </span>
              )}
            </>
          )}
        </div>

        {isBundle && (
          <span className="ed-mono absolute right-3 top-3 bg-[var(--ed-cream)] px-3 py-1.5 text-[10px] font-bold uppercase text-[var(--ed-brown)]">
            Bundle
          </span>
        )}
      </div>

      <div className="mt-4 space-y-1.5">
        <h3 className="ed-display line-clamp-2 text-[17px] leading-[1.05] text-[var(--ed-brown)] transition-colors duration-300 group-hover:text-[var(--ed-orange)]">{item.title}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className="ed-mono text-[13px] font-bold">{inr(price)}</span>
          {oldPrice > 0 && <span className="ed-mono ed-muted text-[11px] line-through">{inr(oldPrice)}</span>}
        </div>
      </div>
    </motion.article>
  );
}

export default function ProductRail({
  eyebrow,
  titleLines,
  scrollerRef,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  footerAction,
  scrollerId,
  children,
}) {
  return (
    <section className="w-full border-t ed-hair bg-[var(--ed-cream)] py-16 text-[var(--ed-brown)] md:py-24">
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <div className="mb-8 flex items-end justify-between gap-4 md:mb-12">
          <div className="min-w-0">
            <p className="ed-eyebrow mb-4 text-[var(--ed-orange)]">[ {eyebrow} ]</p>
            <SplitHeading
              lines={titleLines}
              className="ed-display text-[clamp(32px,4.4vw,64px)] text-[var(--ed-brown)]"
            />
          </div>

          {/* arrows only where there is room; phones swipe */}
          <div className="hidden items-center gap-2.5 sm:flex">
            <button
              type="button"
              onClick={onPrev}
              aria-label={prevLabel}
              className="flex h-11 w-11 items-center justify-center border border-[var(--ed-brown)] text-[var(--ed-brown)] transition-colors duration-300 hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)] active:scale-95"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label={nextLabel}
              className="flex h-11 w-11 items-center justify-center bg-[var(--ed-orange)] text-white transition-colors duration-300 hover:bg-[var(--ed-brown)] active:scale-95"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div
          ref={scrollerRef}
          id={scrollerId}
          className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:gap-5 md:px-0 [&::-webkit-scrollbar]:hidden"
          style={{ overscrollBehaviorX: "contain" }}
        >
          {children}
        </div>

        {footerAction}
      </div>
    </section>
  );
}

export function RailSkeleton() {
  return (
    <section className="w-full border-t ed-hair bg-[var(--ed-cream)] py-16 md:py-24">
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <div className="mb-10">
          <div className="h-3 w-28 animate-pulse bg-[var(--ed-tan)]" />
          <div className="mt-4 h-12 w-72 max-w-full animate-pulse bg-[var(--ed-tan)]" />
        </div>
        <div className="flex gap-4 overflow-hidden md:gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-[52vw] shrink-0 sm:w-[34vw] md:w-[26vw] lg:w-[calc((100%-60px)/4)]">
              <div className="ed-cut-br aspect-[3/4] animate-pulse bg-[var(--ed-sand)]" />
              <div className="mt-4 h-4 w-3/4 animate-pulse bg-[var(--ed-sand)]" />
              <div className="mt-2 h-4 w-1/3 animate-pulse bg-[var(--ed-sand)]" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
