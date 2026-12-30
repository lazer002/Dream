// Product card for list pages (same look as the Products page card): photo with a second photo on hover,
// Sale / New tags, wishlist heart, sold-out bar, Quick add button, price, discount and stock line.
// `onQuickAdd(product)` opens the shared quick view.

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, ShoppingBag } from "lucide-react";

import { useWishlist } from "@/state/WishlistContext";

const EASE = [0.16, 1, 0.3, 1];

export const isProductSoldOut = (product) => {
  const hasAvailableSize =
    Array.isArray(product.sizes) &&
    product.sizes.some((size) => {
      const name = typeof size === "string" ? size : size?.name;

      if (!name) return false;

      const qty = Number(product.inventory?.[name] ?? product.inventory?.stock?.[name] ?? 0);

      return (typeof size === "string" || size.active !== false) && qty > 0;
    });

  return !hasAvailableSize && (product.isOutOfStock === true || Number(product.inventory?.available) <= 0);
};

export default function ProductCard({ product: p, index = 0, onQuickAdd }) {
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  const id = p.publicId ? String(p.publicId) : "";
  const liked = isInWishlist(id);
  const soldOut = isProductSoldOut(p);

  // Units left (same maths as the header search cards).
  const inventory = p.inventory || {};
  const totalStock = Object.values(inventory.stock || inventory).reduce(
    (total, qty) => total + Math.max(0, Number(qty) || 0),
    0
  );
  const availableStock = Math.max(0, totalStock - Number(inventory.reserved || 0));
  const isLowStock = !soldOut && availableStock > 0 && availableStock <= 3;

  const salePrice = Number(p.price) || 0;
  // Real compare-at price only (no made-up discounts).
  const originalPrice = Number(p.oldPrice) > salePrice ? Number(p.oldPrice) : null;
  const percentOff = originalPrice ? Math.round(((originalPrice - salePrice) / originalPrice) * 100) : 0;

  const imageClass = `ed-tint h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
    soldOut ? "opacity-60 grayscale-[20%]" : ""
  }`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -6% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay: (index % 4) * 0.08 }}
    >
      <Link to={`/product/${p.publicId}`} className="group relative flex flex-col">
        <div className="ed-cut-tr relative isolate aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
          <img src={p.images?.[0] || "/images/placeholder.png"} alt={p.title || "Product"} loading="lazy" className={imageClass} />

          {/* second photo on hover (not for sold-out items: they are dimmed and it would show through) */}
          {!soldOut && p.images?.[1] && (
            <div className="absolute inset-0 isolate bg-[var(--ed-tan)] opacity-0 transition-opacity duration-500 group-hover:opacity-100">
              <img src={p.images[1]} alt="" loading="lazy" className={imageClass} />
            </div>
          )}

          {!soldOut && (p.onSale || p.isNewProduct) && (
            <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
              {p.onSale && (
                <span className="ed-mono bg-[var(--ed-orange)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                  Sale
                </span>
              )}
              {p.isNewProduct && (
                <span className="ed-mono bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ed-cream)]">
                  New
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!id) return;
              if (liked) removeFromWishlist(id);
              else addToWishlist(id);
            }}
            aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
            className="absolute right-3 top-[23%] z-10 flex h-9 w-9 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-brown)] transition-colors duration-300 hover:bg-[var(--ed-orange)] hover:text-white"
          >
            <Heart className={`h-[16px] w-[16px] ${liked ? "fill-current" : ""}`} />
          </button>

          {soldOut && (
            <div className="absolute inset-x-0 bottom-0 bg-[var(--ed-brown)] px-3 py-3 text-center">
              <span className="ed-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ed-cream)]">Out of stock</span>
            </div>
          )}

          {!soldOut && onQuickAdd && (
            <div className="absolute inset-x-3 bottom-3 transition-all duration-500 [@media(hover:hover)]:translate-y-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onQuickAdd(p);
                }}
                className="ed-btn-dark h-10 w-full px-4 text-[11px]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Quick add
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 space-y-1.5">
          {p.category?.name && <p className="ed-eyebrow ed-muted text-[10px]">{p.category.name}</p>}

          <h4 className="ed-display line-clamp-2 text-[clamp(17px,1.5vw,22px)] leading-[1.02] transition-colors duration-300 group-hover:text-[var(--ed-orange)]">
            {p.title}
          </h4>

          <div className="ed-mono flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1">
            <span className="text-[13px] font-bold">₹ {salePrice.toLocaleString("en-IN")}</span>

            {originalPrice && (
              <span className="ed-muted text-[11px] line-through">₹ {originalPrice.toLocaleString("en-IN")}</span>
            )}

            {percentOff > 0 && (
              <span className="bg-[var(--ed-orange)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                {percentOff}% off
              </span>
            )}
          </div>

          {!soldOut && (
            <div className="flex items-center gap-2 pt-0.5">
              <span className={`h-1.5 w-1.5 rounded-full ${isLowStock ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-brown)]"}`} />
              <span
                className={`ed-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                  isLowStock ? "text-[var(--ed-orange)]" : "ed-muted"
                }`}
              >
                {isLowStock ? `Only ${availableStock} available` : "In stock"}
              </span>
            </div>
          )}
        </div>
      </Link>
    </motion.div>
  );
}
