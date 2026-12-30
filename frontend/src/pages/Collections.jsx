// src/pages/Collections.jsx
//
// All bundles ("Get the look"). New look; the bundle loading, size picking and add-bundle logic is unchanged.

import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

import BundleModal from "@/components/BundleModal";
import { SplitHeading } from "@/components/home/Reveal";
import { useCart } from "@/state/CartContext";
import { useGetBundlesQuery } from "@/store/api";

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

const BundlesPage = () => {
  const { addBundleToCart } = useCart();
  const navigate = useNavigate();

  const {
    data,
    isLoading: loading,
    isError,
    refetch,
  } = useGetBundlesQuery({
    // The API defaults to 10 bundles per page; this page has no
    // pagination, so ask for the maximum the API allows.
    limit: 100,
  });

  const bundles = data?.items || data?.bundles || [];

  const [isOpen, setIsOpen] = useState(false);
  const [selectedBundle, setSelectedBundle] = useState(null);
  const [selectedSizes, setSelectedSizes] = useState({});

  const fmt = (v) => Number(v || 0).toLocaleString("en-IN");

  const openBundleModal = (bundle) => {
    setSelectedBundle(bundle);

    const initialSizes = (bundle.products || []).reduce((acc, product) => {
      acc[product._id] = "";
      return acc;
    }, {});

    setSelectedSizes(initialSizes);
    setIsOpen(true);
  };

  const handleSizeChange = (productId, size) => {
    setSelectedSizes((prev) => ({
      ...prev,
      [productId]: size,
    }));
  };

  const [addingBundle, setAddingBundle] = useState(false);

  const handleAddBundle = async () => {
    if (!selectedBundle || addingBundle) return;

    setAddingBundle(true);
    const added = await addBundleToCart(selectedBundle, selectedSizes).finally(() => setAddingBundle(false));

    // Keep the modal (and the chosen sizes) open if adding failed.
    if (added === false) return;

    setIsOpen(false);
    setSelectedBundle(null);
  };

  if (isError) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-[1500px] flex-col justify-center px-5 py-16 text-[var(--ed-brown)] md:px-10">
        <p className="ed-eyebrow mb-5 text-[var(--ed-orange)]">[ COLLECTIONS ]</p>
        <SplitHeading
          lines={["Couldn't", "load bundles"]}
          className="ed-display text-[clamp(44px,9vw,140px)] leading-[0.9]"
        />
        <motion.div {...rise(3)} className="mt-8">
          <button onClick={() => refetch()} className="ed-btn">
            Try again
          </button>
        </motion.div>
      </section>
    );
  }

  return (
    <div className="min-h-screen text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1500px] px-5 pb-24 pt-8 md:px-10 md:pt-12">
        {/* HEADER */}
        <header className="ed-hair mb-10 flex flex-col justify-between gap-8 border-b pb-10 lg:mb-14 lg:flex-row lg:items-end">
          <div>
            <motion.p {...rise(0)} className="ed-eyebrow mb-4 text-[var(--ed-orange)]">
              [ CURATED COLLECTIONS ]
            </motion.p>
            <div className="flex items-end gap-4">
              <SplitHeading
                as="h1"
                lines={["Get the", "look"]}
                className="ed-display text-[clamp(48px,9vw,150px)] leading-[0.88]"
              />
              {bundles.length > 0 && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.6, ease: EASE, delay: 0.4 }}
                  className="ed-mono mb-2 flex h-10 min-w-10 items-center justify-center rounded-full bg-[var(--ed-orange)] px-3 text-sm font-bold text-white md:mb-5 md:h-12 md:min-w-12 md:text-base"
                >
                  {bundles.length}
                </motion.span>
              )}
            </div>

            <motion.p {...rise(4)} className="ed-mono mt-6 max-w-2xl text-[13px] leading-[1.7]">
              Complete outfits carefully curated by ENDPOINT. Save more when purchased as a complete look and discover
              pieces that are designed to work perfectly together.
            </motion.p>
          </div>

          <motion.div {...rise(5)}>
            <button onClick={() => navigate("/build-your-look")} className="ed-btn group h-14 gap-3 px-8">
              Build your own look
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </motion.div>
        </header>

        {/* LOADING */}
        {loading && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="ed-cut-tr h-[520px] animate-pulse bg-[var(--ed-tan)] md:h-[620px]" />
            ))}
          </div>
        )}

        {/* EMPTY */}
        {!loading && bundles.length === 0 && (
          <div className="py-16 text-center">
            <h2 className="ed-display text-[clamp(32px,4.4vw,64px)]">No collections yet</h2>
            <p className="ed-mono ed-muted mt-3 text-[13px]">No collections available right now.</p>
          </div>
        )}

        {/* BUNDLES */}
        {!loading && bundles.length > 0 && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {bundles.map((bundle, index) => {
              const image =
                bundle.mainImages?.[0] ||
                bundle.products?.find((p) => p.images?.length)?.images?.[0] ||
                "/images/placeholder.png";

              const oldPrice = Number(bundle.oldPrice || 0);
              const price = Number(bundle.price || 0);
              const savings = oldPrice > price ? oldPrice - price : 0;

              return (
                <motion.div
                  key={bundle.publicId}
                  initial={{ opacity: 0, y: 60 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "0px 0px -8% 0px" }}
                  transition={{ duration: 0.9, ease: EASE, delay: (index % 3) * 0.1 }}
                >
                  <Link to={`/collections/${bundle.publicId}`} className="group block">
                    <article className="ed-cut-tr relative h-[540px] overflow-hidden bg-[var(--ed-brown)] md:h-[620px]">
                      <img
                        src={image}
                        alt={bundle.title}
                        loading="lazy"
                        onError={(e) => {
                          if (e.currentTarget.dataset.fallback) return;
                          e.currentTarget.dataset.fallback = "1";
                          e.currentTarget.src = "/images/placeholder.png";
                        }}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105 [filter:sepia(0.1)]"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-[color-mix(in_srgb,var(--ed-brown)_92%,transparent)] via-[color-mix(in_srgb,var(--ed-brown)_30%,transparent)] via-45% to-transparent" />

                      <div className="absolute left-5 right-5 top-5 flex items-center justify-between">
                        <span className="ed-mono bg-[var(--ed-cream)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ed-brown)]">
                          Bundle
                        </span>

                        {bundle.discount > 0 && oldPrice > price && (
                          <span className="ed-mono mr-[18%] bg-[var(--ed-orange)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                            {Math.round(bundle.discount)}% off
                          </span>
                        )}
                      </div>

                      <div className="absolute inset-x-0 bottom-0 p-6 text-[var(--ed-cream)] md:p-7">
                        <h2 className="ed-display max-w-[320px] text-[clamp(34px,3.4vw,52px)] transition-colors duration-300 group-hover:text-[var(--ed-orange)]">
                          {bundle.title}
                        </h2>

                        <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="ed-mono text-[22px] font-bold">₹{fmt(price)}</span>
                          {oldPrice > price && (
                            <span className="ed-mono text-[13px] line-through opacity-60">₹{fmt(oldPrice)}</span>
                          )}
                          {savings > 0 && (
                            <span className="ed-mono bg-[var(--ed-orange)] px-2 py-1 text-[10px] font-bold uppercase text-white">
                              Save ₹{fmt(savings)}
                            </span>
                          )}
                        </div>

                        <p className="ed-mono mt-4 line-clamp-2 max-w-[340px] text-[12px] leading-[1.7] opacity-80">
                          {bundle.description ||
                            "Premium pieces curated together for effortless everyday styling."}
                        </p>

                        <div className="mt-6 flex items-center justify-between gap-3">
                          <div className="flex items-center">
                            <div className="flex -space-x-3">
                              {(bundle.products || []).slice(0, 4).map((product) => (
                                <img
                                  key={product._id}
                                  src={product.images?.[0] || "/images/placeholder.png"}
                                  alt={product.title || "Product"}
                                  loading="lazy"
                                  onError={(e) => {
                                    if (e.currentTarget.dataset.fallback) return;
                                    e.currentTarget.dataset.fallback = "1";
                                    e.currentTarget.src = "/images/placeholder.png";
                                  }}
                                  className="h-14 w-14 border-2 border-[var(--ed-cream)] bg-[var(--ed-tan)] object-cover transition-transform duration-500 group-hover:translate-x-1"
                                />
                              ))}
                            </div>
                            <span className="ed-mono ml-3 whitespace-nowrap text-[11px] font-bold uppercase opacity-70">
                              {bundle.products?.length || 0} items
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              openBundleModal(bundle);
                            }}
                            className="ed-btn h-12 shrink-0 px-6 hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)]"
                          >
                            Choose sizes
                          </button>
                        </div>
                      </div>
                    </article>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* BUNDLE SIZE MODAL */}
      <BundleModal
        open={isOpen}
        onOpenChange={setIsOpen}
        bundle={selectedBundle}
        sizes={selectedSizes}
        onSizeChange={handleSizeChange}
        onAdd={handleAddBundle}
        adding={addingBundle}
        onViewDetails={(b) => navigate(`/collections/${b.publicId}`)}
      />
    </div>
  );
};

export default BundlesPage;
