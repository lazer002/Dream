// "Just dropped": the main product showcase.
//   Framer Motion: scroll-in stagger, category filter (cards animate out / in), hover lift
//   Cards use the same look as the header search + product list cards, with a Quick add pill that
//   opens the size picker owned by Home.jsx.

import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Heart, ShoppingBag } from "lucide-react";

import { useWishlist } from "@/state/WishlistContext";
import { money } from "./gsap";

const EASE = [0.16, 1, 0.3, 1];

const stockInfo = (p) => {
  const inventory = p.inventory || {};
  const total = Object.values(inventory.stock || inventory).reduce(
    (sum, qty) => sum + Math.max(0, Number(qty) || 0),
    0
  );
  const available = Math.max(0, total - Number(inventory.reserved || 0));

  return {
    available,
    soldOut: available <= 0,
    low: available > 0 && available <= 3,
  };
};

function ProductCard({ p, index, onQuickAdd }) {
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  const id = p.publicId ? String(p.publicId) : "";
  const liked = isInWishlist(id);
  const { available, soldOut, low } = stockInfo(p);

  const price = Number(p.price) || 0;
  const was = Number(p.oldPrice) > price ? Number(p.oldPrice) : null;
  const off = was ? Math.round(((was - price) / was) * 100) : 0;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 48 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.8, ease: EASE, delay: (index % 5) * 0.07 }}
      className="w-[52vw] shrink-0 snap-start sm:w-[34vw] md:w-[25vw] lg:w-[calc((100%-60px)/4)] xl:w-[calc((100%-80px)/4.5)]"
    >
      <Link to={`/product/${p.publicId}`} className="group relative flex flex-col">
        <div className="relative aspect-[3/4] overflow-hidden rounded-[4px] bg-neutral-100">
          <img
            src={p.images?.[0] || "/images/placeholder.png"}
            alt={p.title || "Product"}
            loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05] ${
              soldOut ? "opacity-60 grayscale-[20%]" : ""
            }`}
          />

          {p.images?.[1] && (
            <img
              src={p.images[1]}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}

          {!soldOut && (p.onSale || p.isNewProduct) && (
            <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
              {p.onSale && (
                <span className="rounded-full bg-black px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white">
                  Sale
                </span>
              )}
              {p.isNewProduct && (
                <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-black">
                  New
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!id) return;
              if (liked) removeFromWishlist(id);
              else addToWishlist(id);
            }}
            className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 backdrop-blur-md transition-transform hover:scale-110"
          >
            <Heart className={`h-[17px] w-[17px] text-black ${liked ? "fill-black" : ""}`} />
          </button>

          {soldOut && (
            <div className="absolute inset-x-0 bottom-0 bg-black/85 px-3 py-3 text-center backdrop-blur-sm">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                Out of stock
              </span>
            </div>
          )}

          {!soldOut && (
            <div className="absolute inset-x-0 bottom-4 flex justify-center transition-all duration-500 [@media(hover:hover)]:translate-y-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onQuickAdd(p);
                }}
                className="flex items-center gap-2 whitespace-nowrap rounded-full bg-white/95 px-5 py-3 text-[11px] font-bold uppercase tracking-[0.16em] shadow-lg backdrop-blur-md transition hover:bg-black hover:text-white"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Quick add
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 space-y-1.5">
          <h3 className="line-clamp-2 text-base font-medium leading-snug tracking-tight text-black/90">
            {p.title}
          </h3>

          {p.category?.name && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
              {p.category.name}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="text-lg font-bold tracking-tight">{money(price)}</span>
            {was && (
              <span className="text-xs text-neutral-500 line-through">{money(was)}</span>
            )}
            {off > 0 && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C42A1F]">
                {off}% off
              </span>
            )}
          </div>

          {!soldOut && (
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${low ? "bg-[#C42A1F]" : "bg-black"}`} />
              <span
                className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                  low ? "text-[#C42A1F]" : "text-neutral-500"
                }`}
              >
                {low ? `Only ${available} available` : "In stock"}
              </span>
            </div>
          )}
        </div>
      </Link>
    </motion.article>
  );
}

export default function ProductShowcase({ products, loading, onQuickAdd }) {
  const scroller = useRef(null);
  const [active, setActive] = useState("All");

  const chips = useMemo(() => {
    const names = [];
    products.forEach((p) => {
      const name = p.category?.name;
      if (name && !names.includes(name)) names.push(name);
    });
    return ["All", ...names.slice(0, 5)];
  }, [products]);

  const visible = useMemo(
    () => (active === "All" ? products : products.filter((p) => p.category?.name === active)),
    [products, active]
  );

  const scrollBy = (dir) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section className="bg-white py-24 md:py-40">
      <div className="mx-auto max-w-[1440px] px-5 md:px-12">
        <div className="mb-10 flex flex-col gap-8 md:mb-12 md:flex-row md:items-end md:justify-between">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500"
            >
              Just dropped
            </motion.p>
            <h2 className="font-display text-[clamp(38px,10vw,150px)] font-black uppercase leading-[0.9] tracking-[-0.04em]">
              {["Fresh off", "the rack"].map((line, i) => (
                <span key={line} className="block overflow-hidden pb-[0.05em]">
                  <motion.span
                    className="block"
                    initial={{ y: "105%" }}
                    whileInView={{ y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1, ease: EASE, delay: i * 0.1 }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h2>
          </div>

          <div className="flex flex-col gap-5 md:items-end">
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
              {chips.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setActive(name)}
                  aria-pressed={active === name}
                  className={`relative h-10 shrink-0 rounded-full border px-[18px] text-[13px] font-semibold transition-colors ${
                    active === name
                      ? "border-black text-white"
                      : "border-[#D4D1CB] bg-white text-black hover:border-black"
                  }`}
                >
                  {active === name && (
                    <motion.span
                      layoutId="home-chip"
                      className="absolute inset-0 rounded-full bg-black"
                      transition={{ duration: 0.45, ease: EASE }}
                    />
                  )}
                  <span className="relative">{name}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                to="/products"
                className="mr-3 border-b-2 border-black pb-1 text-[13px] font-bold uppercase tracking-[0.12em]"
              >
                View all
              </Link>
              <button
                type="button"
                aria-label="Previous products"
                onClick={() => scrollBy(-1)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#D4D1CB] bg-white transition hover:border-black"
              >
                <ChevronLeft className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                aria-label="Next products"
                onClick={() => scrollBy(1)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-white transition hover:bg-neutral-700"
              >
                <ChevronRight className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={scroller}
          className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 [-ms-overflow-style:none] [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {loading &&
            !products.length &&
            Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="w-[52vw] shrink-0 animate-pulse sm:w-[34vw] md:w-[25vw] lg:w-[calc((100%-60px)/4)] xl:w-[calc((100%-80px)/4.5)]"
              >
                <div className="aspect-[3/4] rounded bg-neutral-200" />
                <div className="mt-4 h-3.5 w-3/4 rounded bg-neutral-200" />
                <div className="mt-2 h-3.5 w-1/3 rounded bg-neutral-200" />
              </div>
            ))}

          <AnimatePresence initial={false}>
            {visible.map((p, i) => (
              <ProductCard key={p.publicId || p._id} p={p} index={i} onQuickAdd={onQuickAdd} />
            ))}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
