// src/pages/Cart.jsx

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, animate, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Heart,
  LockKeyhole,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";

import { useCart } from "../state/CartContext.jsx";
import { useWishlist } from "../state/WishlistContext.jsx";
import { getDeliveryDate } from "@/utils/public.js";
import { errorMessage } from "@/utils/session";
import { useGetProductsQuery } from "@/store/api";
import { SplitHeading } from "@/components/home/Reveal";
import { prefersReducedMotion } from "@/components/home/gsap";
import Suggestions from "@/components/Suggestions";

import { BrandSpinner } from "@/components/BrandLoader";

const EASE = [0.16, 1, 0.3, 1];

// Server limit per cart line (400 QUANTITY_LIMIT above this).
const MAX_LINE_QTY = 10;

export default function Cart() {
  const {
    items = [],
    update,
    remove,
    // Only the first cart load shows the skeleton; `loading` is also true
    // while adding/removing, which made the whole cart flash.
    isLoading: loading,
    updatingItemId,
  } = useCart();

  const {
    wishlist = [],
    addToWishlist,
  } = useWishlist();

  // Suggestions shown under the bag (real products, not the ones already in the bag).
  const { data: suggestionData } = useGetProductsQuery({ limit: 12 });

  const [expandedBundles, setExpandedBundles] =
    useState({});

  const [removeModal, setRemoveModal] =
    useState({
      open: false,
      id: null,
      size: null,
      isBundle: false,
      image: null,
      title: "",
    });

  const formatCurrency = useCallback(
    (value) =>
      `₹${Number(value || 0).toLocaleString(
        "en-IN"
      )}`,
    []
  );

  const isBundleItem = useCallback(
    (item) => item?.type === "bundle",
    []
  );

  const getProductPublicId = useCallback(
    (item) =>
      item?.publicId ||
      item?.product?.publicId ||
      null,
    []
  );

  const getBundleCartItemId = useCallback(
    (item) => item?._id || null,
    []
  );

  const getItemImage = useCallback(
    (item) => {
      if (isBundleItem(item)) {
        return (
          item?.bundle?.mainImage ||
          item?.bundle?.images?.[0] ||
          item?.bundleProducts?.[0]?.image ||
          item?.mainImage ||
          "/placeholder.jpg"
        );
      }

      return (
        item?.mainImage ||
        item?.product?.images?.[0] ||
        "/placeholder.jpg"
      );
    },
    [isBundleItem]
  );

  const getItemTitle = useCallback(
    (item) => {
      if (isBundleItem(item)) {
        return (
          item?.bundle?.title ||
          item?.bundleTitle ||
          item?.customBundle?.title ||
          "Bundle"
        );
      }

      return (
        item?.title ||
        item?.product?.title ||
        "Product"
      );
    },
    [isBundleItem]
  );

  const getItemPrice = useCallback(
    (item) => {
      if (isBundleItem(item)) {
        return Number(
          item?.bundle?.price ??
            item?.bundlePrice ??
            item?.customBundle?.price ??
            item?.price ??
            0
        );
      }

      // Current catalogue price first: the price saved on the cart line
      // can be stale after an admin price change.
      return Number(
        item?.product?.price ??
          item?.price ??
          0
      );
    },
    [isBundleItem]
  );

  const getInventory = useCallback(
    (item) => {
      if (isBundleItem(item)) {
        return null;
      }

      return (
        item?.product?.inventory ||
        item?.inventory ||
        null
      );
    },
    [isBundleItem]
  );

const getAvailableForSize = useCallback(
  (item) => {
    if (isBundleItem(item)) {
      const products =
        item?.bundleProducts || [];

      if (!products.length) {
        return Infinity;
      }

      return products.reduce(
        (lowest, product) => {
          const stock = Number(
            product?.inventory?.stock?.[
              product?.size
            ] ?? 0
          );

          return Math.min(
            lowest,
            stock
          );
        },
        Infinity
      );
    }

    const inventory =
      item?.product?.inventory ||
      item?.inventory;

    if (!inventory) {
      return Infinity;
    }

    const stock = Number(
      inventory?.stock?.[item?.size] ?? 0
    );

    const reserved = Number(
      inventory?.reserved || 0
    );

    return Math.max(
      0,
      stock - reserved
    );
  },
  [isBundleItem]
);

  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      getItemPrice(item) *
        Number(item.quantity || 0),
    0
  );

  const recommended = useMemo(() => {
    const inBag = new Set(items.map((it) => (isBundleItem(it) ? "" : String(getProductPublicId(it) || ""))));
    return (suggestionData?.items || [])
      .filter((p) => p.images?.[0] && !inBag.has(String(p.publicId)))
      .slice(0, 8);
  }, [suggestionData, items]);

  // The server charges no extra tax (prices include it) and no shipping.
  const deliveryFee = 0;

  const discount = 0;

  const total =
    subtotal -
    discount;

  const closeRemoveModal = useCallback(
    () => {
      setRemoveModal({
        open: false,
        id: null,
        size: null,
        isBundle: false,
        image: null,
        title: "",
      });
    },
    []
  );

  const openRemoveModal = useCallback(
    ({
      id,
      size = null,
      isBundle = false,
      image = null,
      title = "",
    }) => {
      setRemoveModal({
        open: true,
        id,
        size,
        isBundle,
        image,
        title,
      });
    },
    []
  );

  const handleDecrease = useCallback(
    async (item) => {
      const bundle =
        isBundleItem(item);

      const currentQuantity =
        Number(item.quantity || 0);

      if (currentQuantity <= 1) {
        openRemoveModal({
          id: bundle
            ? getBundleCartItemId(item)
            : getProductPublicId(item),
          size: bundle
            ? null
            : item.size,
          isBundle: bundle,
          image: getItemImage(item),
          title: getItemTitle(item),
        });

        return;
      }

      await update(
        bundle
          ? getBundleCartItemId(item)
          : getProductPublicId(item),
        currentQuantity - 1,
        bundle
          ? null
          : item.size,
        bundle
      );
    },
    [
      update,
      isBundleItem,
      openRemoveModal,
      getBundleCartItemId,
      getProductPublicId,
      getItemImage,
      getItemTitle,
    ]
  );

  const handleIncrease = useCallback(
  async (item) => {
    const isBundle =
      isBundleItem(item);

    const currentQuantity =
      Number(item.quantity || 0);

    if (currentQuantity >= MAX_LINE_QTY) {
      toast.error(
        `You can add up to ${MAX_LINE_QTY} of this item`
      );

      return;
    }

    const available =
      getAvailableForSize(item);

    if (
      Number.isFinite(available) &&
      currentQuantity >= available
    ) {
      toast.error(
        isBundle
          ? "One or more products in this bundle have reached their available stock."
          : `Only ${available} available`
      );

      return;
    }

    await update(
      isBundle
        ? getBundleCartItemId(item)
        : getProductPublicId(item),
      currentQuantity + 1,
      isBundle
        ? null
        : item.size,
      isBundle
    );
  },
  [
    update,
    isBundleItem,
    getAvailableForSize,
    getBundleCartItemId,
    getProductPublicId,
  ]
);

  const handleRemove = useCallback(
    async () => {
      const {
        id,
        size,
        isBundle,
      } = removeModal;

      closeRemoveModal();

      await remove(
        id,
        size,
        isBundle
      );
    },
    [
      removeModal,
      closeRemoveModal,
      remove,
    ]
  );

  const handleMoveToWishlist =
    useCallback(async () => {
      const {
        id,
        size,
        isBundle,
      } = removeModal;

      if (isBundle) {
        closeRemoveModal();

        await remove(
          id,
          null,
          true
        );

        return;
      }

      if (!id) {
        return;
      }

      const publicId = String(id);

      try {
        // Already wishlisted: keep it there (toggling would remove it).
        if (
          !wishlist.includes(publicId)
        ) {
          await addToWishlist(
            publicId
          );
        }

        closeRemoveModal();

        await remove(
          publicId,
          size,
          false
        );
      } catch (error) {
        toast.error(
          errorMessage(
            error,
            "Could not move to wishlist"
          )
        );
      }
    }, [
      removeModal,
      wishlist,
      addToWishlist,
      closeRemoveModal,
      remove,
    ]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1500px] px-5 py-10 md:px-10">
        <div className="animate-pulse">
          <div className="mb-3 h-3 w-24 bg-[var(--ed-sand)]" />
          <div className="mb-12 h-16 w-72 bg-[var(--ed-sand)]" />

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="space-y-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="ed-panel-line flex gap-5 p-5">
                  <div className="ed-cut-tr h-40 w-32 bg-[var(--ed-sand)]" />
                  <div className="flex-1 space-y-4">
                    <div className="h-5 w-56 bg-[var(--ed-sand)]" />
                    <div className="h-4 w-24 bg-[var(--ed-sand)]" />
                    <div className="h-10 w-32 bg-[var(--ed-sand)]" />
                  </div>
                </div>
              ))}
            </div>
            <div className="ed-cut-br h-[460px] bg-[var(--ed-sand)]" />
          </div>
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="text-[var(--ed-brown)]">
        <section className="mx-auto flex min-h-[60vh] max-w-[1500px] flex-col justify-center px-5 py-16 md:px-10">
          <p className="ed-eyebrow mb-5 ed-muted">[ Your bag ]</p>
          <SplitHeading
            lines={["Nothing", "here yet"]}
            className="ed-display text-[clamp(56px,12vw,190px)] text-[var(--ed-brown)]"
          />
          <motion.p {...rise(3)} className="ed-mono ed-muted mt-6 max-w-md text-[13px] leading-[1.7]">
            Your bag is empty. Find something you love and it will wait for you here.
          </motion.p>
          <motion.div {...rise(4)} className="mt-9 flex flex-wrap gap-3">
            <Link to="/products" className="ed-btn h-14 px-9">
              Start shopping
            </Link>
            <Link to="/build-your-look" className="ed-btn-line h-14 px-9">
              Build your look
            </Link>
          </motion.div>
        </section>

        <Suggestions products={recommended} />
      </div>
    );
  }

  return (
    <div className="text-[var(--ed-brown)]">
      <main className="mx-auto w-full max-w-[1500px] px-5 pb-28 pt-8 md:px-10 md:pb-16 md:pt-12 lg:pb-16">
        <header className="ed-hair mb-10 flex flex-col justify-between gap-6 border-b pb-8 sm:flex-row sm:items-end md:mb-14">
          <div>
            <p className="ed-eyebrow ed-muted mb-4">[ Your bag ]</p>
            <div className="flex items-end gap-4">
              <SplitHeading
                as="h1"
                lines={["Your bag"]}
                className="ed-display text-[clamp(44px,8vw,120px)] text-[var(--ed-brown)]"
              />
              <motion.span
                {...rise(2)}
                className="ed-mono mb-2 flex h-10 min-w-10 items-center justify-center rounded-full bg-[var(--ed-orange)] px-3 text-sm font-bold text-white md:mb-4 md:h-12 md:min-w-12 md:text-base"
              >
                {items.length}
              </motion.span>
            </div>
          </div>

          <Link
            to="/products"
            className="ed-mono group flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.02em]"
          >
            <span className="border-b-2 border-[var(--ed-orange)] pb-1">Continue shopping</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </header>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-14">
          {/* ITEMS */}
          <section>
            <motion.div
              {...rise(1)}
              className="ed-panel ed-mono mb-5 flex items-center gap-3 px-5 py-4 text-[11px] uppercase leading-[1.7]"
            >
              <Truck size={18} strokeWidth={1.7} className="shrink-0 text-[var(--ed-orange)]" />
              <p>
                <b>Free shipping</b> on this order. Estimated delivery by <b>{getDeliveryDate()}</b>.
              </p>
            </motion.div>

            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {items.map((item, index) => (
                  <CartItemCard
                    key={
                      isBundleItem(item)
                        ? `bundle-${item._id}`
                        : `${getProductPublicId(item)}-${item.size}`
                    }
                    item={item}
                    index={index}
                    updatingItemId={updatingItemId}
                    expandedBundles={expandedBundles}
                    setExpandedBundles={setExpandedBundles}
                    handleIncrease={handleIncrease}
                    handleDecrease={handleDecrease}
                    openRemoveModal={openRemoveModal}
                    getProductPublicId={getProductPublicId}
                    getBundleCartItemId={getBundleCartItemId}
                    isBundleItem={isBundleItem}
                    getItemImage={getItemImage}
                    getItemTitle={getItemTitle}
                    getItemPrice={getItemPrice}
                    getAvailableForSize={getAvailableForSize}
                    formatCurrency={formatCurrency}
                  />
                ))}
              </AnimatePresence>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <TrustItem icon={<ShieldCheck size={18} strokeWidth={1.7} />} title="Secure payment" />
              <TrustItem icon={<RotateCcw size={18} strokeWidth={1.7} />} title="Easy returns" />
              <TrustItem icon={<PackageCheck size={18} strokeWidth={1.7} />} title="Quality checked" />
            </div>
          </section>

          {/* SUMMARY */}
          <aside>
            <motion.div
              {...rise(2)}
              className="ed-cut-p-tr overflow-hidden bg-[var(--ed-brown)] text-[var(--ed-cream)] lg:sticky lg:top-[112px]"
            >
              <div className="p-7 md:p-8">
                <div className="flex items-center justify-between">
                  <p className="ed-eyebrow text-[var(--ed-tan)]">[ Order summary ]</p>
                  <LockKeyhole size={16} className="text-[var(--ed-tan)]" />
                </div>

                <div className="mt-7 space-y-4">
                  <SummaryRow
                    label={`Subtotal · ${items.length} ${items.length === 1 ? "item" : "items"}`}
                    value={formatCurrency(subtotal)}
                  />
                  <SummaryRow
                    label="Shipping"
                    value={deliveryFee === 0 ? "Free" : formatCurrency(deliveryFee)}
                  />
                  {discount > 0 && (
                    <SummaryRow label="Discount" value={`-${formatCurrency(discount)}`} />
                  )}
                </div>

                <div className="mt-7 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pt-6">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="ed-eyebrow text-[var(--ed-tan)]">Total</p>
                      <p className="ed-mono mt-1 text-[11px] text-[var(--ed-tan)]">Inclusive of all taxes</p>
                    </div>
                    <AnimatedMoney
                      value={total}
                      className="ed-display text-[48px] text-[var(--ed-cream)]"
                    />
                  </div>
                </div>

                <Link
                  to="/checkout"
                  className="ed-btn group mt-8 h-14 w-full hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)]"
                >
                  <LockKeyhole size={15} />
                  Secure checkout
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/products"
                  className="ed-btn-line mt-3 w-full !border-[color-mix(in_srgb,var(--ed-cream)_35%,transparent)] !text-[var(--ed-cream)] hover:!border-[var(--ed-cream)] hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)]"
                >
                  Continue shopping
                </Link>
              </div>

              <div className="ed-mono border-t border-[color-mix(in_srgb,var(--ed-cream)_12%,transparent)] px-7 py-5 text-[11px] leading-[1.7] text-[var(--ed-tan)] md:px-8">
                Pay with UPI, cards, net banking, wallets or Cash on Delivery where available.
              </div>
            </motion.div>
          </aside>
        </div>

        <Suggestions products={recommended} inline />
      </main>

      {/* PHONE: always-visible checkout bar */}
      <div className="ed-hair fixed inset-x-0 bottom-0 z-[9000] border-t bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-[600px] items-center gap-4">
          <div className="min-w-0">
            <p className="ed-eyebrow ed-muted">Total</p>
            <p className="ed-display text-2xl leading-tight">{formatCurrency(total)}</p>
          </div>
          <Link
            to="/checkout"
            className="ed-btn flex-1 gap-2"
          >
            <LockKeyhole size={14} />
            Checkout
          </Link>
        </div>
      </div>

      {/* REMOVE */}
      <AnimatePresence>
        {removeModal.open && (
          <motion.div
            className="fixed inset-0 z-[99999] flex items-end justify-center bg-[color-mix(in_srgb,var(--ed-brown)_60%,transparent)] backdrop-blur-sm sm:items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeRemoveModal}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Remove item"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md bg-[var(--ed-cream)] p-6 text-[var(--ed-brown)] sm:p-8"
            >
              <button
                type="button"
                aria-label="Close"
                onClick={closeRemoveModal}
                className="ed-hair absolute right-4 top-4 flex h-10 w-10 items-center justify-center border transition hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
              >
                <X size={16} />
              </button>

              <h2 className="ed-display text-3xl">Remove item?</h2>
              <p className="ed-mono ed-muted mt-2 text-[12px] leading-[1.7]">Choose what you want to do with this item.</p>

              <div className="ed-panel mt-6 flex gap-4 p-3">
                <img
                  src={removeModal.image || "/placeholder.jpg"}
                  alt=""
                  className="ed-tint h-24 w-20 bg-[var(--ed-tan)] object-cover"
                />
                <div className="flex min-w-0 flex-1 flex-col justify-center">
                  <p className="ed-display line-clamp-3 text-base leading-tight">{removeModal.title}</p>
                  {removeModal.isBundle && (
                    <span className="ed-mono mt-2 w-fit bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-cream)]">
                      Bundle
                    </span>
                  )}
                  {removeModal.size && (
                    <span className="ed-mono ed-muted mt-2 text-[11px] font-bold uppercase">
                      Size {removeModal.size}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-6 grid gap-2.5">
                {!removeModal.isBundle && (
                  <button
                    type="button"
                    onClick={handleMoveToWishlist}
                    className="ed-btn-dark h-14 w-full gap-2"
                  >
                    <Heart size={16} />
                    Move to wishlist
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRemove}
                  className="ed-btn-line h-14 w-full hover:!border-[#C42A1F] hover:!bg-transparent hover:!text-[#C42A1F]"
                >
                  Remove from bag
                </button>
                <button
                  type="button"
                  onClick={closeRemoveModal}
                  className="ed-mono ed-muted h-11 text-[11px] font-bold uppercase transition hover:text-[var(--ed-orange)]"
                >
                  Keep item
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------------------------------------- */

const rise = (i) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.1 + i * 0.07 },
});

function AnimatedMoney({ value, className }) {
  const ref = useRef(null);
  const prev = useRef(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const from = prev.current;
    prev.current = value;

    const show = (v) => {
      el.textContent = `₹${Math.round(v).toLocaleString("en-IN")}`;
    };

    if (from === value || prefersReducedMotion()) {
      show(value);
      return undefined;
    }

    const controls = animate(from, value, { duration: 0.6, ease: EASE, onUpdate: show });
    return () => controls.stop();
  }, [value]);

  return (
    <span ref={ref} className={className}>
      {`₹${Math.round(value).toLocaleString("en-IN")}`}
    </span>
  );
}

const CartItemCard = memo(function CartItemCard({
  item,
  index,
  updatingItemId,
  expandedBundles,
  setExpandedBundles,
  handleIncrease,
  handleDecrease,
  openRemoveModal,
  getProductPublicId,
  getBundleCartItemId,
  isBundleItem,
  getItemImage,
  getItemTitle,
  getItemPrice,
  getAvailableForSize,
  formatCurrency,
}) {
  const bundle = isBundleItem(item);
  const key = bundle ? `bundle-${item._id}` : `${getProductPublicId(item)}-${item.size}`;

  const image = getItemImage(item);
  const title = getItemTitle(item);
  const price = getItemPrice(item);
  const available = getAvailableForSize(item);
  const qty = Number(item.quantity || 0);

  const isAtLimit =
    qty >= MAX_LINE_QTY || (Number.isFinite(available) && qty >= available);

  const itemUpdateId = bundle ? `bundle-${item._id}` : `product-${getProductPublicId(item)}-${item.size}`;
  const isUpdating = updatingItemId === itemUpdateId;

  const stockText = Number.isFinite(available)
    ? available <= 0
      ? "Out of stock"
      : available <= 3
        ? `Only ${available} left`
        : "In stock"
    : "In stock";
  const lowStock = Number.isFinite(available) && available <= 3;

  const href = bundle
    ? !item.isCustomBundle && item.bundle?.publicId
      ? `/collections/${item.bundle.publicId}`
      : "/build-your-look"
    : `/product/${getProductPublicId(item) || ""}`;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -80, transition: { duration: 0.35 } }}
      transition={{ duration: 0.7, ease: EASE, delay: Math.min(index, 5) * 0.06 }}
      className="group ed-panel-line p-3 transition-colors hover:border-[var(--ed-brown)] sm:p-5"
    >
      <div className="flex gap-3 sm:gap-6">
        <Link
          to={href}
          className="ed-cut-tr relative block h-32 w-24 shrink-0 overflow-hidden bg-[var(--ed-tan)] min-[400px]:h-36 min-[400px]:w-28 sm:h-48 sm:w-36"
        >
          <img
            src={image}
            alt={title}
            className="ed-tint h-full w-full object-cover transition duration-700 group-hover:scale-105"
            onError={(e) => {
              e.currentTarget.src = "/placeholder.jpg";
            }}
          />
          {bundle && (
            <span className="ed-mono absolute left-2 top-2 bg-[var(--ed-brown)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--ed-cream)]">
              Bundle
            </span>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <Link to={href} className="min-w-0">
                <h2 className="ed-display line-clamp-2 text-[18px] leading-[1.05] sm:text-[24px]">
                  {title}
                </h2>
              </Link>

              <button
                type="button"
                aria-label="Remove item"
                onClick={() =>
                  openRemoveModal({
                    id: bundle ? getBundleCartItemId(item) : getProductPublicId(item),
                    size: bundle ? null : item.size,
                    isBundle: bundle,
                    image,
                    title,
                  })
                }
                className="ed-hair flex h-9 w-9 shrink-0 items-center justify-center border transition hover:border-[#C42A1F] hover:text-[#C42A1F]"
              >
                <Trash2 size={15} strokeWidth={1.7} />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {bundle ? (
                <>
                  <span className="ed-mono ed-panel px-3 py-1 text-[11px] font-bold uppercase">
                    {item.bundleProducts?.length || 0} items
                  </span>
                  <span className="ed-mono ed-panel px-3 py-1 text-[11px] font-bold uppercase">
                    {item.bundleProducts
                      ?.map((p) => p.size)
                      .filter(Boolean)
                      .join(" · ") || "One size"}
                  </span>
                </>
              ) : (
                item.size && (
                  <span className="ed-mono ed-panel px-3 py-1 text-[11px] font-bold uppercase">
                    Size {item.size}
                  </span>
                )
              )}
              <span
                className={`ed-mono flex items-center gap-1.5 text-[11px] font-bold uppercase ${
                  lowStock ? "text-[#C42A1F]" : "ed-muted"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${lowStock ? "bg-[#C42A1F]" : "bg-[var(--ed-orange)]"}`} />
                {stockText}
              </span>
            </div>

            {!bundle && item.sku && (
              <p className="ed-mono ed-muted mt-2 text-[10px] uppercase">
                SKU {item.sku}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
            <div className="ed-mono flex h-11 items-center border border-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)]">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={isUpdating}
                onClick={() => handleDecrease(item)}
                className="flex h-full w-11 items-center justify-center transition-opacity disabled:cursor-not-allowed disabled:opacity-30"
              >
                {isUpdating ? <BrandSpinner size={16} /> : <Minus size={14} />}
              </button>

              <span className={`w-7 text-center text-[13px] font-bold transition-opacity ${isUpdating ? "opacity-40" : ""}`}>
                {item.quantity}
              </span>

              <button
                type="button"
                aria-label="Increase quantity"
                disabled={isUpdating || isAtLimit}
                onClick={() => handleIncrease(item)}
                className={`flex h-full w-11 items-center justify-center transition-opacity ${
                  isAtLimit ? "cursor-not-allowed opacity-30" : "hover:opacity-60"
                }`}
              >
                {isUpdating ? <BrandSpinner size={16} /> : <Plus size={14} />}
              </button>
            </div>

            <div className="text-right">
              {qty > 1 && <p className="ed-mono ed-muted text-[11px]">{formatCurrency(price)} each</p>}
              <p className="ed-display text-[26px] text-[var(--ed-brown)]">{formatCurrency(price * qty)}</p>
            </div>
          </div>
        </div>
      </div>

      {bundle && item.bundleProducts?.length > 0 && (
        <div className="ed-hair mt-4 border-t pt-4">
          <button
            type="button"
            onClick={() => setExpandedBundles((prev) => ({ ...prev, [key]: !prev[key] }))}
            aria-expanded={!!expandedBundles[key]}
            className="ed-mono ed-muted flex items-center gap-2 text-[11px] font-bold uppercase transition hover:text-[var(--ed-orange)]"
          >
            {expandedBundles[key] ? "Hide items" : "View items"}
            <ChevronDown size={14} className={`transition-transform ${expandedBundles[key] ? "rotate-180" : ""}`} />
          </button>

          <AnimatePresence initial={false}>
            {expandedBundles[key] && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {item.bundleProducts.map((bp, i) => (
                    <div
                      key={`${bp.publicId}-${bp.size}-${i}`}
                      className="ed-panel flex items-center gap-3 p-2.5"
                    >
                      <img
                        src={bp.image || "/placeholder.jpg"}
                        alt={bp.title || "Product"}
                        className="ed-tint h-16 w-12 bg-[var(--ed-tan)] object-cover"
                        onError={(e) => {
                          e.currentTarget.src = "/placeholder.jpg";
                        }}
                      />
                      <div className="min-w-0">
                        <p className="ed-display line-clamp-2 text-[14px] leading-tight">{bp.title || "Product"}</p>
                        <p className="ed-mono ed-muted mt-1 text-[10px] uppercase">
                          {bp.size ? `Size ${bp.size} · ` : ""}Qty {bp.quantity}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.article>
  );
});

function SummaryRow({ label, value }) {
  return (
    <div className="ed-mono flex items-center justify-between gap-5 text-[12px] uppercase">
      <span className="text-[var(--ed-tan)]">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}

function TrustItem({ icon, title }) {
  return (
    <div className="ed-panel-line flex items-center gap-3 px-4 py-3.5">
      <span className="text-[var(--ed-orange)]">{icon}</span>
      <span className="ed-mono text-[11px] font-bold uppercase">{title}</span>
    </div>
  );
}
