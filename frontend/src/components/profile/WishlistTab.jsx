// Profile > My Wishlist. Same logic as before (remove, add to cart, size picker); editorial markup.

import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, RefreshCcw, ShoppingBag, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";

import { useWishlist } from "@/state/WishlistContext";
import { useCart } from "@/state/CartContext";
import { useGetProductsByIdsQuery } from "@/store/api";

import { EASE, EmptyState, Modal, TabHeader, closeBtnClass, formatCurrency } from "./shared";

export default function WishlistTab() {
  const { wishlist, removeFromWishlist, loading: wishlistLoading } = useWishlist();

  const { add } = useCart();

  const wishlistKey = wishlist.join(",");

  const {
    data: productsData,
    isLoading: productsLoading,
    isFetching: productsFetching,
  } = useGetProductsByIdsQuery(wishlistKey, {
    skip: !wishlist.length,
  });

  const products = Array.isArray(productsData?.items) ? productsData.items : [];

  const loading = productsLoading || productsFetching;

  const [selectedProduct, setSelectedProduct] = useState(null);

  const [sizeModalOpen, setSizeModalOpen] = useState(false);

  const [removingId, setRemovingId] = useState(null);

  const handleRemove = async (product) => {
    const publicId = product.publicId;

    if (!publicId) {
      toast.error("Product publicId is missing");
      return;
    }

    try {
      setRemovingId(String(publicId));

      await removeFromWishlist(publicId);
    } finally {
      setRemovingId(null);
    }
  };

  const openCartModal = (product) => {
    const inventory = product.inventory || {};

    const sizes = Object.entries(inventory);

    if (!sizes.length) {
      add(product.publicId);

      toast.success("Added to cart");

      return;
    }

    setSelectedProduct(product);

    setSizeModalOpen(true);
  };

  const handleSize = (size) => {
    if (!selectedProduct) {
      return;
    }

    add(selectedProduct.publicId, size);

    setSizeModalOpen(false);
    setSelectedProduct(null);

    toast.success("Added to cart");
  };

  const availableCount = products.filter((product) => {
    const inventory = Object.values(product.inventory || {});

    return inventory.some((qty) => Number(qty) > 0);
  }).length;

  const closeSizeModal = () => {
    setSizeModalOpen(false);
    setSelectedProduct(null);
  };

  return (
    <div>
      <TabHeader eyebrow="Saved" title="My Wishlist" description="Products you've saved for later.">
        <span className="ed-panel flex h-11 items-center gap-2 px-5 text-[12px] font-bold uppercase">
          <Heart size={15} />
          {products.length} items
        </span>

        {availableCount > 0 && (
          <span className="hidden h-11 items-center bg-[var(--ed-brown)] px-5 text-[12px] font-bold uppercase text-[var(--ed-cream)] sm:flex">
            {availableCount} available
          </span>
        )}
      </TabHeader>

      {loading || wishlistLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="animate-pulse">
              <div className="ed-cut-br aspect-[3/4] bg-[var(--ed-sand)]" />
              <div className="mt-4 h-4 w-3/4 bg-[var(--ed-sand)]" />
              <div className="mt-2 h-4 w-1/3 bg-[var(--ed-sand)]" />
            </div>
          ))}
        </div>
      ) : !products.length ? (
        <EmptyState
          icon={<Heart size={26} />}
          title="Your wishlist is empty"
          description="Save products you love and find them here whenever you're ready."
          action={
            <Link
              to="/products"
              className="ed-btn px-8"
            >
              Explore products
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
          <AnimatePresence initial={false}>
            {products.map((product, index) => {
              const publicId = product.publicId;

              const image = product.images?.[0] || product.mainImage || "";

              const inventory = product.inventory || {};

              const available = Object.values(inventory).some((qty) => Number(qty) > 0);

              const removing = removingId === String(publicId);

              return (
                <motion.article
                  layout
                  key={String(publicId)}
                  initial={{ opacity: 0, y: 32 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.7, ease: EASE, delay: Math.min(index, 5) * 0.05 }}
                  className="group flex flex-col"
                >
                  <div className="relative">
                    <Link
                      to={`/product/${publicId}`}
                      className="ed-cut-br block aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]"
                    >
                      {image ? (
                        <img
                          src={image}
                          alt={product.title || "Product"}
                          loading="lazy"
                          className={`ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105 ${
                            available ? "" : "opacity-60 grayscale-[20%]"
                          }`}
                        />
                      ) : (
                        <div className="ed-muted flex h-full items-center justify-center text-[11px]">No image</div>
                      )}
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleRemove(product)}
                      disabled={removing}
                      aria-label="Remove from wishlist"
                      className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center bg-[var(--ed-cream)] text-[var(--ed-brown)] transition hover:bg-[var(--ed-orange)] hover:text-white disabled:opacity-60"
                    >
                      {removing ? <RefreshCcw size={15} className="animate-spin" /> : <Trash2 size={16} />}
                    </button>
                  </div>

                  <Link to={`/product/${publicId}`} className="mt-4 min-w-0">
                    <h3 className="ed-display line-clamp-2 text-[17px] leading-[1.1] text-[var(--ed-brown)] transition-colors group-hover:text-[var(--ed-orange)]">
                      {product.title}
                    </h3>
                  </Link>

                  <p className="ed-mono mt-1.5 text-[13px] font-bold text-[var(--ed-brown)]">{formatCurrency(product.price)}</p>

                  <button
                    type="button"
                    disabled={!available}
                    onClick={() => openCartModal(product)}
                    className={`mt-4 w-full gap-2 ${
                      available ? "ed-btn-line hover:!border-[var(--ed-orange)] hover:!bg-[var(--ed-orange)] hover:!text-white" : "ed-btn-line"
                    }`}
                  >
                    <ShoppingBag size={15} />
                    {available ? "Add to cart" : "Out of stock"}
                  </button>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* SIZE MODAL */}

      {sizeModalOpen && selectedProduct && (
        <Modal onClose={closeSizeModal} className="max-w-md">
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <div>
                <p className="ed-eyebrow text-[var(--ed-orange)]">[ PRODUCT ]</p>

                <h3 className="ed-display mt-2 text-[clamp(30px,4vw,44px)]">Select size</h3>
              </div>

              <button
                type="button"
                onClick={closeSizeModal}
                aria-label="Close"
                className={closeBtnClass}
              >
                <X size={16} />
              </button>
            </div>

            <div className="ed-panel mt-6 flex gap-4 p-3">
              <img
                src={selectedProduct.images?.[0] || ""}
                alt={selectedProduct.title}
                className="ed-tint ed-cut-tr h-24 w-20 bg-[var(--ed-tan)] object-cover"
              />

              <div className="min-w-0">
                <p className="line-clamp-2 text-[13px] font-bold">{selectedProduct.title}</p>

                <p className="ed-display mt-1 text-lg">{formatCurrency(selectedProduct.price)}</p>
              </div>
            </div>

            {/* SIZES */}
            <div className="mt-6">
              <p className="ed-eyebrow ed-muted mb-3">Available sizes</p>

              {Array.isArray(selectedProduct.sizes) && selectedProduct.sizes.length > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                  {selectedProduct.sizes
                    .filter((size) => size.active !== false)
                    .map((size) => {
                      const sizeName = String(size.name);

                      const qty = Number(selectedProduct.inventory?.stock?.[sizeName] ?? 0);

                      const trackInventory = selectedProduct.inventory?.trackInventory !== false;

                      const allowBackorder = selectedProduct.inventory?.allowBackorder === true;

                      const available = !trackInventory || qty > 0 || allowBackorder;

                      return (
                        <button
                          key={size._id || sizeName}
                          type="button"
                          disabled={!available}
                          onClick={() => handleSize(sizeName)}
                          className={`ed-mono border px-3 py-3 text-[13px] font-bold transition ${
                            available
                              ? "border-[var(--ed-brown)] bg-[var(--ed-cream)] hover:bg-[var(--ed-orange)] hover:border-[var(--ed-orange)] hover:text-white"
                              : "ed-hair ed-sand cursor-not-allowed opacity-50"
                          }`}
                        >
                          <span className="block">{sizeName}</span>

                          <span className="mt-1 block text-[10px] font-bold uppercase opacity-60">
                            {!trackInventory ? "Available" : qty > 0 ? `${qty} left` : allowBackorder ? "Backorder" : "Out"}
                          </span>
                        </button>
                      );
                    })}
                </div>
              ) : (
                <div className="ed-panel p-4 text-center">
                  <p className="text-[12px] font-bold">No sizes available</p>
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
