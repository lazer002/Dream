// Quick view: product photos, price, stock, short description, every size (with how many are left)
// and Add to bag, without leaving the page. Used by the product list and the header search.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ChevronLeft, ChevronRight, Heart, Minus, Plus, RotateCcw, ShoppingBag, Truck, X } from "lucide-react";

import { useCart } from "../state/CartContext.jsx";
import { useWishlist } from "../state/WishlistContext.jsx";

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "3XL", "4XL"];
const NOT_SIZES = ["reserved", "available", "stock", "trackInventory"];
const MAX_QTY = 10;

const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

const plainText = (html) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const sizeRank = (name) => {
  const i = SIZE_ORDER.indexOf(String(name).toUpperCase());
  if (i >= 0) return i;
  const n = Number(name);
  return Number.isFinite(n) ? 100 + n : 1000;
};

export default function QuickViewModal({ product, onClose }) {
  const { add } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  const [selectedSize, setSelectedSize] = useState("");
  const [qty, setQty] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [adding, setAdding] = useState(false);

  const id = product?.publicId ? String(product.publicId) : "";
  const liked = id ? isInWishlist(id) : false;

  const images = useMemo(() => {
    const list = Array.isArray(product?.images) ? product.images.filter(Boolean) : [];
    if (!list.length && product?.mainImage) list.push(product.mainImage);
    return list;
  }, [product]);

  const tracked = product?.inventory?.trackInventory !== false;

  // Every size the product has, in a sensible order, with how many are in stock.
  const sizes = useMemo(() => {
    const inventory = product?.inventory || {};
    const stock = inventory.stock && typeof inventory.stock === "object" ? inventory.stock : inventory;

    const rows = new Map();

    (Array.isArray(product?.sizes) ? product.sizes : []).forEach((s) => {
      const name = typeof s === "string" ? s : s?.name;
      if (!name) return;
      rows.set(name, { name, qty: 0, inactive: typeof s !== "string" && s.active === false });
    });

    Object.entries(stock).forEach(([name, value]) => {
      if (NOT_SIZES.includes(name) || typeof value === "boolean") return;
      const n = Number(value);
      if (!Number.isFinite(n)) return;
      const prev = rows.get(name);
      rows.set(name, { name, qty: Math.max(0, n), inactive: prev?.inactive || false });
    });

    return [...rows.values()]
      .map((r) => ({ ...r, available: !tracked ? !r.inactive : !r.inactive && r.qty > 0 }))
      .sort((a, b) => sizeRank(a.name) - sizeRank(b.name));
  }, [product, tracked]);

  const anyAvailable = sizes.some((s) => s.available);
  const selected = sizes.find((s) => s.name === selectedSize);
  const maxQty = selected ? (tracked ? Math.min(selected.qty, MAX_QTY) : MAX_QTY) : 1;

  const price = Number(product?.price) || 0;
  const oldPrice = Number(product?.oldPrice) > price ? Number(product.oldPrice) : 0;
  const off = oldPrice ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;

  const description = useMemo(() => {
    const text =
      plainText(product?.shortDescription) ||
      plainText(product?.descriptionText) ||
      plainText(product?.description);
    return text.length > 240 ? `${text.slice(0, 237).trimEnd()}…` : text;
  }, [product]);

  // Keep the quantity inside what is in stock when the size changes.
  useEffect(() => {
    setQty((q) => Math.min(Math.max(1, q), maxQty));
  }, [maxQty]);

  // Next / previous photo (wraps around). Arrow keys, the arrow buttons and swiping all use it.
  const go = useCallback(
    (step) => {
      if (images.length < 2) return;
      setImageIndex((i) => (i + step + images.length) % images.length);
    },
    [images.length]
  );

  const touchStartX = useRef(null);

  // Esc closes, arrow keys change the photo; the page behind does not scroll while this is open.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, go]);

  const handleAdd = async () => {
    if (adding) return;

    if (!selectedSize) {
      toast.error("Please select a size");
      return;
    }

    if (!selected?.available) {
      toast.error("This size is out of stock");
      return;
    }

    setAdding(true);
    try {
      const ok = await add(product.publicId, selectedSize, qty);
      if (ok !== false) onClose();
    } finally {
      setAdding(false);
    }
  };

  const toggleWishlist = () => {
    if (!id) return;
    if (liked) removeFromWishlist(id);
    else addToWishlist(id);
  };

  if (!product) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close quick view"
        onClick={onClose}
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--ed-brown)_60%,transparent)] backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={product.title}
        data-lenis-prevent
        className="relative z-10 max-h-[94vh] w-full max-w-5xl overflow-y-auto bg-[var(--ed-cream)] text-[var(--ed-brown)] shadow-2xl sm:max-h-[90vh] md:h-[min(90vh,700px)] md:overflow-hidden"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center bg-[var(--ed-orange)] text-white transition hover:bg-[var(--ed-brown)]"
        >
          <X size={18} />
        </button>

        <div className="grid grid-cols-1 md:h-full md:grid-cols-[1.05fr_1fr] md:grid-rows-[minmax(0,1fr)]">
          {/* GALLERY */}
          <div className="relative bg-[var(--ed-tan)] md:h-full">
            <div
              className="ed-cut-tr relative isolate aspect-[4/5] w-full overflow-hidden bg-[var(--ed-tan)] md:aspect-auto md:h-full"
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0].clientX;
              }}
              onTouchEnd={(e) => {
                if (touchStartX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchStartX.current;
                touchStartX.current = null;
                if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
              }}
            >
              <img
                key={imageIndex}
                src={images[imageIndex] || "/images/placeholder.png"}
                alt={product.title || "Product"}
                className={`ed-tint h-full w-full animate-[ed-qv-fade_0.45s_ease-out] object-cover ${
                  !anyAvailable && tracked ? "opacity-60" : ""
                }`}
              />

              {off > 0 && (
                <span className="ed-mono absolute left-4 top-4 bg-[var(--ed-orange)] px-3 py-1.5 text-[11px] font-bold uppercase text-white">
                  {off}% off
                </span>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => go(-1)}
                    className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-brown)] transition-colors duration-300 hover:bg-[var(--ed-orange)] hover:text-white"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => go(1)}
                    className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-brown)] transition-colors duration-300 hover:bg-[var(--ed-orange)] hover:text-white"
                  >
                    <ChevronRight size={20} />
                  </button>

                  <span className="ed-mono absolute bottom-[88px] right-4 z-10 bg-[var(--ed-cream)] px-2 py-1 text-[10px] font-bold">
                    {String(imageIndex + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
                  </span>

                  <div className="absolute inset-x-4 bottom-4 z-10 flex gap-2 overflow-x-auto">
                    {images.map((src, i) => (
                      <button
                        key={`${src}-${i}`}
                        type="button"
                        aria-label={`Photo ${i + 1}`}
                        aria-current={i === imageIndex}
                        onClick={() => setImageIndex(i)}
                        className={`h-16 w-12 shrink-0 overflow-hidden border-2 bg-[var(--ed-tan)] transition ${
                          i === imageIndex
                            ? "border-[var(--ed-orange)]"
                            : "border-[var(--ed-cream)] opacity-80 hover:opacity-100"
                        }`}
                      >
                        <span className="isolate block h-full w-full bg-[var(--ed-tan)]">
                          <img src={src} alt="" className="ed-tint h-full w-full object-cover" />
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* DETAILS */}
          <div className="p-6 md:h-full md:overflow-y-auto md:p-8">
            <p className="ed-eyebrow">[ {product.category?.name || "Product"} ]</p>

            <h2 className="ed-display mt-3 pr-10 text-[clamp(32px,3.4vw,48px)]">
              {product.title}
            </h2>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="ed-mono text-2xl font-bold">{inr(price)}</span>
              {oldPrice > 0 && (
                <span className="ed-mono ed-muted text-base line-through">{inr(oldPrice)}</span>
              )}
              {off > 0 && (
                <span className="ed-mono text-[11px] font-bold uppercase text-[var(--ed-orange)]">
                  Save {inr(oldPrice - price)}
                </span>
              )}
            </div>

            {description && (
              <p className="ed-mono ed-muted mt-4 line-clamp-3 text-[12px] leading-[1.8]">{description}</p>
            )}

            {/* SIZES */}
            {anyAvailable || !tracked ? (
              <>
                <div className="mt-6 flex items-baseline justify-between">
                  <p className="ed-eyebrow">[ Select size ]</p>
                  <p className="ed-mono ed-muted text-[11px]">
                    {selected
                      ? tracked
                        ? `${selected.qty} available`
                        : "In stock"
                      : "Pick a size to continue"}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {sizes.map((s) => {
                    const isSelected = selectedSize === s.name;
                    const low = tracked && s.available && s.qty <= 3;

                    return (
                      <button
                        key={s.name}
                        type="button"
                        disabled={!s.available}
                        onClick={() => setSelectedSize(s.name)}
                        aria-pressed={isSelected}
                        className={`ed-mono relative flex flex-col items-center justify-center border px-2 py-2.5 text-sm font-bold transition ${
                          isSelected
                            ? "border-[var(--ed-orange)] bg-[var(--ed-orange)] text-white"
                            : s.available
                              ? "border-[var(--ed-brown)] hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                              : "cursor-not-allowed ed-hair bg-[var(--ed-sand)] opacity-60"
                        }`}
                      >
                        <span className={s.available ? "" : "line-through"}>{s.name}</span>
                        <span
                          className={`mt-1 text-[9px] font-bold uppercase ${
                            isSelected ? "text-white/80" : low ? "text-[var(--ed-orange)]" : "ed-muted"
                          }`}
                        >
                          {!s.available ? "Sold out" : low ? `${s.qty} left` : "In stock"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="ed-mono ed-panel mt-7 px-4 py-3 text-[12px] font-bold text-[var(--ed-orange)]">
                This product is currently out of stock.
              </p>
            )}

            {/* QUANTITY + ADD */}
            <div className="mt-6 flex items-stretch gap-3">
              <div className="flex h-14 items-center border border-[var(--ed-brown)]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="flex h-full w-12 items-center justify-center transition hover:text-[var(--ed-orange)] disabled:opacity-30"
                >
                  <Minus size={16} />
                </button>
                <span className="ed-mono w-7 text-center text-sm font-bold">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={!selected || qty >= maxQty}
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  className="flex h-full w-12 items-center justify-center transition hover:text-[var(--ed-orange)] disabled:opacity-30"
                >
                  <Plus size={16} />
                </button>
              </div>

              <button
                type="button"
                disabled={(!anyAvailable && tracked) || adding}
                onClick={handleAdd}
                className="ed-btn !h-14 flex-1 !gap-2.5 !px-3 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ShoppingBag size={17} />
                {adding ? "Adding…" : selected ? `Add to bag · ${inr(price * qty)}` : "Add to bag"}
              </button>

              <button
                type="button"
                aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={liked}
                onClick={toggleWishlist}
                className="flex h-14 w-14 shrink-0 items-center justify-center border border-[var(--ed-brown)] transition hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
              >
                <Heart size={18} className={liked ? "fill-[var(--ed-orange)] text-[var(--ed-orange)]" : ""} />
              </button>
            </div>

            <Link
              to={`/product/${product.publicId}`}
              onClick={onClose}
              className="ed-btn-line mt-3 w-full"
            >
              View full product
            </Link>

            <div className="ed-mono mt-5 grid grid-cols-2 gap-3 border-t ed-hair pt-4 text-[11px] font-bold uppercase">
              <p className="flex items-center gap-2">
                <Truck size={16} />
                Free shipping on all orders
              </p>
              <p className="flex items-center gap-2">
                <RotateCcw size={16} />
                7-day returns
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
