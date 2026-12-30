import { useEffect, useRef, useState } from "react";

import {
  useSearchParams,
  Link,
} from "react-router-dom";
import { SlidersHorizontal } from "lucide-react";

import api from "@/utils/config";
import FilterDrawer from "@/components/filterDrawer";
import QuickViewModal from "@/components/QuickViewModal";
import ProductCard from "@/components/plp/ProductCard";
import { SplitHeading } from "@/components/home/Reveal";

export default function SearchResultsPage() {

  const [searchParams] =
    useSearchParams();

  const query =
    searchParams.get("q") || "";

  const [products, setProducts] =
    useState([]);
const [isFilterOpen, setIsFilterOpen] =
  useState(false);
  const [quickProduct, setQuickProduct] = useState(null);
  const [loading, setLoading] =
    useState(true);
const [selectedFilters, setSelectedFilters] =
  useState({

    categories: [],

    color: [],

    size: [],

    fabric: [],

    fit: [],

    priceRange: "",

    inStock: false,

    isNew: false,

    onSale: false,

  });
const [categories, setCategories] =
  useState([]);

useEffect(() => {

  const fetchCategories = async () => {

    try {

      const res = await api.get(
        "/categories"
      );

      // GET /categories returns { categories: [...] }
      setCategories(
        Array.isArray(res.data?.categories)
          ? res.data.categories
          : Array.isArray(res.data)
            ? res.data
            : []
      );

    } catch (error) {

      console.error(error);

      setCategories([]);

    }

  };

  fetchCategories();

}, []);



const handleFilterChange = (
  type,
  value
) => {

  setSelectedFilters((prev) => {

    // ARRAY FILTERS
    if (
      Array.isArray(prev[type])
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

    // SINGLE VALUE
    return {
      ...prev,

      [type]: value,
    };

  });

};

// Ignore responses of older requests (typing / re-filtering quickly).
const requestIdRef = useRef(0);

const fetchProducts = async (
  activeFilters = selectedFilters
) => {

  const requestId = ++requestIdRef.current;

  try {

    setLoading(true);

    const params =
      new URLSearchParams();

    // SEARCH
    if (query) {
      params.append("q", query);
    }

    // CATEGORY
    activeFilters.categories.forEach(
      (cat) => {

        params.append(
          "category",
          cat
        );

      }
    );

    // PRICE
    if (
      activeFilters.priceRange
    ) {

      params.append(
        "priceRange",
        activeFilters.priceRange
      );

    }

    // COLOR
    activeFilters.color.forEach(
      (c) => {

        params.append(
          "color",
          c
        );

      }
    );

    // SIZE
    activeFilters.size.forEach(
      (s) => {

        params.append(
          "size",
          s
        );

      }
    );

    // FABRIC
    activeFilters.fabric.forEach(
      (f) => {

        params.append(
          "fabric",
          f
        );

      }
    );

    // FIT
    activeFilters.fit.forEach(
      (f) => {

        params.append(
          "fit",
          f
        );

      }
    );

    // BOOLEAN
    if (
      activeFilters.inStock
    ) {

      params.append(
        "inStock",
        "true"
      );

    }

    if (
      activeFilters.isNew
    ) {

      params.append(
        "isNew",
        "true"
      );

    }

    if (
      activeFilters.onSale
    ) {

      params.append(
        "onSale",
        "true"
      );

    }

    const res = await api.get(
      `/products?${params.toString()}`
    );

    if (requestId !== requestIdRef.current) return;

    setProducts(
      Array.isArray(res.data?.items)
        ? res.data.items
        : []
    );

  } catch (error) {

    if (requestId !== requestIdRef.current) return;

    console.error(error);

    setProducts([]);

  } finally {

    if (requestId === requestIdRef.current) {
      setLoading(false);
    }

  }

};
useEffect(() => {

  if (query.trim()) {

    fetchProducts();

  } else {

    // Nothing to search: don't leave the spinner running forever.
    requestIdRef.current += 1;
    setProducts([]);
    setLoading(false);

  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [query]);

  // How many filters are applied (shown on the Filters button).
  const activeFilterCount = [
    selectedFilters.categories.length > 0,
    !!selectedFilters.priceRange,
    selectedFilters.color.length > 0,
    selectedFilters.size.length > 0,
    selectedFilters.fabric.length > 0,
    selectedFilters.fit.length > 0,
    selectedFilters.inStock,
    selectedFilters.isNew,
    selectedFilters.onSale,
  ].filter(Boolean).length;

  const gridClass =
    "grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4 2xl:grid-cols-5";

  return (
    <section className="min-h-screen text-[var(--ed-brown)]">
      {/* HEADING */}
      <div className="mx-auto max-w-[1500px] px-5 pb-8 pt-8 md:px-10 md:pt-12">
        <p className="ed-eyebrow mb-4 text-[var(--ed-orange)]">[ SEARCH RESULTS ]</p>

        <div
          key={`${query}-${loading ? "l" : products.length}`}
          className="ed-display break-words text-[clamp(40px,7.5vw,116px)] leading-[0.92]"
        >
          <SplitHeading
            as="h1"
            lines={[
              query
                ? loading
                  ? "Searching"
                  : `${products.length} ${products.length === 1 ? "result" : "results"}`
                : "Search",
            ]}
          />
          {query && (
            /* the searched phrase gets the accent colour */
            <SplitHeading as="p" lines={[`“${query}”`]} delay={0.15} className="text-[var(--ed-orange)]" />
          )}
        </div>
      </div>

      {/* CONTROLS */}
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <div className="ed-hair flex flex-wrap items-center gap-4 border-y py-4">
          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className="ed-btn-dark h-12 gap-2.5 px-6"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ed-orange)] px-1.5 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {!loading && (
            <p className="ed-mono text-[12px] font-bold uppercase tracking-[0.06em]">
              Showing {products.length} {products.length === 1 ? "product" : "products"}
            </p>
          )}
        </div>
      </div>

      {/* CONTENT */}
      <div className="mx-auto max-w-[1500px] px-5 pb-24 pt-10 md:px-10">
        {loading && (
          <div className={gridClass} aria-busy="true" aria-label="Loading products">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="ed-cut-tr aspect-[3/4] bg-[var(--ed-tan)]" />
                <div className="mt-4 h-5 w-3/4 bg-[var(--ed-sand)]" />
                <div className="mt-2 h-4 w-1/3 bg-[var(--ed-sand)]" />
              </div>
            ))}
          </div>
        )}

        {!loading && products.length === 0 && (
          <div className="py-8 md:py-14">
            <p className="ed-eyebrow mb-4 text-[var(--ed-orange)]">{query ? "[ NO MATCH ]" : "[ SEARCH ]"}</p>
            <SplitHeading
              lines={query ? ["No products", "found"] : ["Search", "for something"]}
              className="ed-display text-[clamp(40px,7vw,110px)] leading-[0.92]"
            />
            <p className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
              {query
                ? "Try searching with another keyword, or remove a filter."
                : "Use the search in the header to find what you're looking for."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/products" className="ed-btn">
                Browse all products
              </Link>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const empty = {
                      categories: [],
                      color: [],
                      size: [],
                      fabric: [],
                      fit: [],
                      priceRange: "",
                      inStock: false,
                      isNew: false,
                      onSale: false,
                    };
                    setSelectedFilters(empty);
                    fetchProducts(empty);
                  }}
                  className="ed-btn-line"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        )}

        {!loading && products.length > 0 && (
          <div className={gridClass}>
            {products.map((p, i) => (
              <ProductCard key={p.publicId || p._id} product={p} index={i} onQuickAdd={setQuickProduct} />
            ))}
          </div>
        )}
      </div>

      <FilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        selectedFilters={selectedFilters}
        onChange={handleFilterChange}
        onApply={(filters) => {
          // The drawer passes the filters the user just picked; the old code
          // re-fetched with the previous (stale) filters.
          setSelectedFilters(filters);

          fetchProducts(filters);

          setIsFilterOpen(false);
        }}
        categories={categories}
      />

      {quickProduct && <QuickViewModal product={quickProduct} onClose={() => setQuickProduct(null)} />}
    </section>
  );
}
