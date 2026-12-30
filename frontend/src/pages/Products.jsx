// src/pages/Products.jsx

import { Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  ArrowUpDown,
  X,
} from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import QuickViewModal from "@/components/QuickViewModal";

import Filter  from "@/components/filterDrawer";
import ProductCard from "@/components/plp/ProductCard";
import { SplitHeading } from "@/components/home/Reveal";
import { Rise } from "@/components/home/editorial/shared";

import {
  useGetProductsQuery,
  useGetCategoriesQuery,
} from "@/store/api";

// =====================================================
// SKELETON
// =====================================================

function ProductSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="ed-cut-tr aspect-[3/4] w-full bg-[var(--ed-tan)]" />
      <div className="mt-4 h-3 w-1/3 bg-[var(--ed-sand)]" />
      <div className="mt-2 h-5 w-3/4 bg-[var(--ed-sand)]" />
      <div className="mt-2 h-4 w-1/3 bg-[var(--ed-sand)]" />
    </div>
  );
}

const gridClass =
  "mx-auto grid max-w-[1500px] grid-cols-2 gap-x-4 gap-y-10 px-5 pb-14 md:grid-cols-3 md:gap-x-6 md:px-10 lg:grid-cols-4 2xl:grid-cols-5";

// =====================================================
// COMPONENT
// =====================================================

export default function Products() {
  const location = useLocation();

  // ===================================================
  // STATE
  // ===================================================

  const [sort, setSort] =
    useState("newest");

  const [page, setPage] =
    useState(1);

  const [allProducts, setAllProducts] =
    useState([]);

  const [hasMore, setHasMore] =
    useState(true);



  const [selectedProduct, setSelectedProduct] =
    useState(null);

  const [showTopBtn, setShowTopBtn] =
    useState(false);

  const [selectedFilters, setSelectedFilters] =
    useState({
      categories: [],
      priceRange: "",
      color: [],
      size: [],
      fabric: [],
      fit: [],
      inStock: false,
      isNew: false,
      onSale:
        new URLSearchParams(location.search).get("onSale") === "true",
    });

  // ===================================================
  // CATEGORY FROM URL
  // ===================================================

  const categoryFromQuery =
    new URLSearchParams(
      location.search
    ).get("category");

  // ===================================================
  // API PARAMS
  // ===================================================



const apiParams = useMemo(() => {
  const params = {
    limit: 10,
    page,
    sort,
  };

  if (categoryFromQuery) {
    params.category =
      categoryFromQuery.toLowerCase();
  } else if (
    selectedFilters.categories?.length
  ) {
    params.category =
      selectedFilters.categories.join(",");
  }

  if (selectedFilters.priceRange) {
    params.priceRange =
      selectedFilters.priceRange;
  }

  // The backend filters sizes with `size` (sizes.name). Several values
  // are sent as size[0], size[1]... (express/qs turns them into an array;
  // a comma-joined string would match nothing).
  const sizes = selectedFilters.size || [];

  if (sizes.length === 1) {
    params.size = sizes[0];
  } else {
    sizes.forEach((value, index) => {
      params[`size[${index}]`] = value;
    });
  }

  const tags = [
    ...(selectedFilters.color || []),
    ...(selectedFilters.fabric || []),
    ...(selectedFilters.fit || []),
  ];

  if (tags.length) {
    params.tags = tags.join(",");
  }

  if (selectedFilters.inStock) {
    params.inStock = "true";
  }

  if (selectedFilters.isNew) {
    params.isNew = "true";
  }

  if (selectedFilters.onSale) {
    params.onSale = "true";
  }

  return params;
}, [
  page,
  sort,
  categoryFromQuery,
  selectedFilters.categories,
  selectedFilters.priceRange,
  selectedFilters.color,
  selectedFilters.size,
  selectedFilters.fabric,
  selectedFilters.fit,
  selectedFilters.inStock,
  selectedFilters.isNew,
  selectedFilters.onSale,
]);

const {
  data: productsData,
  isLoading,
  isFetching,
  isError,
  error,
  refetch,
} = useGetProductsQuery(apiParams, {
  refetchOnMountOrArgChange: true,
});

  // ===================================================
  // PRODUCTS API
  // ===================================================



  // ===================================================
  // CATEGORIES API
  // ===================================================

  const {
    data: categoriesData,
  } = useGetCategoriesQuery();

  const categories =
    Array.isArray(categoriesData)
      ? categoriesData
      : [];

  // ===================================================
  // MERGE PAGINATION RESULTS
  // ===================================================


useEffect(() => {
  const newProducts = productsData?.items || [];

  setAllProducts((prev) => {
    if (page === 1) {
      return newProducts;
    }

    const existingIds = new Set(
      prev.map(
        (item) =>
          item.publicId || item._id
      )
    );

    const uniqueProducts =
      newProducts.filter(
        (item) =>
          !existingIds.has(
            item.publicId || item._id
          )
      );

    return [
      ...prev,
      ...uniqueProducts,
    ];
  });

  setHasMore(
    Number(productsData?.currentPage || page) <
      Number(productsData?.totalPages || 0)
  );
}, [productsData, page]);


// ADD this effect for filter/sort changes

useEffect(() => {
  setPage(1);
  setHasMore(true);
}, [
  sort,
  categoryFromQuery,
  selectedFilters.categories,
  selectedFilters.priceRange,
  selectedFilters.color,
  selectedFilters.size,
  selectedFilters.fabric,
  selectedFilters.fit,
  selectedFilters.inStock,
  selectedFilters.isNew,
  selectedFilters.onSale,
]);

  // ===================================================
  // INFINITE SCROLL
  // ===================================================

  // Several scroll events can fire before React re-renders with
  // isFetching=true; the ref makes sure only one page is requested.
  const canLoadMoreRef = useRef(false);

  useEffect(() => {
    canLoadMoreRef.current =
      !isFetching &&
      !isLoading &&
      !isError &&
      hasMore;
  }, [isFetching, isLoading, isError, hasMore]);

  useEffect(() => {
    const handleScroll = () => {
      setShowTopBtn(
        window.scrollY > 500
      );

      const nearBottom =
        window.innerHeight +
          window.scrollY >=
        document.documentElement
          .scrollHeight - 300;

      if (
        nearBottom &&
        canLoadMoreRef.current
      ) {
        canLoadMoreRef.current = false;
        setPage((prev) => prev + 1);
      }
    };

    window.addEventListener(
      "scroll",
      handleScroll
    );

    return () =>
      window.removeEventListener(
        "scroll",
        handleScroll
      );
  }, []);

  // ===================================================
  // MODAL
  // ===================================================

  const openModal = (product) => {
    setSelectedProduct(product);
  };

  // ===================================================
  // FILTER
  // ===================================================

  const handleFilterChange = (
    type,
    value
  ) => {
    setPage(1);
    setSelectedFilters(
      (prev) => {
        if (
          Array.isArray(
            prev[type]
          )
        ) {
          return prev[type].includes(
            value
          )
            ? {
                ...prev,
                [type]:
                  prev[type].filter(
                    (v) =>
                      v !== value
                  ),
              }
            : {
                ...prev,
                [type]: [
                  ...prev[type],
                  value,
                ],
              };
        }

        return {
          ...prev,
          [type]: value,
        };
      }
    );
  };

  // ===================================================
  // SCROLL TOP
  // ===================================================

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ===================================================
  // RENDER
  // ===================================================

  // Page title: the category from the link (by its real name), "On sale", or all products.
  const categoryFromLink = categoryFromQuery
    ? categories.find((c) => String(c.slug || "").toLowerCase() === categoryFromQuery.toLowerCase())
    : null;

  const pageTitle = categoryFromQuery
    ? categoryFromLink?.name ||
      categoryFromQuery.charAt(0).toUpperCase() + categoryFromQuery.slice(1)
    : selectedFilters.onSale
      ? "On sale"
      : "All products";

  // The filters that are applied right now, as removable chips (same state the drawer edits).
  const dropValue = (key, value) => () =>
    setSelectedFilters((prev) => ({
      ...prev,
      [key]: prev[key].filter((v) => v !== value),
    }));

  const activeChips = [
    ...(selectedFilters.categories || []).map((v) => ({
      key: `categories-${v}`,
      label: v,
      remove: dropValue("categories", v),
    })),
    ...(selectedFilters.priceRange
      ? [
          {
            key: "price",
            label: selectedFilters.priceRange,
            remove: () => setSelectedFilters((prev) => ({ ...prev, priceRange: "" })),
          },
        ]
      : []),
    ...["color", "size", "fabric", "fit"].flatMap((key) =>
      (selectedFilters[key] || []).map((v) => ({
        key: `${key}-${v}`,
        label: v,
        remove: dropValue(key, v),
      }))
    ),
    ...[
      ["inStock", "In stock"],
      ["isNew", "New"],
      ["onSale", "On sale"],
    ]
      .filter(([key]) => selectedFilters[key])
      .map(([key, label]) => ({
        key,
        label,
        remove: () => setSelectedFilters((prev) => ({ ...prev, [key]: false })),
      })),
  ];

  const clearAllFilters = () =>
    setSelectedFilters({
      categories: [],
      priceRange: "",
      color: [],
      size: [],
      fabric: [],
      fit: [],
      inStock: false,
      isNew: false,
      onSale: false,
    });

  return (
    <div className="relative min-h-screen text-[var(--ed-brown)]">
      {/* ================================================
          CONTROLS
      ================================================= */}

      {/* HEADING */}

      <header className="mx-auto max-w-[1500px] px-5 pb-8 pt-8 md:px-10 md:pt-12">
        <Rise y={16}>
          <p className="ed-eyebrow mb-4 text-[var(--ed-orange)]">[ SHOP ]</p>
        </Rise>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SplitHeading
            key={pageTitle}
            as="h1"
            lines={[pageTitle]}
            className="ed-display text-[clamp(44px,8vw,120px)] leading-[0.9]"
          />

          {typeof productsData?.total === "number" && (
            <p className="ed-mono pb-2 text-[12px] font-bold uppercase tracking-[0.06em]">
              <span className="text-[var(--ed-orange)]">{productsData.total}</span>{" "}
              {productsData.total === 1 ? "style" : "styles"}
            </p>
          )}
        </div>
      </header>

      {/* ================================================
          CONTROLS
      ================================================= */}

      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <div className="ed-hair border-y py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Filter
                categories={categories}
                selectedFilters={selectedFilters}
                onChange={handleFilterChange}
                onApply={(filters) => {
                  setSelectedFilters(filters);
                  setPage(1);
                  setHasMore(true);
                  setAllProducts([]);
                }}
              />

              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.remove}
                  aria-label={`Remove filter ${chip.label}`}
                  className="ed-mono ed-hair group flex h-12 items-center gap-2 border bg-[var(--ed-sand)] px-4 text-[11px] font-bold uppercase tracking-[0.04em] transition hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                >
                  {chip.label}
                  <X className="h-3.5 w-3.5 transition group-hover:rotate-90" />
                </button>
              ))}

              {activeChips.length > 1 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="ed-mono h-12 px-2 text-[11px] font-bold uppercase tracking-[0.06em] underline underline-offset-4 transition hover:text-[var(--ed-orange)]"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="w-full sm:w-60">
              <Select
                value={sort}
                onValueChange={(value) => {
                  setSort(value);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  aria-label="Sort products"
                  className="ed-mono h-12 w-full justify-start gap-3 rounded-none border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)] bg-[var(--ed-cream)] px-5 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ed-brown)] shadow-none transition-colors hover:border-[var(--ed-orange)] focus:ring-0 focus:border-[var(--ed-orange)] [&>svg]:!h-4 [&>svg]:!w-4 [&>svg:last-child]:ml-auto"
                >
                  <ArrowUpDown className="h-4 w-4 shrink-0" />

                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>

                <SelectContent className="ed-mono rounded-none border-[color-mix(in_srgb,var(--ed-brown)_30%,transparent)] bg-[var(--ed-cream)] text-[var(--ed-brown)] shadow-none">
                  {[
                    ["newest", "Newest"],
                    ["low-high", "Price: Low to High"],
                    ["high-low", "Price: High to Low"],
                    ["popular", "Popular"],
                  ].map(([value, label]) => (
                    <SelectItem
                      key={value}
                      value={value}
                      className="rounded-none text-[11px] font-bold uppercase tracking-[0.04em] focus:bg-[var(--ed-brown)] focus:text-[var(--ed-cream)]"
                    >
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      <div className="h-8 md:h-10" />

      {/* ================================================
          PRODUCTS
      ================================================= */}

      <div className={gridClass}>
        {allProducts.map((p, i) => (
          <ProductCard
            key={p.publicId || p._id}
            product={p}
            index={i}
            onQuickAdd={openModal}
          />
        ))}
      </div>

      {/* ================================================
          LOADING
      ================================================= */}

      {(isLoading ||
        (isFetching &&
          page > 1)) && (
        <div className={gridClass}>
          {Array.from({
            length: 8,
          }).map((_, i) => (
            <ProductSkeleton
              key={i}
            />
          ))}
        </div>
      )}

      {/* ================================================
          EMPTY
      ================================================= */}

      {!isLoading &&
        !isFetching &&
        allProducts.length === 0 && (
          <div className="mx-auto max-w-[1500px] px-5 py-12 md:px-10 md:py-20">
            <p className="ed-eyebrow mb-4 text-[var(--ed-orange)]">
              {isError ? "[ ERROR ]" : "[ NO MATCH ]"}
            </p>
            <SplitHeading
              lines={isError ? ["Couldn't", "load products"] : ["No products", "found"]}
              className="ed-display text-[clamp(40px,8vw,120px)] leading-[0.9]"
            />
            <p className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
              {isError
                ? "Something went wrong while loading. Please try again."
                : "Nothing matches these filters. Try removing one or browse everything."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {isError ? (
                <button type="button" onClick={() => refetch()} className="ed-btn">
                  Try again
                </button>
              ) : (
                activeChips.length > 0 && (
                  <button type="button" onClick={clearAllFilters} className="ed-btn">
                    Clear filters
                  </button>
                )
              )}
              <Link to="/products" className="ed-btn-line">
                Browse all
              </Link>
            </div>
          </div>
        )}

      {!isLoading && !isFetching && !hasMore && allProducts.length > 0 && (
        <div className="pb-16 pt-2 text-center">
          <div className="mx-auto mb-5 h-px w-12 bg-[var(--ed-orange)]" />
          <p className="ed-eyebrow ed-muted">You've seen everything</p>
        </div>
      )}

      {/* ================================================
          QUICK VIEW (same as the header search)
      ================================================= */}

      {selectedProduct && (
        <QuickViewModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}



      {/* ================================================
          TOP BUTTON
      ================================================= */}

      <AnimatePresence>
        {showTopBtn && (
          <motion.button
            key="top"
            type="button"
            onClick={scrollToTop}
            initial={{ opacity: 0, y: 24, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.8 }}
            transition={{ duration: 0.35 }}
            className="ed-cut-tl fixed bottom-6 right-5 z-50 flex h-14 w-14 items-center justify-center bg-[var(--ed-orange)] text-white transition-colors hover:bg-[var(--ed-brown)] md:bottom-8 md:right-8"
            aria-label="Back to top"
            title="Back to top"
          >
            <ArrowUp className="h-5 w-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}