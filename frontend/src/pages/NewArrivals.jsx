// src/pages/NewArrivals.jsx
//
// The latest products. New look (home-style cards, shared quick view, animated toolbar).
// Search, category / size filters, sorting, paging and the stock logic are unchanged.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Heart, Search, ShoppingBag, SlidersHorizontal, X } from "lucide-react";

import { useGetCategoriesQuery, useGetProductsQuery } from "@/store/api";
import { useWishlist } from "@/state/WishlistContext";
import QuickViewModal from "@/components/QuickViewModal";
import { SplitHeading } from "@/components/home/Reveal";
import { BrandSpinner } from "@/components/BrandLoader";
import { CountUp } from "@/components/home/Reveal";

const PAGE_SIZE = 24;
const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

/* =========================================================
   HELPERS
========================================================= */

const formatPrice = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

const getStock = (product) => {
  if (!product) return 0;

  const inventory = product?.inventory;

  if (!inventory || typeof inventory !== "object") {
    return 0;
  }

  if (inventory.trackInventory === false) {
    return Infinity;
  }

  const stock = inventory.stock && typeof inventory.stock === "object" ? inventory.stock : inventory;

  return Object.values(stock).reduce((total, value) => {
    const number = Number(value);

    return Number.isFinite(number) && number > 0 ? total + number : total;
  }, 0);
};

const isSoldOut = (product) => {
  if (!product) return true;

  if (product.inventory?.trackInventory === false) {
    return false;
  }

  return getStock(product) <= 0;
};

/* =========================================================
   SKELETON
========================================================= */

function ProductSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="ed-cut-tr aspect-[3/4] bg-[var(--ed-tan)]" />
      <div className="mt-4 h-5 w-3/4 bg-[var(--ed-sand)]" />
      <div className="mt-2 h-4 w-1/3 bg-[var(--ed-sand)]" />
    </div>
  );
}

/* =========================================================
   PRODUCT CARD (same look as the home page / product list)
========================================================= */

function ProductCard({ product, index, onQuickView, onRemoveFromWishlist, onAddToWishlist, isInWishlist }) {
  const soldOut = isSoldOut(product);

  const stock = getStock(product);
  const low = !soldOut && Number.isFinite(stock) && stock <= 3;

  const price = Number(product.price) || 0;

  const oldPrice = Number(product.oldPrice) || Number(product.originalPrice) || 0;

  // Only show a discount when there really is a higher old price.
  const discount =
    oldPrice > price ? Math.round(Number(product.discount) || ((oldPrice - price) / oldPrice) * 100) : 0;

  const liked = isInWishlist(product.publicId);

  return (
    <motion.article
      initial={{ opacity: 0, y: 48 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -6% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay: (index % 4) * 0.08 }}
      className="group relative min-w-0"
    >
      <Link to={`/product/${product.publicId}`} className="relative block">
        <div className="ed-cut-tr relative isolate aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
          <img
            src={product.images?.[0] || "/images/placeholder-400.png"}
            alt={product.title || "Product"}
            loading="lazy"
            className={`ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105 ${
              soldOut ? "opacity-60 grayscale-[20%]" : ""
            }`}
          />

          {!soldOut && product.images?.[1] && (
            <div className="absolute inset-0 bg-[var(--ed-tan)] opacity-0 transition-opacity duration-500 group-hover:opacity-100">
              <img
                src={product.images[1]}
                alt=""
                loading="lazy"
                className="ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
              />
            </div>
          )}

          {!soldOut && (product.onSale || product.isNewProduct || discount > 0) && (
            <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
              {discount > 0 && (
                <span className="ed-mono bg-[var(--ed-orange)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                  {discount}% off
                </span>
              )}
              {product.isNewProduct && (
                <span className="ed-mono bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ed-cream)]">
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

              if (!product.publicId) return;

              if (liked) {
                onRemoveFromWishlist(product.publicId);
              } else {
                onAddToWishlist(product.publicId);
              }
            }}
            className="absolute right-3 top-[23%] z-10 flex h-9 w-9 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-brown)] transition-colors duration-300 hover:bg-[var(--ed-orange)] hover:text-white"
          >
            <Heart className={`h-[16px] w-[16px] ${liked ? "fill-current" : ""}`} />
          </button>

          {soldOut && (
            <div className="absolute inset-x-0 bottom-0 bg-[var(--ed-brown)] px-3 py-3 text-center">
              <span className="ed-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ed-cream)]">Sold out</span>
            </div>
          )}

          {!soldOut && (
            <div className="absolute inset-x-3 bottom-3 transition-all duration-500 [@media(hover:hover)]:translate-y-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onQuickView(product);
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
          <h3 className="ed-display line-clamp-2 text-[clamp(17px,1.5vw,22px)] leading-[1.02] transition-colors duration-300 group-hover:text-[var(--ed-orange)]">
            {product.title}
          </h3>

          <div className="ed-mono flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5">
            <span className="text-[13px] font-bold">{formatPrice(price)}</span>
            {oldPrice > price && (
              <span className="ed-muted text-[11px] line-through">{formatPrice(oldPrice)}</span>
            )}
          </div>

          {!soldOut && (
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${low ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-brown)]"}`} />
              <span
                className={`ed-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                  low ? "text-[var(--ed-orange)]" : "ed-muted"
                }`}
              >
                {low ? `Only ${stock} left` : "In stock"}
              </span>
            </div>
          )}
        </div>
      </Link>
    </motion.article>
  );
}

// The storefront resets input and select borders globally, so each box is drawn by a wrapper.
function SelectBox({ value, onChange, children, className = "", label }) {
  return (
    <div className={`ed-field relative flex h-12 items-center ${className}`}>
      <select
        value={value}
        onChange={onChange}
        aria-label={label}
        style={{ backgroundImage: "none" }}
        className="ed-mono h-full w-full min-w-0 cursor-pointer bg-transparent pl-4 pr-9 text-[12px] font-bold uppercase"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 h-4 w-4" />
    </div>
  );
}

function SearchBox({ value, onChange, placeholder, className = "" }) {
  return (
    <div className={`ed-field flex h-12 items-center pl-4 ${className}`}>
      <Search className="ed-muted h-4 w-4 shrink-0" />
      <input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full w-full min-w-0 px-3 text-[13px]"
      />
    </div>
  );
}

const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"];

const SORT_OPTIONS = [
  ["newest", "Newest"],
  ["popular", "Popular"],
  ["low-high", "Price low"],
  ["high-low", "Price high"],
];

/* =========================================================
   PAGE
========================================================= */

export default function NewArrivals() {
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();

  const [search, setSearch] = useState("");

  const [sort, setSort] = useState("newest");

  const [category, setCategory] = useState("");

  const [size, setSize] = useState("");

  const [page, setPage] = useState(1);

  const [products, setProducts] = useState([]);

  const [quickProduct, setQuickProduct] = useState(null);

  const [mobileFilters, setMobileFilters] = useState(false);

  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Escape closes the filter sheet.
  useEffect(() => {
    if (!mobileFilters) return undefined;
    const onKey = (e) => e.key === "Escape" && setMobileFilters(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileFilters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  /* =======================================================
     REDUX / RTK QUERY
  ======================================================= */

  const { data: categoryData } = useGetCategoriesQuery();

  const { data, isLoading, isFetching, isError } = useGetProductsQuery({
    q: debouncedSearch || undefined,
    page,
    // The API reads `limit` (it ignored `perPage` and returned 100).
    limit: PAGE_SIZE,
    sort,
    category: category || undefined,
    size: size || undefined,
  });

  /* =======================================================
     CATEGORIES
  ======================================================= */

  const categories = useMemo(() => {
    if (Array.isArray(categoryData?.categories)) {
      return categoryData.categories;
    }

    if (Array.isArray(categoryData)) {
      return categoryData;
    }

    return [];
  }, [categoryData]);

  /* =======================================================
     PRODUCTS
  ======================================================= */

  const incomingProducts = useMemo(() => {
    if (Array.isArray(data?.items)) {
      return data.items;
    }

    if (Array.isArray(data)) {
      return data;
    }

    return [];
  }, [data]);

  useEffect(() => {
    if (page === 1) {
      setProducts(incomingProducts);
    } else if (incomingProducts.length) {
      setProducts((prev) => {
        const existing = new Set(prev.map((item) => item.publicId || item._id));

        const next = [...prev];

        incomingProducts.forEach((item) => {
          const id = item.publicId || item._id;

          if (!existing.has(id)) {
            next.push(item);
          }
        });

        return next;
      });
    }
  }, [incomingProducts, page]);

  /* =======================================================
     RESET PAGINATION
  ======================================================= */

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sort, category, size]);

  /* =======================================================
     HAS MORE
  ======================================================= */

  const hasMore = Number(data?.totalPages) > 0 ? page < Number(data.totalPages) : incomingProducts.length === PAGE_SIZE;

  /* =======================================================
     FILTER RESET
  ======================================================= */

  const clearFilters = useCallback(() => {
    setSearch("");
    setCategory("");
    setSize("");
    setSort("newest");
    setPage(1);
  }, []);

  const activeFilters = [category, size].filter(Boolean).length;

  const total = Number(data?.total) || products.length;

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <main className="min-h-screen text-[var(--ed-brown)]">
      {/* HERO */}
      <section className="mx-auto max-w-[1500px] px-5 pt-8 md:px-10 md:pt-12">
        <div className="ed-hair flex flex-col justify-between gap-8 border-b pb-10 md:flex-row md:items-end">
          <div>
            <motion.p {...rise(0)} className="ed-eyebrow mb-4 text-[var(--ed-orange)]">
              [ THE LATEST DROP ]
            </motion.p>
            <SplitHeading
              as="h1"
              lines={["New", "arrivals"]}
              className="ed-display text-[clamp(52px,10vw,160px)] leading-[0.88]"
            />
            <motion.p {...rise(4)} className="ed-mono mt-6 max-w-md text-[13px] leading-[1.7]">
              Fresh silhouettes, new-season essentials and pieces just added to the collection.
            </motion.p>
          </div>

          <motion.div {...rise(5)} className="flex items-center gap-6">
            <div>
              <p className="ed-display text-[clamp(44px,5vw,72px)] leading-none text-[var(--ed-orange)]">
                <CountUp key={total} to={total} />
              </p>
              <p className="ed-eyebrow mt-2">Pieces</p>
            </div>
            <span className="ed-hair h-12 w-px border-l" />
            <Link to="/products" className="ed-btn-line h-12 px-6">
              Shop all
            </Link>
          </motion.div>
        </div>
      </section>

      {/* TOOLBAR (sticks under the site header) */}
      <section className="ed-hair sticky top-[96px] z-30 border-b bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] backdrop-blur">
        <div className="mx-auto max-w-[1500px] px-5 py-3 md:px-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFilters(true)}
              className="ed-btn-dark h-12 shrink-0 gap-2 px-5"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilters > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ed-orange)] px-1 text-[10px] font-bold text-white">
                  {activeFilters}
                </span>
              )}
            </button>

            {/* category pills (desktop) */}
            <div className="-mx-1 hidden min-w-0 flex-1 gap-1 overflow-x-auto px-1 [scrollbar-width:none] md:flex [&::-webkit-scrollbar]:hidden">
              {[{ _id: "", name: "All" }, ...categories].map((item) => {
                const value = item._id || item.id || "";
                const active = category === value;

                return (
                  <button
                    key={value || "all"}
                    type="button"
                    onClick={() => setCategory(value)}
                    aria-pressed={active}
                    className={`ed-mono relative shrink-0 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors ${
                      active ? "text-[var(--ed-cream)]" : "ed-muted hover:text-[var(--ed-orange)]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="na-cat"
                        className="absolute inset-0 bg-[var(--ed-brown)]"
                        transition={{ duration: 0.4, ease: EASE }}
                      />
                    )}
                    <span className="relative">{item.name || item.title}</span>
                  </button>
                );
              })}
            </div>

            <SearchBox
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="ml-auto hidden w-64 shrink-0 md:flex"
            />

            <SelectBox value={sort} onChange={(e) => setSort(e.target.value)} label="Sort" className="hidden w-[190px] shrink-0 md:flex">
              <option value="newest">Newest</option>
              <option value="low-high">Price low to high</option>
              <option value="high-low">Price high to low</option>
              <option value="popular">Popular</option>
            </SelectBox>
          </div>

          {/* phone search */}
          <SearchBox
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            className="mt-3 md:hidden"
          />
        </div>
      </section>

      {/* PRODUCTS */}
      <section className="mx-auto max-w-[1500px] px-5 pb-24 pt-10 md:px-10 lg:pt-14">
        {isError ? (
          <div className="py-16 text-center">
            <p className="ed-eyebrow mb-3 text-[var(--ed-orange)]">[ ERROR ]</p>
            <h2 className="ed-display text-[clamp(32px,4.4vw,64px)]">Something went wrong</h2>
            <p className="ed-mono ed-muted mt-3 text-[13px]">We couldn't load the collection.</p>
          </div>
        ) : isLoading && page === 1 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <ProductSkeleton key={index} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center">
            <ShoppingBag className="mx-auto mb-5 h-9 w-9 stroke-[1.2] text-[var(--ed-orange)]" />
            <h2 className="ed-display text-[clamp(32px,4.4vw,64px)]">No products found</h2>
            <p className="ed-mono ed-muted mt-3 text-[13px]">Try changing your search or filters.</p>
            <button type="button" onClick={clearFilters} className="ed-btn mt-7">
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-4 2xl:grid-cols-5">
              {products.map((product, i) => (
                <ProductCard
                  key={product.publicId || product._id}
                  index={i}
                  product={product}
                  onQuickView={setQuickProduct}
                  onAddToWishlist={addToWishlist}
                  onRemoveFromWishlist={removeFromWishlist}
                  isInWishlist={isInWishlist}
                />
              ))}
            </div>

            {/* LOAD MORE */}
            {hasMore && (
              <div className="mt-16 flex justify-center">
                <button
                  type="button"
                  disabled={isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  className="ed-btn-line h-14 px-12"
                >
                  {isFetching ? (
                    <>
                      <BrandSpinner size={16} className="mr-1" />
                      Loading
                    </>
                  ) : (
                    "Load more"
                  )}
                </button>
              </div>
            )}

            {!hasMore && products.length > 0 && (
              <div className="mt-20 text-center">
                <div className="mx-auto mb-5 h-px w-12 bg-[var(--ed-orange)]" />
                <p className="ed-eyebrow ed-muted">End of collection</p>
              </div>
            )}
          </>
        )}
      </section>

      {/* QUICK VIEW (shared with the product list and the header search) */}
      {quickProduct && <QuickViewModal product={quickProduct} onClose={() => setQuickProduct(null)} />}

      {/* FILTER & SORT SHEET */}
      <AnimatePresence>
        {mobileFilters && (
          <motion.div
            className="fixed inset-0 z-[99999] flex items-end justify-center bg-[color-mix(in_srgb,var(--ed-brown)_55%,transparent)] backdrop-blur-sm sm:items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileFilters(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Filter and sort"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              data-lenis-prevent
              className="relative max-h-[92vh] w-full overflow-y-auto bg-[var(--ed-cream)] p-6 text-[var(--ed-brown)] sm:max-w-md md:p-8"
            >
              <div className="mb-7 flex items-center justify-between">
                <div>
                  <p className="ed-eyebrow text-[var(--ed-orange)]">[ COLLECTION ]</p>
                  <h2 className="ed-display mt-2 text-[30px]">Filter &amp; sort</h2>
                </div>

                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setMobileFilters(false)}
                  className="ed-hair flex h-10 w-10 items-center justify-center border transition hover:border-[var(--ed-brown)] hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* SEARCH */}
              <div className="mb-6">
                <p className="ed-eyebrow ed-muted mb-2">Search</p>
                <SearchBox value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" />
              </div>

              {/* CATEGORY */}
              <div className="mb-6">
                <p className="ed-eyebrow ed-muted mb-2">Category</p>
                <SelectBox value={category} onChange={(e) => setCategory(e.target.value)} label="Category">
                  <option value="">All categories</option>
                  {categories.map((item) => (
                    <option key={item._id || item.id} value={item._id || item.id}>
                      {item.name || item.title}
                    </option>
                  ))}
                </SelectBox>
              </div>

              {/* SIZE */}
              <div className="mb-6">
                <p className="ed-eyebrow ed-muted mb-2">Size</p>
                <div className="grid grid-cols-6 gap-2 sm:grid-cols-6">
                  {SIZE_OPTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setSize(size === item ? "" : item)}
                      aria-pressed={size === item}
                      className={`ed-mono h-11 border text-xs font-bold transition-colors ${
                        size === item
                          ? "border-[var(--ed-brown)] bg-[var(--ed-brown)] text-[var(--ed-cream)]"
                          : "ed-hair hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {/* SORT */}
              <div className="mb-8">
                <p className="ed-eyebrow ed-muted mb-2">Sort by</p>
                <div className="grid grid-cols-2 gap-2">
                  {SORT_OPTIONS.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSort(value)}
                      aria-pressed={sort === value}
                      className={`ed-mono h-11 border text-[11px] font-bold uppercase tracking-[0.04em] transition-colors ${
                        sort === value
                          ? "border-[var(--ed-brown)] bg-[var(--ed-brown)] text-[var(--ed-cream)]"
                          : "ed-hair hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    clearFilters();
                    setMobileFilters(false);
                  }}
                  className="ed-btn-line h-14 flex-1 px-4"
                >
                  Clear
                </button>

                <button
                  type="button"
                  onClick={() => setMobileFilters(false)}
                  className="ed-btn h-14 flex-1 px-4"
                >
                  Apply
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
