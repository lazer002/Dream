import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronRight, Plus, Search, ShoppingBag, X } from "lucide-react";

import { useCart } from "@/state/CartContext";
import { useGetCategoriesQuery, useGetProductsQuery } from "@/store/api";
import { SplitHeading } from "@/components/home/Reveal";
import { Rise } from "@/components/home/editorial/shared";

// A custom bundle is exactly two pieces with 10% off (same rule as checkout).
const BUNDLE_SIZE = 2;
const DISCOUNT = 0.1;

const STORAGE_PRODUCTS = "build-look-products";
const STORAGE_SIZES = "build-look-sizes";

const readStorage = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

const inr = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

const sizesInStock = (product) =>
  Object.entries(product?.inventory || {})
    .filter(([, qty]) => Number(qty) > 0)
    .map(([size]) => size);

const productImage = (product) => product?.images?.[0] || "/images/placeholder.png";

const EASE = [0.16, 1, 0.3, 1];

/* =========================================================
   SLOT (one of the two pieces in the bundle)

/* =========================================================
   SLOT (one of the two pieces in the bundle)
========================================================= */

const SLOT_CUT = ["ed-cut-bl", "ed-cut-br"];

function Slot({ index, product, size, onRemove, compact = false, dark = false, short = false }) {
  if (!product) {
    return (
      <div
        className={`flex flex-col items-center justify-center border border-dashed text-center ${SLOT_CUT[index] || ""} ${
          dark
            ? "border-[color-mix(in_srgb,var(--ed-cream)_35%,transparent)] bg-[color-mix(in_srgb,var(--ed-cream)_8%,transparent)]"
            : "border-[var(--ed-brown)] bg-[var(--ed-sand)]"
        } ${compact ? "h-14 w-12" : `${short ? "aspect-[4/5]" : "aspect-[3/4]"} w-full`}`}
      >
        <Plus className={`${compact ? "h-4 w-4" : "h-6 w-6"} ${dark ? "opacity-60" : "ed-muted"}`} />
        {!compact && (
          <span className="ed-eyebrow mt-2 text-[10px] opacity-70">Piece {index + 1}</span>
        )}
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`h-14 w-12 border-2 border-[var(--ed-cream)] bg-[var(--ed-tan)] ${SLOT_CUT[index] || ""}`}>
        <img src={productImage(product)} alt="" className="ed-tint h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="relative"
    >
      <div
        className={`${short ? "aspect-[4/5]" : "aspect-[3/4]"} w-full overflow-hidden bg-[var(--ed-tan)] ${SLOT_CUT[index] || ""}`}
      >
        <img src={productImage(product)} alt={product.title} className="ed-tint h-full w-full object-cover" />
      </div>

      <button
        type="button"
        onClick={() => onRemove(product._id)}
        aria-label={`Remove ${product.title}`}
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center bg-[var(--ed-orange)] text-white transition hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)]"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="mt-2.5 min-w-0">
        <p className={`ed-display truncate text-[15px] ${dark ? "text-[var(--ed-cream)]" : ""}`}>{product.title}</p>
        <div className="ed-mono mt-1.5 flex items-center justify-between gap-2 text-[11px]">
          <span
            className={`px-2 py-1 font-bold uppercase ${
              dark ? "bg-[color-mix(in_srgb,var(--ed-cream)_14%,transparent)] text-[var(--ed-cream)]" : "bg-[var(--ed-sand)]"
            }`}
          >
            Size {size}
          </span>
          <span className={`font-bold ${dark ? "text-[var(--ed-cream)]" : ""}`}>{inr(product.price)}</span>
        </div>
      </div>
    </motion.div>
  );
}

/** The two slots side by side with a "+" joining them. */
function SlotPair({ slots, sizes, onRemove, short = false, className = "" }) {
  return (
    <div className={`relative grid grid-cols-2 gap-3 ${className}`}>
      {slots.map((product, i) => (
        <Slot
          key={i}
          dark
          short={short}
          index={i}
          product={product}
          size={product ? sizes[String(product._id)] : null}
          onRemove={onRemove}
        />
      ))}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white ${
          short ? "top-[38%]" : "top-[42%]"
        }`}
      >
        <Plus className="h-4 w-4" />
      </span>
    </div>
  );
}

/* =========================================================
   PRICE SUMMARY
========================================================= */

function PriceSummary({ subtotal, discount, total }) {
  return (
    <div className="ed-mono space-y-3 text-[12px]">
      <div className="flex justify-between">
        <span className="opacity-70">Subtotal</span>
        <span className="font-bold">{inr(subtotal)}</span>
      </div>
      <div className="flex justify-between">
        <span className="opacity-70">Bundle saving (10%)</span>
        <span className="font-bold text-[var(--ed-orange)]">-{inr(discount)}</span>
      </div>
      <div className="flex items-end justify-between border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-4">
        <span className="ed-eyebrow opacity-70">Total</span>
        <span className="ed-display text-[40px] leading-none">{inr(total)}</span>
      </div>
    </div>
  );
}

/* =========================================================
   PRODUCT CARD
========================================================= */

function PieceCard({ product, index, selected, chosenSize, bundleFull, onSize, onToggle, onOpen }) {
  const sizes = sizesInStock(product);
  const soldOut = sizes.length === 0;
  const hasOldPrice = Number(product.oldPrice) > Number(product.price);
  const off = hasOldPrice
    ? Math.round(((Number(product.oldPrice) - Number(product.price)) / Number(product.oldPrice)) * 100)
    : 0;
  const canAdd = !soldOut && !bundleFull && Boolean(chosenSize);

  return (
    <motion.article
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -6% 0px" }}
      transition={{ duration: 0.7, ease: EASE, delay: (index % 3) * 0.08 }}
      className="group flex flex-col"
    >
      <button
        type="button"
        onClick={onOpen}
        className="ed-cut-tr relative block aspect-[3/4] w-full overflow-hidden bg-[var(--ed-tan)]"
        aria-label={`View ${product.title}`}
      >
        <img
          src={productImage(product)}
          alt={product.title}
          loading="lazy"
          className={`ed-tint h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
            soldOut ? "opacity-60" : ""
          }`}
        />

        {selected && (
          <span className="ed-mono absolute left-3 top-3 flex items-center gap-1 bg-[var(--ed-orange)] px-3 py-1.5 text-[10px] font-bold uppercase text-white">
            <Check className="h-3 w-3" />
            In bundle
          </span>
        )}

        {soldOut && (
          <span className="ed-mono absolute inset-x-0 bottom-0 bg-[var(--ed-brown)] px-3 py-3 text-center text-[10px] font-bold uppercase text-[var(--ed-cream)]">
            Sold out
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col pt-4">
        <p className="ed-eyebrow ed-muted truncate text-[10px]">{product.category?.name || "Collection"}</p>

        <h3 className="ed-display mt-1 line-clamp-2 min-h-[2.4rem] text-[clamp(16px,1.4vw,20px)] leading-[1.05]">
          {product.title}
        </h3>

        <div className="ed-mono mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className={`text-[14px] font-bold ${hasOldPrice ? "text-[var(--ed-orange)]" : ""}`}>
            {inr(product.price)}
          </span>
          {hasOldPrice && <span className="ed-muted text-[11px] line-through">{inr(product.oldPrice)}</span>}
          {off > 0 && <span className="text-[10px] font-bold uppercase text-[var(--ed-orange)]">{off}% off</span>}
        </div>

        {/* Sizes: one scrollable row so narrow phone cards never overflow */}
        {!soldOut && (
          <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {sizes.map((size) => {
              const active = chosenSize === size;

              return (
                <button
                  key={size}
                  type="button"
                  disabled={selected}
                  aria-pressed={active}
                  onClick={() => onSize(size)}
                  className={`ed-mono h-9 min-w-[2.5rem] shrink-0 border px-3 text-[11px] font-bold transition ${
                    active
                      ? "border-[var(--ed-brown)] bg-[var(--ed-brown)] text-[var(--ed-cream)]"
                      : "ed-hair hover:border-[var(--ed-orange)]"
                  } ${selected ? "cursor-not-allowed opacity-60" : ""}`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-auto pt-3">
          <button
            type="button"
            onClick={onToggle}
            disabled={!selected && !canAdd}
            className={`h-11 w-full gap-1.5 px-4 text-[11px] ${
              selected ? "ed-btn-line" : canAdd ? "ed-btn" : "ed-btn-dark"
            }`}
          >
            {selected ? (
              <>
                <X className="h-3.5 w-3.5" /> Remove
              </>
            ) : soldOut ? (
              "Sold out"
            ) : bundleFull ? (
              "Bundle full"
            ) : chosenSize ? (
              <>
                <Plus className="h-3.5 w-3.5" /> Add to bundle
              </>
            ) : (
              "Pick a size"
            )}
          </button>
        </div>
      </div>
    </motion.article>
  );
}

/* =========================================================
   PAGE
========================================================= */

const BuildYourLookPage = () => {
  const { addBundleToCart, isAddingBundle } = useCart();
  const navigate = useNavigate();

  const { data: productsData, isLoading: productsLoading, isError: productsError } =
    useGetProductsQuery();
  const { data: categoriesData, isLoading: categoriesLoading } = useGetCategoriesQuery();

  const products = useMemo(
    () => (Array.isArray(productsData?.items) ? productsData.items : []),
    [productsData]
  );
  const categories = Array.isArray(categoriesData) ? categoriesData : [];
  const loading = productsLoading || categoriesLoading;

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [showSheet, setShowSheet] = useState(false);

  // Saved between visits; only ids + sizes are trusted (prices come fresh below).
  const [selectedIds, setSelectedIds] = useState(() =>
    readStorage(STORAGE_PRODUCTS, [])
      .map((p) => String(p?._id ?? p))
      .filter(Boolean)
      .slice(0, BUNDLE_SIZE)
  );
  const [sizes, setSizes] = useState(() => readStorage(STORAGE_SIZES, {}));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRODUCTS, JSON.stringify(selectedIds));
      localStorage.setItem(STORAGE_SIZES, JSON.stringify(sizes));
    } catch {
      // storage full / private mode: selection just isn't remembered
    }
  }, [selectedIds, sizes]);

  useEffect(() => {
    if (productsError) toast.error("Unable to load products");
  }, [productsError]);

  // Current product data (price, stock) for the selected ids.
  const selectedProducts = useMemo(() => {
    const byId = new Map(products.map((p) => [String(p._id), p]));
    return selectedIds.map((id) => byId.get(id)).filter(Boolean);
  }, [products, selectedIds]);

  // Drop pieces that disappeared or whose chosen size sold out.
  useEffect(() => {
    if (!products.length) return;

    const stillValid = selectedIds.filter((id) => {
      const product = products.find((p) => String(p._id) === id);
      return product && sizesInStock(product).includes(sizes[id]);
    });

    if (stillValid.length !== selectedIds.length) {
      setSelectedIds(stillValid);
      toast("A piece in your bundle sold out and was removed");
    }
  }, [products]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      const inCategory =
        activeCategory === "all" || String(product.category?._id) === String(activeCategory);
      const matches =
        !query ||
        String(product.title || "").toLowerCase().includes(query) ||
        String(product.category?.name || "").toLowerCase().includes(query);

      return inCategory && matches;
    });
  }, [products, activeCategory, searchQuery]);

  const bundleFull = selectedIds.length >= BUNDLE_SIZE;
  const ready = selectedProducts.length === BUNDLE_SIZE;

  const subtotal = selectedProducts.reduce((sum, p) => sum + Number(p.price || 0), 0);
  const total = Math.round(subtotal * (1 - DISCOUNT)); // same rounding as the server
  const discount = subtotal - total;

  const removePiece = (id) => {
    setSelectedIds((prev) => prev.filter((x) => x !== String(id)));
  };

  const togglePiece = (product) => {
    const id = String(product._id);

    if (selectedIds.includes(id)) {
      removePiece(id);
      return;
    }

    if (bundleFull) {
      toast("Your bundle already has 2 pieces. Remove one to swap.");
      return;
    }

    if (!sizes[id]) {
      toast("Pick a size first");
      return;
    }

    setSelectedIds((prev) => [...prev, id]);
  };

  const handleAddBundle = async () => {
    if (isAddingBundle) return;

    if (!ready) {
      toast.error(`Choose ${BUNDLE_SIZE} pieces for your bundle`);
      return;
    }

    const added = await addBundleToCart(
      { title: "My Custom Look", products: selectedProducts, price: total, custom: true },
      Object.fromEntries(selectedProducts.map((p) => [p._id, sizes[String(p._id)]]))
    );

    // addBundleToCart shows its own success / error toast.
    if (!added) return;

    setSelectedIds([]);
    setSizes({});
    setShowSheet(false);
  };

  const slots = Array.from({ length: BUNDLE_SIZE }, (_, i) => selectedProducts[i] || null);

  const ctaLabel = ready
    ? "Add Bundle to Bag"
    : `Choose ${BUNDLE_SIZE - selectedProducts.length} more piece${
        BUNDLE_SIZE - selectedProducts.length > 1 ? "s" : ""
      }`;


  return (
    <div className="min-h-screen pb-28 text-[var(--ed-brown)] lg:pb-0">
      {/* HERO */}
      <section className="border-b ed-hair">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-12 md:px-12 md:pb-16 md:pt-20">
          <Rise y={16}>
            <p className="ed-eyebrow mb-5">[ CREATE YOUR BUNDLE ]</p>
          </Rise>

          <div className="ed-display text-[clamp(52px,11vw,176px)] leading-[0.88]">
            <SplitHeading as="h1" lines={["Pick 2."]} delay={0.1} />
            {/* outline line drawn here: the shared outline option strokes with currentColor (transparent) */}
            <SplitHeading
              as="p"
              lines={["Save 10%."]}
              delay={0.25}
              className="[-webkit-text-stroke:2px_var(--ed-orange)] text-transparent"
            />
          </div>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
            className="ed-mono mt-6 max-w-xl text-[12px] leading-[1.8]"
          >
            Mix any two pieces into your own bundle and get <b className="text-[var(--ed-orange)]">10% off</b>{" "}
            automatically.
          </motion.p>

          <ol className="mt-10 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
            {["Pick a piece", "Choose its size", "Add the bundle"].map((step, i) => (
              <motion.li
                key={step}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.6 + i * 0.1 }}
                className="ed-panel flex items-center gap-4 px-5 py-4"
              >
                <span
                  className="ed-display text-[40px] text-transparent"
                  style={{ WebkitTextStroke: "1.5px var(--ed-orange)" }}
                >
                  {i + 1}
                </span>
                <span className="ed-mono text-[12px] font-bold">{step}</span>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-5 pb-10 md:px-12">
        {/* SEARCH + CATEGORIES (sticks under the site header on phones; static on desktop so the pinned bundle card has the room) */}
        <div className="sticky top-[96px] z-30 -mx-5 border-b ed-hair bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] px-5 pb-3 pt-4 backdrop-blur-xl md:-mx-12 md:px-12 lg:static">
          <div className="ed-field flex h-12 items-center pl-4">
            <Search size={18} className="shrink-0 opacity-60" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pieces..."
              aria-label="Search pieces"
              className="h-full min-w-0 flex-1 px-3"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center bg-[var(--ed-sand)] transition hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-3 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[{ _id: "all", name: "All pieces" }, ...categories].map((category) => {
              const active = String(activeCategory) === String(category._id);

              return (
                <button
                  key={category._id}
                  type="button"
                  onClick={() => setActiveCategory(category._id)}
                  aria-pressed={active}
                  className={`ed-mono relative shrink-0 px-5 py-2.5 text-[11px] font-bold uppercase transition-colors ${
                    active ? "text-white" : "hover:text-[var(--ed-orange)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="byl-cat"
                      className="absolute inset-0 bg-[var(--ed-orange)]"
                      transition={{ duration: 0.4, ease: EASE }}
                    />
                  )}
                  <span className="relative">{category.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-14">
          {/* PIECES */}
          <main>
            <div className="mb-8 flex items-end justify-between">
              <h2 className="ed-display text-[clamp(28px,3.4vw,48px)]">Choose your pieces</h2>
              <p className="ed-eyebrow ed-muted">{filteredProducts.length} items</p>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-5 2xl:grid-cols-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="ed-cut-tr aspect-[3/4] bg-[var(--ed-tan)]" />
                    <div className="mt-4 h-3 w-16 bg-[var(--ed-sand)]" />
                    <div className="mt-2 h-4 w-3/4 bg-[var(--ed-sand)]" />
                    <div className="mt-4 h-11 bg-[var(--ed-sand)]" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <Rise>
                <div className="flex min-h-[320px] flex-col items-center justify-center border border-dashed border-[var(--ed-brown)] bg-[var(--ed-sand)] text-center">
                  <ShoppingBag className="h-8 w-8 text-[var(--ed-orange)]" />
                  <h3 className="ed-display mt-3 text-[28px]">No pieces found</h3>
                  <p className="ed-mono ed-muted mt-2 text-[11px]">Try another category or search.</p>
                </div>
              </Rise>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-5 2xl:grid-cols-4">
                {filteredProducts.map((product, i) => {
                  const id = String(product._id);

                  return (
                    <PieceCard
                      key={id}
                      index={i}
                      product={product}
                      selected={selectedIds.includes(id)}
                      chosenSize={sizes[id]}
                      bundleFull={bundleFull}
                      onSize={(size) => setSizes((prev) => ({ ...prev, [id]: size }))}
                      onToggle={() => togglePiece(product)}
                      onOpen={() =>
                        navigate(`/product/${product.publicId}`, {
                          state: { fromBuildYourLook: true },
                        })
                      }
                    />
                  );
                })}
              </div>
            )}
          </main>

          {/* DESKTOP: YOUR BUNDLE (the column stretches so the card can stay pinned) */}
          <aside className="hidden lg:block lg:self-stretch">
            {/* pinned under the header; it has to fit the window height, so it scrolls inside if the window is very short */}
            <div
              data-lenis-prevent
              className="sticky top-[112px] max-h-[calc(100svh-132px)] overflow-y-auto bg-[var(--ed-brown)] p-6 text-[var(--ed-cream)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <div className="flex items-center justify-between">
                <h2 className="ed-display text-[26px]">Your bundle</h2>
                <span className="ed-mono bg-[var(--ed-orange)] px-3 py-1 text-[11px] font-bold text-white">
                  {selectedProducts.length}/{BUNDLE_SIZE}
                </span>
              </div>

              <SlotPair className="mt-4" short slots={slots} sizes={sizes} onRemove={removePiece} />

              <div className="mt-5">
                <PriceSummary subtotal={subtotal} discount={discount} total={total} />
              </div>

              <button
                type="button"
                disabled={!ready || isAddingBundle}
                onClick={handleAddBundle}
                className="ed-btn group mt-5 h-14 w-full"
              >
                {isAddingBundle ? "Adding…" : ctaLabel}
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>

              <p className="ed-mono mt-3 text-center text-[10px] opacity-60">
                10% bundle discount applied automatically
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* MOBILE / TABLET: bottom bar + sheet */}
      <div className="lg:hidden">
        <div className="fixed inset-x-0 bottom-0 z-[60] border-t ed-hair bg-[color-mix(in_srgb,var(--ed-cream)_96%,transparent)] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <button
              type="button"
              onClick={() => setShowSheet(true)}
              className="flex shrink-0 -space-x-3"
              aria-label="Show your bundle"
            >
              {slots.map((product, i) => (
                <Slot key={i} index={i} product={product} compact onRemove={removePiece} />
              ))}
            </button>

            <button
              type="button"
              onClick={() => setShowSheet(true)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="ed-mono text-[11px] ed-muted">
                {selectedProducts.length}/{BUNDLE_SIZE} pieces
                {discount > 0 && <span className="font-bold text-[var(--ed-orange)]"> · save {inr(discount)}</span>}
              </p>
              <p className="ed-display text-[22px] leading-6">{inr(total)}</p>
            </button>

            <button
              type="button"
              disabled={!ready || isAddingBundle}
              onClick={handleAddBundle}
              className="ed-btn h-12 shrink-0 px-5 text-[11px]"
            >
              {isAddingBundle ? "Adding…" : ready ? "Add to bag" : `Pick ${BUNDLE_SIZE - selectedProducts.length}`}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {showSheet && (
            <motion.div
              key="sheet"
              className="fixed inset-0 z-[10020] flex items-end bg-black/55 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSheet(false)}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Your bundle"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ duration: 0.45, ease: EASE }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[88vh] w-full overflow-y-auto bg-[var(--ed-brown)] px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-3 text-[var(--ed-cream)]"
              >
                <div className="mx-auto h-1 w-12 bg-[color-mix(in_srgb,var(--ed-cream)_30%,transparent)]" />

                <div className="mt-4 flex items-center justify-between">
                  <h2 className="ed-display text-[26px]">Your bundle</h2>
                  <button
                    type="button"
                    onClick={() => setShowSheet(false)}
                    aria-label="Close"
                    className="flex h-10 w-10 items-center justify-center border border-[color-mix(in_srgb,var(--ed-cream)_30%,transparent)] transition hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <SlotPair className="mx-auto mt-4 max-w-sm" slots={slots} sizes={sizes} onRemove={removePiece} />

                <div className="mt-6">
                  <PriceSummary subtotal={subtotal} discount={discount} total={total} />
                </div>

                <button
                  type="button"
                  disabled={!ready || isAddingBundle}
                  onClick={ready ? handleAddBundle : () => setShowSheet(false)}
                  className="ed-btn mt-6 h-14 w-full"
                >
                  {isAddingBundle ? "Adding…" : ready ? "Add bundle to bag" : "Keep choosing"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default BuildYourLookPage;
