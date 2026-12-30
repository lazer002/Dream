// src/pages/ProductDetail.jsx
//
// Product page. Layout: big scrolling photo gallery on the left, a sticky buy panel on the right,
// then the details (offers + accordion), a "build a look" banner, related and recently viewed items.
// Animations: Framer Motion (entrance, size pill, accordion, sticky bar) + GSAP (photo parallax).
// Cart, wishlist, buy-now, notify-me and size/stock logic are unchanged.

import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion, useInView } from "framer-motion";
import toast from "react-hot-toast";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  CreditCard,
  Copy,
  Gift,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";

import { useCart } from "../state/CartContext.jsx";
import { useWishlist } from "../state/WishlistContext.jsx";
import RecentlyViewed from "@/components/RecentlyViewed";
import RelatedProducts from "@/components/RelatedProducts.jsx";
import Gallery from "@/components/pdp/Gallery";
import StickyBuyBar from "@/components/pdp/StickyBuyBar";
import PdpAccordion, { buildSections } from "@/components/pdp/PdpAccordion";
import CrossBands from "@/components/home/CrossBands";
import { SplitHeading, Magnetic } from "@/components/home/Reveal";
import { useLenisSync } from "@/components/home/gsap";

import { useGetProductQuery } from "@/store/api";

const EASE = [0.16, 1, 0.3, 1];
const MAX_QTY = 10;

// XS, S, M, L, XL, XXL... in the usual order (unknown sizes keep their place at the end).
const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "3XL", "4XL"];
const sortSizes = (sizes = []) =>
  [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(String(a?.name).toUpperCase());
    const ib = SIZE_ORDER.indexOf(String(b?.name).toUpperCase());
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

const inr = (v) => `₹ ${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const plain = (html) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const rise = (i) => ({
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.85, ease: EASE, delay: 0.2 + i * 0.07 },
});

const OFFERS = [
  { text: "Extra 10% off on purchase of ₹ 2,999", code: "NORETURN" },
  { text: "Extra 10% off on purchase of ₹ 3,299", code: "LEVI10" },
];

function OfferCard({ text, code }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Code copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the code");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: EASE }}
      className="ed-panel-line flex items-center gap-4 p-4 transition hover:border-[var(--ed-orange)] md:p-5"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white">
        <Gift className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="ed-display text-[19px] leading-[1.05]">{text}</p>
        <p className="ed-mono ed-muted mt-1.5 text-[11px] font-bold uppercase">Code {code}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        className="ed-btn-line !h-10 shrink-0 !gap-2 !px-4 !text-[11px]"
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "Copied" : "Copy"}
      </button>
    </motion.div>
  );
}

export default function ProductDetail() {
  const { wishlist, addToWishlist, removeFromWishlist } = useWishlist();

  const { publicId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { add } = useCart();

  // Keeps GSAP ScrollTrigger in step with the Lenis smooth scroll.
  useLenisSync();

  // =====================================================
  // DATA
  // =====================================================

  const {
    data: product,
    isLoading: loading,
    isError: productError,
  } = useGetProductQuery(publicId, {
    skip: !publicId,
    refetchOnMountOrArgChange: 60,
  });

  // =====================================================
  // STATE
  // =====================================================

  const [selectedSize, setSelectedSize] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [activePhoto, setActivePhoto] = useState(0);
  const [showRequest, setShowRequest] = useState(false);
  const [request, setRequest] = useState({ email: "", size: "" });

  const fromBuildYourLook = location.state?.fromBuildYourLook === true;

  // The main Add to bag button: when it scrolls out of view the sticky bar takes over.
  const ctaRef = useRef(null);
  const ctaVisible = useInView(ctaRef, { margin: "0px 0px -80px 0px" });

  // Reset when the product changes.
  useEffect(() => {
    setActivePhoto(0);
    setSelectedSize("");
    setQty(1);
    setAdded(false);
  }, [publicId]);

  // =====================================================
  // PRODUCT REQUEST (notify me)
  // =====================================================

  const handleRequestSubmit = async () => {
    if (!request.email || !request.size) {
      toast.error("Please fill all fields");
      return;
    }

    try {
      const { default: api } = await import("@/utils/config");

      await api.post("/product-request", {
        productId: product.publicId,
        email: request.email,
        size: request.size,
      });

      toast.success("We’ll notify you when available 🚀");
      setShowRequest(false);
      setRequest({ email: "", size: "" });
    } catch (err) {
      console.error(err);
      toast.error("Failed to send request");
    }
  };

  // =====================================================
  // NOT FOUND / LOADING
  // =====================================================

  if (!loading && (!product || productError)) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4 text-[var(--ed-brown)]">
        <div className="max-w-md text-center">
          <p className="ed-display text-[120px] leading-none text-[var(--ed-orange)]">404</p>
          <h1 className="ed-display mt-2 text-3xl md:text-4xl">Product not found</h1>
          <p className="ed-mono ed-muted mb-8 mt-3 text-[12px] leading-[1.8]">
            The product you're looking for may have been removed, renamed, or is temporarily unavailable.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <button
              onClick={() => navigate(-1)}
              className="ed-btn-line"
            >
              Go back
            </button>
            <button
              onClick={() => navigate("/products")}
              className="ed-btn"
            >
              Browse products
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1500px] animate-pulse px-5 py-8 md:px-10">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 aspect-[4/5] bg-[var(--ed-sand)]" />
            <div className="hidden aspect-[3/4] bg-[var(--ed-sand)] lg:block" />
            <div className="hidden aspect-[3/4] bg-[var(--ed-sand)] lg:block" />
          </div>
          <div className="space-y-5">
            <div className="h-3 w-28 bg-[var(--ed-sand)]" />
            <div className="h-12 w-4/5 bg-[var(--ed-sand)]" />
            <div className="h-12 w-2/3 bg-[var(--ed-sand)]" />
            <div className="h-8 w-40 bg-[var(--ed-sand)]" />
            <div className="flex gap-3 pt-6">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 w-16 bg-[var(--ed-sand)]" />
              ))}
            </div>
            <div className="h-14 bg-[var(--ed-sand)]" />
            <div className="h-14 bg-[var(--ed-sand)]" />
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // DERIVED VALUES
  // =====================================================

  const images =
    Array.isArray(product?.images) && product.images.length ? product.images : ["/images/placeholder.png"];

  const price = Number(product?.price ?? 0);
  const oldPrice = Number(product?.oldPrice) > price ? Number(product.oldPrice) : 0;
  const off = oldPrice ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;

  const activeSizes = sortSizes(product?.sizes?.filter((size) => size.active !== false) || []);

  const getSizeQty = (name) =>
    Number(product?.inventory?.[name] ?? product?.inventory?.stock?.[name] ?? 0);

  const availableSizes = activeSizes.filter(({ name }) => getSizeQty(name) > 0);
  const isOutOfStock = activeSizes.length > 0 && availableSizes.length === 0;
  const totalLeft = availableSizes.reduce((sum, { name }) => sum + getSizeQty(name), 0);

  const selectedQty = selectedSize ? getSizeQty(selectedSize) : 0;
  const maxQty = selectedSize ? Math.max(1, Math.min(selectedQty, MAX_QTY)) : 1;

  const productId = String(product.publicId);
  const wishlisted = wishlist.includes(productId);

  // The single-product API may send just the category id (a string); only show a real name.
  const categoryName = typeof product.category === "object" ? product.category?.name : null;
  const categoryKey = typeof product.category === "object" ? product.category?.slug || categoryName : null;

  const shortText = plain(product.shortDescription) || plain(product.description);
  const shortDescription = shortText.length > 200 ? `${shortText.slice(0, 197).trimEnd()}…` : shortText;

  // =====================================================
  // ACTIONS
  // =====================================================

  const needsSize = () => {
    if (isOutOfStock) {
      toast.error("Product is out of stock");
      return true;
    }
    return false;
  };

  const handleAddToCart = async () => {
    if (needsSize() || adding) return;

    if (availableSizes.length > 0 && !selectedSize) {
      toast.error("Please select a size before adding to cart.");
      return;
    }

    setAdding(true);
    try {
      const ok = await add(product.publicId, selectedSize || null, qty);
      if (ok !== false) {
        setAdded(true);
        setTimeout(() => setAdded(false), 1800);
      }
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNow = async () => {
    if (needsSize() || adding) return;

    if (availableSizes.length > 0 && !selectedSize) {
      toast.error("Please select a size before buying.");
      return;
    }

    setAdding(true);
    try {
      const ok = await add(product.publicId, selectedSize || null, qty);
      if (ok !== false) navigate("/checkout");
    } finally {
      setAdding(false);
    }
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (wishlisted) removeFromWishlist(productId);
    else addToWishlist(productId);
  };

  const addLabel = added ? "Added" : adding ? "Adding…" : "Add to bag";

  const badge = (
    <>
      {off > 0 && !isOutOfStock && (
        <span className="ed-mono absolute left-4 top-4 z-10 bg-[var(--ed-orange)] px-3 py-1.5 text-[11px] font-bold uppercase text-white">
          {off}% off
        </span>
      )}
      {isOutOfStock && (
        <span className="ed-mono absolute left-4 top-4 z-10 bg-[var(--ed-brown)] px-3 py-1.5 text-[11px] font-bold uppercase text-[var(--ed-cream)]">
          Sold out
        </span>
      )}
    </>
  );

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div key={publicId} className="text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1500px] px-5 pt-5 md:px-10 md:pt-8">
        {/* back / breadcrumb */}
        <div className="ed-mono ed-muted mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] uppercase md:mb-8">
          {fromBuildYourLook ? (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 font-bold transition hover:text-[var(--ed-orange)]"
            >
              <ChevronLeft className="h-4 w-4" />
              Back to your look
            </button>
          ) : (
            <>
              <Link to="/" className="transition hover:text-[var(--ed-orange)]">
                Home
              </Link>
              <span>/</span>
              {categoryName && (
                <>
                  <Link
                    to={`/products?category=${encodeURIComponent(categoryKey)}`}
                    className="transition hover:text-[var(--ed-orange)]"
                  >
                    {categoryName}
                  </Link>
                  <span>/</span>
                </>
              )}
              <span className="line-clamp-1 max-w-[50vw] text-[var(--ed-brown)]">{product.title}</span>
            </>
          )}
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-14">
          {/* PHOTOS */}
          <Gallery images={images} title={product.title} badge={badge} onActiveChange={setActivePhoto} />

          {/* BUY PANEL */}
          <div className="lg:sticky lg:top-[112px] lg:max-h-[calc(100svh-132px)] lg:overflow-y-auto lg:pb-4 lg:pr-1 lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden">
            <motion.div {...rise(0)} className="flex items-center justify-between">
              <p className="ed-eyebrow">[ {categoryName || "ENDPOINT"} ]</p>
              <p className="ed-display hidden text-lg text-[var(--ed-orange)] lg:block">
                {String(activePhoto + 1).padStart(2, "0")}
                <span className="ed-muted"> / {String(images.length).padStart(2, "0")}</span>
              </p>
            </motion.div>

            <SplitHeading
              as="h1"
              lines={[product.title]}
              delay={0.1}
              className="ed-display mt-3 text-[clamp(38px,4.2vw,72px)]"
            />

            <motion.div {...rise(2)} className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="ed-mono text-3xl font-bold tracking-tight md:text-[32px]">{inr(price)}</span>
              {oldPrice > 0 && (
                <>
                  <span className="ed-mono ed-muted text-base line-through">{inr(oldPrice)}</span>
                  <span className="ed-mono bg-[var(--ed-orange)] px-2.5 py-1 text-[11px] font-bold uppercase text-white">
                    {off}% off
                  </span>
                </>
              )}
            </motion.div>
            <motion.p {...rise(3)} className="ed-mono ed-muted mt-1.5 text-[11px]">
              Inclusive of all taxes
            </motion.p>

            {/* stock */}
            <motion.div {...rise(3)} className="mt-4 flex items-center gap-2">
              {isOutOfStock ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-[var(--ed-tan)]" />
                  <span className="ed-mono ed-muted text-[11px] font-bold uppercase">Out of stock</span>
                </>
              ) : (
                <>
                  <span className={`h-2 w-2 rounded-full ${totalLeft > 0 && totalLeft <= 3 ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-brown)]"}`} />
                  <span
                    className={`ed-mono text-[11px] font-bold uppercase ${
                      totalLeft > 0 && totalLeft <= 3 ? "text-[var(--ed-orange)]" : ""
                    }`}
                  >
                    {totalLeft > 0 && totalLeft <= 3 ? `Only ${totalLeft} left` : "In stock"}
                  </span>
                </>
              )}
            </motion.div>

            {shortDescription && (
              <motion.p {...rise(4)} className="ed-mono ed-muted mt-4 line-clamp-3 text-[12px] leading-[1.8] lg:hidden lg:[@media(min-height:900px)]:block">
                {shortDescription}
              </motion.p>
            )}

            {/* SIZES */}
            {activeSizes.length > 0 && (
              <motion.div {...rise(5)} className="mt-6">
                <div className="flex items-baseline justify-between">
                  <p className="ed-eyebrow">[ Select size ]</p>
                  <p className="ed-mono ed-muted text-[11px]">
                    {selectedSize ? (
                      <>
                        Size <b className="text-[var(--ed-brown)]">{selectedSize}</b> · {selectedQty} available
                      </>
                    ) : (
                      "Pick a size to continue"
                    )}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {activeSizes.map(({ name }) => {
                    const count = getSizeQty(name);
                    const available = count > 0;
                    const selected = selectedSize === name;
                    const low = available && count <= 3;

                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={!available}
                        onClick={() => setSelectedSize(name)}
                        aria-pressed={selected}
                        aria-label={`Size ${name} ${available ? "available" : "out of stock"}`}
                        className={`ed-mono relative flex h-[64px] flex-col items-center justify-center overflow-hidden border text-sm font-bold transition-colors ${
                          selected
                            ? "border-[var(--ed-orange)] text-white"
                            : available
                              ? "border-[var(--ed-brown)] hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                              : "cursor-not-allowed ed-hair bg-[var(--ed-sand)] opacity-60"
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="pdp-size"
                            className="absolute inset-0 bg-[var(--ed-orange)]"
                            transition={{ duration: 0.4, ease: EASE }}
                          />
                        )}
                        <span className={`relative text-base ${available ? "" : "line-through"}`}>{name}</span>
                        <span
                          className={`relative mt-0.5 text-[9px] font-bold uppercase ${
                            selected ? "text-white/80" : low ? "text-[var(--ed-orange)]" : "ed-muted"
                          }`}
                        >
                          {!available ? "Sold out" : low ? `${count} left` : "In stock"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ACTIONS */}
            <motion.div {...rise(6)} ref={ctaRef} className="mt-6">
              {!isOutOfStock ? (
                <div className="space-y-3">
                  <div className="flex items-stretch gap-3">
                    <div className="flex h-14 items-center border border-[var(--ed-brown)]">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={qty <= 1}
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="flex h-full w-11 items-center justify-center transition hover:text-[var(--ed-orange)] disabled:opacity-30"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="ed-mono w-6 text-center text-sm font-bold">{qty}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={!selectedSize || qty >= maxQty}
                        onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                        className="flex h-full w-11 items-center justify-center transition hover:text-[var(--ed-orange)] disabled:opacity-30"
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={adding}
                      className="ed-btn relative !h-14 flex-1 !gap-2.5 overflow-hidden disabled:opacity-70"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={addLabel}
                          initial={{ y: 24, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={{ y: -24, opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="flex items-center gap-2.5"
                        >
                          {added ? <Check size={17} /> : <ShoppingBag size={17} />}
                          {addLabel}
                        </motion.span>
                      </AnimatePresence>
                    </button>

                    <button
                      type="button"
                      onClick={handleWishlist}
                      aria-pressed={wishlisted}
                      aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                      className="flex h-14 w-14 shrink-0 items-center justify-center border border-[var(--ed-brown)] transition hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                    >
                      <motion.span key={String(wishlisted)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 15 }}>
                        <Heart size={19} className={wishlisted ? "fill-[var(--ed-orange)] text-[var(--ed-orange)]" : ""} />
                      </motion.span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleBuyNow}
                    disabled={adding}
                    className="ed-btn-line !h-14 w-full !gap-2.5 disabled:opacity-60"
                  >
                    <CreditCard size={17} />
                    Buy now
                  </button>
                </div>
              ) : (
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleWishlist}
                    aria-pressed={wishlisted}
                    aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    className="flex h-14 w-14 shrink-0 items-center justify-center border border-[var(--ed-brown)] transition hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                  >
                    <Heart size={19} className={wishlisted ? "fill-[var(--ed-orange)] text-[var(--ed-orange)]" : ""} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRequest(true)}
                    className="ed-btn !h-14 flex-1"
                  >
                    Notify me when available
                  </button>
                </div>
              )}
            </motion.div>

            <motion.div
              {...rise(7)}
              className="ed-mono mt-5 grid grid-cols-1 gap-3 border-t ed-hair pt-4 text-[11px] font-bold uppercase sm:grid-cols-3"
            >
              <p className="flex items-center gap-2.5">
                <Truck size={18} strokeWidth={1.7} /> Free shipping
              </p>
              <p className="flex items-center gap-2.5">
                <RotateCcw size={18} strokeWidth={1.7} /> 7-day returns
              </p>
              <p className="flex items-center gap-2.5">
                <ShieldCheck size={18} strokeWidth={1.7} /> Secure payments
              </p>
            </motion.div>
          </div>
        </div>
      </div>

      {/* DETAILS */}
      <section className="mx-auto mt-20 max-w-[1500px] px-5 md:mt-32 md:px-10">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <div>
            <p className="ed-eyebrow mb-5">[ The details ]</p>
            <SplitHeading
              lines={["Everything", "you need", "to know"]}
              className="ed-display text-[clamp(38px,5vw,84px)]"
            />

            <div className="mt-10 space-y-3">
              <p className="ed-eyebrow mb-2 flex items-center gap-2">
                <Gift size={16} /> Offers for you
              </p>
              {OFFERS.map((o) => (
                <OfferCard key={o.code} {...o} />
              ))}
            </div>
          </div>

          <PdpAccordion sections={buildSections(product)} />
        </div>
      </section>

      <div className="mt-20 md:mt-28">
        <CrossBands />
      </div>

      {/* BUILD A LOOK */}
      <section className="mx-auto max-w-[1500px] px-5 pb-20 md:px-10 md:pb-28">
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px 0px -10% 0px" }}
          transition={{ duration: 1, ease: EASE }}
          className="ed-cut-tr relative grid items-center overflow-hidden bg-[var(--ed-brown)] text-[var(--ed-cream)] md:grid-cols-[1fr_minmax(0,420px)]"
        >
          <div className="p-8 md:p-14">
            <p className="ed-eyebrow text-[var(--ed-orange)]">[ Build your look ]</p>
            <h2 className="ed-display mt-4 text-[clamp(38px,5vw,80px)]">
              Pair it.
              <br />
              Save 10%.
            </h2>
            <p className="ed-mono mt-5 max-w-[460px] text-[12px] leading-[1.8] text-[color-mix(in_srgb,var(--ed-cream)_75%,transparent)]">
              Pick any top and any bottom and we take 10% off the pair. Start with this piece.
            </p>
            <Magnetic className="mt-8 inline-block">
              <Link to="/build-your-look" className="ed-btn group !h-14 px-8">
                Start building
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Magnetic>
          </div>

          <div className="relative hidden h-full min-h-[360px] md:block">
            <img
              src={images[Math.min(1, images.length - 1)]}
              alt=""
              loading="lazy"
              className="ed-tint absolute inset-0 h-full w-full bg-[var(--ed-tan)] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--ed-brown)] via-transparent to-transparent" />
          </div>
        </motion.div>
      </section>

      <RelatedProducts type="product" publicId={publicId} />
      <RecentlyViewed currentProduct={product} type="product" />

      {/* STICKY BUY BAR */}
      <StickyBuyBar
        show={!ctaVisible && !isOutOfStock}
        image={images[0]}
        title={product.title}
        price={inr(price)}
        size={selectedSize}
        onAdd={handleAddToCart}
        added={added}
        disabled={adding}
        label={addLabel}
      />

      {/* NOTIFY ME */}
      <AnimatePresence>
        {showRequest && (
          <motion.div
            className="fixed inset-0 z-[99999] flex items-end justify-center bg-[color-mix(in_srgb,var(--ed-brown)_60%,transparent)] backdrop-blur-sm sm:items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRequest(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Get notified"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="ed-cut-bl relative w-full max-w-md bg-[var(--ed-cream)] p-6 text-[var(--ed-brown)] md:p-8"
            >
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowRequest(false)}
                className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center bg-[var(--ed-orange)] text-white transition hover:bg-[var(--ed-brown)]"
              >
                <X size={16} />
              </button>

              <h2 className="ed-display text-4xl">Get notified</h2>
              <p className="ed-mono ed-muted mt-2 text-[12px] leading-[1.7]">
                Tell us the size you want and we’ll email you when it’s back.
              </p>

              {/* The storefront resets input borders globally, so the box is drawn by the wrapper. */}
              <div className="ed-field mt-6 flex h-12 items-center pl-3">
                <input
                  type="email"
                  placeholder="Your email"
                  aria-label="Your email"
                  value={request.email}
                  onChange={(e) => setRequest({ ...request, email: e.target.value })}
                  className="h-full w-full min-w-0"
                />
              </div>

              <p className="ed-eyebrow mb-3 mt-6">[ Size ]</p>
              <div className="flex flex-wrap gap-2">
                {activeSizes.map(({ name }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setRequest({ ...request, size: name })}
                    className={`ed-mono h-11 min-w-12 border px-4 text-sm font-bold transition ${
                      request.size === name
                        ? "border-[var(--ed-orange)] bg-[var(--ed-orange)] text-white"
                        : "border-[var(--ed-brown)] hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleRequestSubmit}
                className="ed-btn mt-8 !h-14 w-full"
              >
                Notify me
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
