// src/pages/WishlistPage.jsx
//
// Saved products and bundles. Editorial look (cream cards with angled photos, animated removal, shared quick view
// for choosing a size). The data loading, stock checks and add-to-bag logic are unchanged.

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, ShoppingBag } from "lucide-react";
import { toast } from "react-hot-toast";

import { useWishlist } from "@/state/WishlistContext";
import { useCart } from "@/state/CartContext";
import { useGetBundleQuery, useGetProductsByIdsQuery, useGetProductsQuery } from "@/store/api";
import QuickViewModal from "@/components/QuickViewModal";
import Suggestions from "@/components/Suggestions";
import { Magnetic, SplitHeading } from "@/components/home/Reveal";
import { Arrow, ctaClass } from "@/components/home/editorial/shared";

const EASE = [0.16, 1, 0.3, 1];

/* =========================================================
   HELPERS
========================================================= */

const getImage = (product) => product?.images?.[0] || product?.mainImage || "/placeholder.jpg";

const getInventory = (product) => product?.inventory?.stock || product?.inventory || {};

const getAvailableSizes = (product) => {
  const inventory = getInventory(product);

  if (!inventory || typeof inventory !== "object") return [];

  return Object.entries(inventory)
    .filter(([, qty]) => Number(qty) > 0)
    .map(([size, qty]) => ({ size, quantity: Number(qty) }));
};

const isProductSoldOut = (product) => {
  const inventory = product?.inventory;

  const totalInventory =
    inventory && typeof inventory === "object"
      ? Object.values(inventory).reduce((total, qty) => total + Math.max(0, Number(qty) || 0), 0)
      : 0;

  return totalInventory <= 0;
};

const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

/* =========================================================
   CARD
========================================================= */

function WishlistCard({ product, index, onRemove, onAddToBag, isBundle = false }) {
  const navigate = useNavigate();
  const productId = String(product?.publicId || product?._id || "");
  const image = getImage(product);
  const secondImage = product?.images?.[1] || null;

  // Bundles have no single stock number; their page checks each product.
  const soldOut = isBundle ? false : isProductSoldOut(product);
  const href = isBundle ? `/collections/${product?.publicId}` : `/product/${product?.publicId}`;

  const price = Number(product?.price || 0);
  const oldPrice = Number(product?.oldPrice || product?.compareAtPrice || 0);
  const hasOldPrice = oldPrice > price;
  const off = hasOldPrice ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;

  const left = isBundle ? 0 : getAvailableSizes(product).reduce((s, x) => s + x.quantity, 0);
  const low = !soldOut && !isBundle && left > 0 && left <= 3;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.3 } }}
      transition={{ duration: 0.8, ease: EASE, delay: Math.min(index, 8) * 0.05 }}
      className="group flex flex-col"
    >
      <Link to={href} className="group relative flex flex-col">
        <div className="ed-cut-tr relative isolate aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
          <img
            src={image}
            alt={product?.title || "Product"}
            loading="lazy"
            className={`ed-tint h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
              soldOut ? "opacity-60 grayscale-[20%]" : ""
            }`}
          />

          {/* second photo on hover, on its own isolated layer so the two photos never blend */}
          {!soldOut && secondImage && (
            <div className="absolute inset-0 isolate bg-[var(--ed-tan)] opacity-0 transition-opacity duration-500 group-hover:opacity-100">
              <img
                src={secondImage}
                alt=""
                loading="lazy"
                className="ed-tint h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
            </div>
          )}

          {!soldOut && (isBundle || product?.onSale || product?.isNew || product?.isNewProduct) && (
            <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
              {isBundle && (
                <span className="ed-mono bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ed-cream)]">
                  Bundle
                </span>
              )}
              {product?.onSale && (
                <span className="ed-mono bg-[var(--ed-orange)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                  Sale
                </span>
              )}
              {(product?.isNew || product?.isNewProduct) && (
                <span className="ed-mono bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ed-cream)]">
                  New
                </span>
              )}
            </div>
          )}

          {/* the filled heart is the remove button */}
          <button
            type="button"
            aria-label="Remove from wishlist"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRemove(productId);
            }}
            className="absolute right-3 top-[23%] z-10 flex h-9 w-9 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-brown)] transition-colors duration-300 hover:bg-[var(--ed-orange)] hover:text-white"
          >
            <Heart className="h-[16px] w-[16px] fill-current" />
          </button>

          {soldOut && (
            <div className="absolute inset-x-0 bottom-0 bg-[var(--ed-brown)] px-3 py-3 text-center">
              <span className="ed-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ed-cream)]">
                Out of stock
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 space-y-1.5">
          {(product?.category?.name || isBundle) && (
            <p className="ed-eyebrow ed-muted text-[10px]">{isBundle ? "Bundle" : product.category.name}</p>
          )}

          <h4 className="ed-display line-clamp-2 text-[clamp(17px,1.5vw,22px)] leading-[1.02] transition-colors duration-300 group-hover:text-[var(--ed-orange)]">
            {product?.title}
          </h4>

          <div className="ed-mono flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1">
            <span className="text-[13px] font-bold">₹ {price.toLocaleString("en-IN")}</span>

            {hasOldPrice && (
              <span className="ed-muted text-[11px] line-through">₹ {oldPrice.toLocaleString("en-IN")}</span>
            )}

            {off > 0 && (
              <span className="bg-[var(--ed-orange)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                {off}% off
              </span>
            )}
          </div>

          {!soldOut && !isBundle && (
            <div className="flex items-center gap-2 pt-0.5">
              <span className={`h-1.5 w-1.5 rounded-full ${low ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-brown)]"}`} />
              <span
                className={`ed-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                  low ? "text-[var(--ed-orange)]" : "ed-muted"
                }`}
              >
                {low ? `Only ${left} available` : "In stock"}
              </span>
            </div>
          )}
        </div>
      </Link>

      <button
        type="button"
        disabled={soldOut}
        onClick={() => (isBundle ? navigate(href) : onAddToBag(product))}
        className={`ed-btn-line mt-4 w-full gap-2 ${
          soldOut ? "" : "hover:!border-[var(--ed-orange)] hover:!bg-[var(--ed-orange)] hover:!text-white"
        }`}
      >
        <ShoppingBag className="h-4 w-4" />
        {soldOut ? "Sold out" : isBundle ? "Choose sizes" : "Add to bag"}
      </button>
    </motion.article>
  );
}

/* =========================================================
   SAVED BUNDLE (wishlist stores bundle publicIds too)
========================================================= */

function WishlistBundleItem({ publicId, index, onRemove }) {
  const { data: bundle, isError } = useGetBundleQuery(publicId);

  if (isError || !bundle?.publicId) return null;

  const images = [...(bundle.mainImages || []), ...(bundle.mainImage ? [bundle.mainImage] : [])].filter(Boolean);

  return (
    <WishlistCard
      isBundle
      index={index}
      product={{
        publicId: bundle.publicId,
        title: bundle.title,
        price: bundle.price,
        oldPrice: bundle.oldPrice,
        images,
        collection: "Bundle",
      }}
      onRemove={onRemove}
    />
  );
}

function WishlistSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="ed-cut-br aspect-[3/4] bg-[var(--ed-sand)]" />
      <div className="mt-4 h-4 w-3/4 bg-[var(--ed-sand)]" />
      <div className="mt-2 h-4 w-1/3 bg-[var(--ed-sand)]" />
      <div className="mt-4 h-12 bg-[var(--ed-sand)]" />
    </div>
  );
}

const GRID = "grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4";

/* =========================================================
   PAGE
========================================================= */

export default function WishlistPage() {
  const { add } = useCart();

  const { wishlist, removeFromWishlist, loading: wishlistLoading } = useWishlist();

  const [selectedProduct, setSelectedProduct] = useState(null);

  /* WISHLIST PUBLIC IDS */

  const publicIds = useMemo(
    () => (Array.isArray(wishlist) ? [...new Set(wishlist.map(String).filter(Boolean))] : []),
    [wishlist]
  );

  /* ONE REQUEST: /products/by-ids?ids=id1,id2,id3 */

  const {
    data: productsData,
    isLoading: productsLoading,
    isFetching: productsFetching,
  } = useGetProductsByIdsQuery(publicIds, {
    skip: publicIds.length === 0,
  });

  const products = useMemo(() => {
    const items = Array.isArray(productsData?.items) ? productsData.items : [];

    const byPublicId = new Map();
    items.forEach((product) => {
      const id = product?.publicId;
      if (id) byPublicId.set(String(id), product);
    });

    return publicIds.map((id) => byPublicId.get(id)).filter(Boolean);
  }, [productsData, publicIds]);

  // Saved ids the product lookup didn't return are bundles.
  const bundleIds = useMemo(() => {
    if (productsLoading || productsFetching) return [];

    const found = new Set(products.map((p) => String(p.publicId)));

    return publicIds.filter((id) => !found.has(id));
  }, [publicIds, products, productsLoading, productsFetching]);

  const loading = wishlistLoading || productsLoading || productsFetching;

  // Ideas for an empty wishlist.
  const { data: suggestionData } = useGetProductsQuery({ limit: 8 }, { skip: publicIds.length > 0 });
  const suggestions = (suggestionData?.items || []).filter((p) => p.images?.[0]).slice(0, 8);

  /* REMOVE */

  const handleRemove = async (publicId) => {
    await removeFromWishlist(publicId);
  };

  /* ADD TO BAG */

  const handleAddToBag = (product) => {
    if (isProductSoldOut(product)) {
      toast.error("This product is sold out");
      return;
    }

    const sizes = getAvailableSizes(product);

    if (sizes.length === 0) {
      toast.error("This product is sold out");
      return;
    }

    // One size left: add it straight away. Otherwise let the shopper pick in the quick view.
    if (sizes.length === 1) {
      handleSizeSelect(sizes[0].size, product);
      return;
    }

    setSelectedProduct(product);
  };

  const handleSizeSelect = async (size, product) => {
    if (!product) return;

    const quantity = Number(getInventory(product)?.[size] || 0);

    if (quantity <= 0) {
      toast.error(`${size} is sold out`);
      return;
    }

    try {
      await add(product.publicId, size, 1);
    } catch (error) {
      console.error("ADD TO BAG ERROR:", error);
      toast.error("Failed to add to bag");
    }
  };

  const count = publicIds.length;

  return (
    <main className="ed-mono min-h-screen text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1500px] px-5 pb-24 pt-8 md:px-10 md:pt-12">
        <header className="ed-hair mb-10 flex flex-col justify-between gap-6 border-b pb-8 sm:flex-row sm:items-end md:mb-14">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE }}
              className="ed-eyebrow mb-4 text-[var(--ed-orange)]"
            >
              [ YOUR COLLECTION ]
            </motion.p>
            <div className="flex items-end gap-4">
              <SplitHeading
                as="h1"
                lines={["Wishlist"]}
                className="ed-display text-[clamp(52px,10vw,150px)] text-[var(--ed-brown)]"
              />
              {count > 0 && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.6, ease: EASE, delay: 0.3 }}
                  className="mb-2 flex h-9 min-w-9 items-center justify-center rounded-full bg-[var(--ed-orange)] px-3 text-[13px] font-bold text-white md:mb-5 md:h-11 md:min-w-11"
                >
                  {count}
                </motion.span>
              )}
            </div>
          </div>

          <Magnetic>
            <Link to="/products" className={`${ctaClass} uppercase`}>
              <Arrow className="h-8 w-8" />
              Continue shopping
            </Link>
          </Magnetic>
        </header>

        {loading ? (
          <div className={GRID}>
            {Array.from({ length: 8 }).map((_, i) => (
              <WishlistSkeleton key={i} />
            ))}
          </div>
        ) : count === 0 ? (
          <div className="py-10 md:py-16">
            <SplitHeading
              lines={["Nothing", "saved yet"]}
              className="ed-display text-[clamp(52px,11vw,170px)] text-[var(--ed-brown)]"
            />
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.4 }}
              className="ed-muted mt-6 max-w-md text-[12px] leading-[1.8]"
            >
              Tap the heart on anything you like and it will wait for you here.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
              className="mt-8"
            >
              <Magnetic className="inline-block">
                <Link to="/products" className="ed-btn px-9">
                  Explore products
                </Link>
              </Magnetic>
            </motion.div>
          </div>
        ) : products.length === 0 && bundleIds.length === 0 ? (
          <div className="py-16 text-center">
            <Heart className="mx-auto h-10 w-10 text-[var(--ed-orange)]" />
            <h2 className="ed-display mt-5 text-[clamp(32px,4.4vw,60px)]">Products unavailable</h2>
            <p className="ed-muted mt-2 text-[12px]">The saved products are no longer available.</p>
          </div>
        ) : (
          <div className={GRID}>
            <AnimatePresence initial={false}>
              {products.map((product, i) => (
                <WishlistCard
                  key={product?.publicId || product?._id}
                  index={i}
                  product={product}
                  onRemove={handleRemove}
                  onAddToBag={handleAddToBag}
                />
              ))}

              {bundleIds.map((id, i) => (
                <WishlistBundleItem key={id} index={products.length + i} publicId={id} onRemove={handleRemove} />
              ))}
            </AnimatePresence>
          </div>
        )}

        {!loading && count === 0 && suggestions.length > 0 && (
          <Suggestions products={suggestions} inline />
        )}
      </div>

      {selectedProduct && <QuickViewModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />}
    </main>
  );
}
