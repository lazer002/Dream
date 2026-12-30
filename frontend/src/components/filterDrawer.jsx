import React, { useEffect, useMemo, useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";

const PRICE_RANGES = [
  { value: "0-500", label: "Under ₹500" },
  { value: "500-1000", label: "₹500 – ₹1,000" },
  { value: "1000-2000", label: "₹1,000 – ₹2,000" },
  { value: "2000+", label: "₹2,000+" },
];

const COLORS = [
  { value: "red", label: "Red", color: "#EF4444" },
  { value: "black", label: "Black", color: "#080808" },
  { value: "white", label: "White", color: "#FFFFFF" },
  { value: "blue", label: "Blue", color: "#3B82F6" },
];

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

const FABRICS = ["cotton", "linen"];

const FITS = ["oversized", "regular"];

const getActiveFilterCount = (filters = {}) =>
  [
    filters.categories?.length > 0,
    !!filters.priceRange,
    filters.color?.length > 0,
    filters.size?.length > 0,
    filters.fabric?.length > 0,
    filters.fit?.length > 0,
    !!filters.inStock,
    !!filters.isNew,
    !!filters.onSale,
  ].filter(Boolean).length;

const hasActiveFilters = (filters = {}) =>
  getActiveFilterCount(filters) > 0;

const EMPTY_FILTERS = {
  categories: [],
  priceRange: "",
  color: [],
  size: [],
  fabric: [],
  fit: [],
  inStock: false,
  isNew: false,
  onSale: false,
};

export default function Filter({
  categories = [],
  selectedFilters,
  onChange,
  onApply,
  // Optional controlled mode: a page with its own trigger button passes
  // isOpen/onClose (the built-in trigger is then not rendered).
  isOpen: controlledOpen,
  onClose,
}) {
  const isControlled =
    typeof controlledOpen === "boolean";

  const [internalOpen, setInternalOpen] =
    useState(false);

  const isOpen = isControlled
    ? controlledOpen
    : internalOpen;

  const setIsOpen = (open) => {
    if (isControlled) {
      if (!open) onClose?.();
      return;
    }

    setInternalOpen(open);
  };

  const [draftFilters, setDraftFilters] = useState(
    selectedFilters || EMPTY_FILTERS
  );

  const activeFilterCount = useMemo(
    () => getActiveFilterCount(selectedFilters),
    [selectedFilters]
  );

  const draftFilterCount = useMemo(
    () => getActiveFilterCount(draftFilters),
    [draftFilters]
  );

  useEffect(() => {
    if (!isOpen) {
      setDraftFilters(
        selectedFilters || EMPTY_FILTERS
      );
    }
  }, [selectedFilters, isOpen]);

  const toggleValue = (type, value) => {
    setDraftFilters((prev) => {
      if (Array.isArray(prev[type])) {
        return {
          ...prev,
          [type]: prev[type].includes(value)
            ? prev[type].filter(
                (item) => item !== value
              )
            : [...prev[type], value],
        };
      }

      return {
        ...prev,
        [type]: value,
      };
    });
  };

  const clearFilters = () => {
    setDraftFilters({
      ...EMPTY_FILTERS,
      categories: [],
      color: [],
      size: [],
      fabric: [],
      fit: [],
    });
  };

  const applyFilters = () => {
    onApply(draftFilters);
    setIsOpen(false);
  };

  // Escape closes the drawer and the page behind it does not scroll while it is open.
  useEffect(() => {
    if (!isOpen) return undefined;

    const onKey = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const chip = (active) =>
    `ed-mono border px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] transition-colors ${
      active
        ? "border-[var(--ed-brown)] bg-[var(--ed-brown)] text-[var(--ed-cream)]"
        : "ed-hair bg-[var(--ed-cream)] text-[var(--ed-brown)] hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
    }`;

  return (
    <>
      {/* FILTER BUTTON */}

      {!isControlled && (
        <button
          type="button"
          onClick={() => {
            setDraftFilters(selectedFilters || EMPTY_FILTERS);
            setIsOpen(true);
          }}
          className="ed-btn-dark relative h-12 gap-2.5 px-6"
        >
          <SlidersHorizontal className="h-4 w-4" />

          <span className="max-[500px]:hidden">Filter</span>

          {activeFilterCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ed-orange)] px-1.5 text-[10px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>
      )}

      {/* OVERLAY (above the sticky site header) */}

      <div
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-[10040] bg-[color-mix(in_srgb,var(--ed-brown)_55%,transparent)] backdrop-blur-[3px] transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* DRAWER */}

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        aria-hidden={!isOpen}
        className={`
          fixed left-0 top-0 z-[10050] flex h-full w-[400px] max-w-[92vw]
          flex-col bg-[var(--ed-cream)] text-[var(--ed-brown)]
          transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]
          ${isOpen ? "translate-x-0" : "invisible -translate-x-full"}
        `}
      >
        {/* HEADER */}

        <div className="ed-hair flex items-start justify-between border-b px-6 py-6">
          <div>
            <p className="ed-eyebrow text-[var(--ed-orange)]">[ REFINE ]</p>
            <h2 className="ed-display mt-2 text-[34px] leading-none">
              Filters
              {activeFilterCount > 0 && (
                <span className="ed-mono ml-3 inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[var(--ed-orange)] px-2 align-middle text-xs font-bold tracking-normal text-white">
                  {activeFilterCount}
                </span>
              )}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="ed-hair flex h-11 w-11 items-center justify-center border transition hover:border-[var(--ed-brown)] hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
            aria-label="Close filters"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* CONTENT */}

        <div className="flex-1 overflow-y-auto px-6 py-7" data-lenis-prevent>
          <div className="space-y-9">
            {/* CATEGORY */}

            <FilterSection
              title="Category"
              note={draftFilters.categories?.length > 0 ? `${draftFilters.categories.length} selected` : ""}
            >
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const active = draftFilters.categories?.includes(cat.name);

                  return (
                    <button
                      key={cat._id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleValue("categories", cat.name)}
                      className={chip(active)}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </FilterSection>

            {/* PRICE */}

            <FilterSection title="Price">
              <div className="grid grid-cols-2 gap-2">
                {PRICE_RANGES.map((range) => {
                  const active = draftFilters.priceRange === range.value;

                  return (
                    <button
                      key={range.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setDraftFilters((prev) => ({
                          ...prev,
                          priceRange: active ? "" : range.value,
                        }))
                      }
                      className={`ed-mono border px-4 py-3.5 text-left text-[12px] font-bold transition-colors ${
                        active
                          ? "border-[var(--ed-brown)] bg-[var(--ed-brown)] text-[var(--ed-cream)]"
                          : "ed-hair bg-[var(--ed-cream)] text-[var(--ed-brown)] hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                      }`}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            </FilterSection>

            {/* COLOR */}

            <FilterSection title="Color">
              <div className="flex flex-wrap gap-2">
                {COLORS.map((item) => {
                  const active = draftFilters.color?.includes(item.value);

                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleValue("color", item.value)}
                      className={`flex items-center gap-2.5 ${chip(active)}`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full border ${
                          item.value === "white" ? "ed-hair" : "border-[color-mix(in_srgb,var(--ed-brown)_15%,transparent)]"
                        }`}
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </FilterSection>

            {/* SIZE */}

            <FilterSection title="Size">
              <div className="grid grid-cols-3 gap-2">
                {SIZES.map((size) => {
                  const active = draftFilters.size?.includes(size);

                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleValue("size", size)}
                      className={`ed-mono h-12 border text-[12px] font-bold transition-colors ${
                        active
                          ? "border-[var(--ed-brown)] bg-[var(--ed-brown)] text-[var(--ed-cream)]"
                          : "ed-hair bg-[var(--ed-cream)] text-[var(--ed-brown)] hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </FilterSection>

            {/* FABRIC */}

            <FilterSection title="Fabric">
              <div>
                {FABRICS.map((fabric) => (
                  <CheckRow
                    key={fabric}
                    label={fabric}
                    active={draftFilters.fabric?.includes(fabric)}
                    onClick={() => toggleValue("fabric", fabric)}
                  />
                ))}
              </div>
            </FilterSection>

            {/* FIT */}

            <FilterSection title="Fit">
              <div>
                {FITS.map((fit) => (
                  <CheckRow
                    key={fit}
                    label={fit}
                    active={draftFilters.fit?.includes(fit)}
                    onClick={() => toggleValue("fit", fit)}
                  />
                ))}
              </div>
            </FilterSection>

            {/* AVAILABILITY */}

            <FilterSection title="Availability">
              <ToggleRow
                label="In stock only"
                active={!!draftFilters.inStock}
                onClick={() => setDraftFilters((prev) => ({ ...prev, inStock: !prev.inStock }))}
              />
            </FilterSection>

            {/* OFFERS */}

            <FilterSection title="Offers">
              <div>
                <ToggleRow
                  label="New arrivals"
                  active={!!draftFilters.isNew}
                  onClick={() => setDraftFilters((prev) => ({ ...prev, isNew: !prev.isNew }))}
                />
                <ToggleRow
                  label="On sale"
                  active={!!draftFilters.onSale}
                  onClick={() => setDraftFilters((prev) => ({ ...prev, onSale: !prev.onSale }))}
                />
              </div>
            </FilterSection>
          </div>
        </div>

        {/* FOOTER */}

        <div className="ed-hair border-t bg-[var(--ed-cream)] p-5">
          <div className="flex items-center gap-3">
            {hasActiveFilters(draftFilters) && (
              <button
                type="button"
                onClick={clearFilters}
                className="ed-btn-line h-14 flex-1 px-4"
              >
                Clear
              </button>
            )}

            <button
              type="button"
              onClick={applyFilters}
              className="ed-btn h-14 flex-[2] px-4"
            >
              Apply
              {draftFilterCount > 0 && <span className="ml-2">· {draftFilterCount}</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

/* ---------------------------------------------------------------- */

function FilterSection({ title, note, children }) {
  return (
    <section>
      <div className="mb-3.5 flex items-center justify-between">
        <h3 className="ed-display text-[17px] leading-none">{title}</h3>
        {note && <span className="ed-mono ed-muted text-[11px] font-bold">{note}</span>}
      </div>
      {children}
    </section>
  );
}

function CheckRow({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!active}
      className="ed-hair group flex w-full items-center justify-between border-b py-3.5 text-left"
    >
      <span className="ed-mono text-[12px] font-bold uppercase tracking-[0.04em] transition-colors group-hover:text-[var(--ed-orange)]">{label}</span>

      <span
        className={`flex h-6 w-6 items-center justify-center border transition ${
          active
            ? "border-[var(--ed-brown)] bg-[var(--ed-brown)] text-[var(--ed-cream)]"
            : "ed-hair bg-[var(--ed-cream)]"
        }`}
      >
        {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

function ToggleRow({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="switch"
      aria-checked={!!active}
      className="ed-hair group flex w-full items-center justify-between border-b py-3.5 text-left"
    >
      <span className="ed-mono text-[12px] font-bold uppercase tracking-[0.04em] transition-colors group-hover:text-[var(--ed-orange)]">{label}</span>

      <span className={`relative h-7 w-12 transition-colors ${active ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-tan)]"}`}>
        <span
          className={`absolute top-1 h-5 w-5 bg-[var(--ed-cream)] transition-all duration-300 ${
            active ? "left-6" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}
