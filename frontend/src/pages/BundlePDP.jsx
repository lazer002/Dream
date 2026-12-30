// BundlePDP.jsx
//
// One bundle: scrolling photo gallery, a sticky buy panel with a size picker per product, the included
// pieces, offers and an animated accordion. New look; the size rules, stock checks, wishlist and
// add-bundle logic are unchanged.

import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { toast } from "react-hot-toast";
import { Check, Gift, Heart, ShoppingBag } from "lucide-react";

import { useGetBundleQuery } from "@/store/api";
import { useCart } from "@/state/CartContext";
import { useWishlist } from "@/state/WishlistContext";
import RelatedProducts from "@/components/RelatedProducts";
import BrandLoader from "@/components/BrandLoader";
import RecentlyViewed from "@/components/RecentlyViewed";
import Gallery from "@/components/pdp/Gallery";
import PdpAccordion from "@/components/pdp/PdpAccordion";
import BundleBuyBar from "@/components/collections/BundleBuyBar";
import BundleSteps from "@/components/collections/BundleSteps";
import { SplitHeading } from "@/components/home/Reveal";
import { useLenisSync } from "@/components/home/gsap";

const EASE = [0.16, 1, 0.3, 1];

const rise = (i) => ({
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.85, ease: EASE, delay: 0.2 + i * 0.07 },
});

const inr = (v) => `₹ ${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const OFFERS = ["EXTRA 10% OFF ON PURCHASE OF ₹ 2999", "EXTRA 10% OFF ON PURCHASE OF ₹ 3299"];

export default function BundlePDP() {
  const { addBundleToCart } = useCart();

  const { publicId } = useParams();

  // Keeps GSAP ScrollTrigger (photo parallax) in step with the Lenis smooth scroll.
  useLenisSync();

  const {
    data: bundle,
    isLoading: loading,
    isError,
  } = useGetBundleQuery(publicId, {
    skip: !publicId,
    refetchOnMountOrArgChange: 60,
  });

  const [activePhoto, setActivePhoto] = useState(0);
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);

  // Saved in the real wishlist (the backend accepts bundle publicIds too).
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const wishlisted = Boolean(bundle?.publicId) && isInWishlist(bundle.publicId);

  const toggleWishlist = () => {
    if (!bundle?.publicId) return;

    if (wishlisted) {
      removeFromWishlist(bundle.publicId);
    } else {
      addToWishlist(bundle.publicId);
    }
  };

  const [selectedSizes, setSelectedSizes] = useState({});

  // The piece that is being pointed at after pressing the buy button too early.
  const [flashId, setFlashId] = useState(null);

  // The main Add button: when it scrolls out of view the sticky bar takes over (phones / tablets).
  const ctaRef = useRef(null);
  const ctaVisible = useInView(ctaRef, { margin: "0px 0px -80px 0px" });

  const handleSizeChange = (productId, size) => {
    setSelectedSizes((prev) => ({
      ...prev,
      [productId]: size,
    }));
  };

  const getSizeName = (size) => {
    if (typeof size === "object" && size !== null) {
      return size.name;
    }

    return size;
  };

  const getSizeId = (size) => {
    if (typeof size === "object" && size !== null) {
      return size._id;
    }

    return size;
  };

  const getAvailableSizes = (product) => {
    return (product?.sizes || []).filter((size) => {
      if (typeof size === "object") {
        return size.active !== false;
      }

      return true;
    });
  };

  const isSizeAvailable = (product, size) => {
    const sizeActive = product?.sizes?.some((item) => getSizeName(item) === size && item.active !== false);

    const stock = Number(product?.inventory?.[size] ?? 0);

    return sizeActive === true && stock > 0;
  };

  const isProductOutOfStock = (product) => {
    return !(product?.sizes || []).some((size) => isSizeAvailable(product, getSizeName(size)));
  };

  const isBundleOutOfStock = !bundle?.products?.some((product) => !isProductOutOfStock(product));

  // A bundle is sold as a whole: every product needs a size in stock.
  const unavailableProduct = bundle?.products?.find((product) => isProductOutOfStock(product)) || null;

  const cannotAdd = isBundleOutOfStock || Boolean(unavailableProduct);

  const allSizesSelected = bundle?.products?.every((product) => selectedSizes[product._id]);

  const selectedCount = Object.keys(selectedSizes).filter((id) => selectedSizes[id]).length;

  // Buy pressed before every size is chosen: scroll to the next piece that needs one and highlight it.
  const flashMissing = () => {
    const missing = bundle.products.find((product) => !selectedSizes[product._id] && !isProductOutOfStock(product));
    if (!missing) return;

    setFlashId(missing._id);
    document.getElementById(`bundle-row-${missing._id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(() => setFlashId(null), 1400);
  };

  const handleAddToCart = async () => {
    if (cannotAdd) {
      if (unavailableProduct) {
        toast.error(`${unavailableProduct.title} is out of stock, so this bundle can't be added right now.`);
      }
      return;
    }

    const missingSize = bundle.products.find((product) => !selectedSizes[product._id]);

    if (missingSize) {
      toast.error(`Please select size for ${missingSize.title}`);
      return;
    }

    if (adding) return;

    setAdding(true);
    try {
      const ok = await addBundleToCart(bundle, selectedSizes);
      if (ok !== false) {
        setAdded(true);
        setTimeout(() => setAdded(false), 1800);
      }
    } finally {
      setAdding(false);
    }
  };

  const galleryImages = bundle
    ? [
        ...new Set([
          ...(bundle.mainImages || []),
          ...bundle.products.flatMap((product) => (product.images || []).slice(0, 2)),
        ]),
      ].filter(Boolean)
    : [];

  const images = galleryImages.length ? galleryImages : ["/images/placeholder.png"];

  if (loading) {
    return <BrandLoader label="Loading bundle" className="min-h-[60vh]" />;
  }

  if (!bundle) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-[1500px] flex-col justify-center px-5 py-16 text-[var(--ed-brown)] md:px-10">
        <p className="ed-eyebrow mb-5">[ Collections ]</p>
        <SplitHeading
          lines={["Bundle", "not found"]}
          className="ed-display text-[clamp(44px,9vw,140px)]"
        />
        <motion.div {...rise(3)} className="mt-8">
          <Link
            to="/collections"
            className="ed-btn !h-14 !px-9"
          >
            All collections
          </Link>
        </motion.div>
      </section>
    );
  }

  const discount =
    bundle.discount ??
    (bundle.oldPrice && bundle.price
      ? Math.round(((bundle.oldPrice - bundle.price) / bundle.oldPrice) * 100)
      : 0);

  const price = Number(bundle.price || 0);
  const hasOldPrice = bundle.oldPrice && bundle.oldPrice > bundle.price;
  const total = bundle.products.length;

  const separateTotal = bundle.products.reduce((sum, product) => sum + Number(product.price || 0), 0);
  const youSave = Math.round(separateTotal - price);

  const addLabel = isBundleOutOfStock
    ? "Sold out"
    : added
      ? "Added"
      : adding
        ? "Adding…"
        : allSizesSelected
          ? "Add to bag"
          : `Select sizes · ${selectedCount}/${total}`;

  const badge = (
    <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-2">
      {bundle.isNewBundle && (
        <span className="ed-mono bg-[var(--ed-cream)] px-3 py-1.5 text-[11px] font-bold uppercase text-[var(--ed-brown)]">
          New
        </span>
      )}
      {bundle.onSale && discount > 0 && !isBundleOutOfStock && (
        <span className="ed-mono bg-[var(--ed-orange)] px-3 py-1.5 text-[11px] font-bold uppercase text-white">
          {discount}% off
        </span>
      )}
      {isBundleOutOfStock && (
        <span className="ed-mono bg-[var(--ed-brown)] px-3 py-1.5 text-[11px] font-bold uppercase text-[var(--ed-cream)]">
          Sold out
        </span>
      )}
    </div>
  );

  const sections = [
    {
      id: "description",
      title: "Description",
      body: (
        <p className="ed-mono text-[12px] leading-[1.8]">
          {bundle.description ||
            "A thoughtfully curated bundle that brings comfort, style, and quality together."}
        </p>
      ),
    },
    {
      id: "details",
      title: "Product details & care",
      body: (
        <div className="space-y-5">
          {bundle.products.map((product) => (
            <div key={product._id}>
              <p className="ed-display text-lg">{product.title}</p>

              <ul className="ed-mono mt-1 list-disc pl-5 text-[12px] leading-[1.8]">
                {product.fabric && <li>Fabric: {product.fabric}</li>}
                {product.fit && <li>Fit: {product.fit}</li>}
                {product.care && <li>Care: {product.care}</li>}
              </ul>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: "shipping",
      title: "Shipping & payment",
      body: (
        <p className="ed-mono text-[12px] leading-[1.8]">
          <strong>Shipping:</strong> Metros 2–4 days • Rest of India 3–6 days
          <br />
          <strong>Payment:</strong> Credit/Debit Cards, UPI, Net Banking &amp; Wallets.
        </p>
      ),
    },
    {
      id: "returns",
      title: "Return & exchange",
      body: (
        <p className="ed-mono text-[12px] leading-[1.8]">
          Returns accepted only for defective or incorrect items. Exchange available within 7 days of delivery.
          <br />
          For support, contact <strong>urbanfits519@gmail.com</strong>.
        </p>
      ),
    },
  ];

  return (
    <div key={publicId} className="text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1500px] px-5 pt-5 md:px-10 md:pt-8">
        {/* breadcrumb */}
        <div className="ed-mono ed-muted mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] uppercase md:mb-8">
          <Link to="/" className="transition hover:text-[var(--ed-orange)]">
            Home
          </Link>
          <span>/</span>
          <Link to="/collections" className="transition hover:text-[var(--ed-orange)]">
            Collections
          </Link>
          <span>/</span>
          <span className="line-clamp-1 max-w-[50vw] text-[var(--ed-brown)]">{bundle.title}</span>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-14">
          {/* PHOTOS */}
          <Gallery images={images} title={bundle.title} badge={badge} onActiveChange={setActivePhoto} />

          {/* BUY PANEL (the grid cell stretches so the panel can stay pinned) */}
          <div className="lg:self-stretch">
            <div className="lg:sticky lg:top-[112px] lg:flex lg:max-h-[calc(100svh-132px)] lg:flex-col">
              {/* header */}
              <div className="shrink-0">
                <motion.div {...rise(0)} className="flex items-center justify-between">
                  <p className="ed-eyebrow">[ Bundle · {total} items ]</p>
                  <p className="ed-display hidden text-lg text-[var(--ed-orange)] lg:block">
                    {String(activePhoto + 1).padStart(2, "0")}
                    <span className="ed-muted"> / {String(images.length).padStart(2, "0")}</span>
                  </p>
                </motion.div>

                <SplitHeading
                  as="h1"
                  lines={[bundle.title]}
                  delay={0.1}
                  className="ed-display mt-3 text-[clamp(38px,4vw,68px)]"
                />

                <motion.div {...rise(2)} className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="ed-mono text-3xl font-bold tracking-tight md:text-[32px]">{inr(price)}</span>
                  {hasOldPrice && (
                    <span className="ed-mono ed-muted text-base line-through">{inr(bundle.oldPrice)}</span>
                  )}
                  {discount > 0 && (
                    <span className="ed-mono bg-[var(--ed-orange)] px-2.5 py-1 text-[11px] font-bold uppercase text-white">
                      {discount}% off
                    </span>
                  )}
                </motion.div>
                <motion.p {...rise(3)} className="ed-mono ed-muted mt-1.5 text-[11px] leading-[1.7]">
                  Inclusive of all taxes
                  {youSave > 0 && (
                    <>
                      {" · "}
                      <span className="font-bold text-[var(--ed-brown)]">You save ₹{youSave.toLocaleString("en-IN")} vs buying separately</span>
                    </>
                  )}
                </motion.p>

                <motion.p
                  {...rise(4)}
                  className="ed-mono ed-muted mt-4 line-clamp-3 text-[12px] leading-[1.8] lg:hidden lg:[@media(min-height:900px)]:block"
                >
                  {bundle.description ||
                    "Check out this curated bundle of products for a complete style upgrade!"}
                </motion.p>

                <motion.div {...rise(5)} className="mb-2.5 mt-5">
                  <div className="flex items-baseline justify-between">
                    <p className="ed-eyebrow">[ Choose your sizes ]</p>
                    <p className="ed-mono ed-muted text-[11px]">
                      <b className="text-[var(--ed-brown)]">{selectedCount}</b> / {total} chosen
                    </p>
                  </div>

                  <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
                    {bundle.products.map((product) => (
                      <span key={product._id} className="h-1 flex-1 overflow-hidden bg-[var(--ed-tan)]">
                        <motion.span
                          className="block h-full bg-[var(--ed-orange)]"
                          initial={false}
                          animate={{ width: selectedSizes[product._id] ? "100%" : "0%" }}
                          transition={{ duration: 0.5, ease: EASE }}
                        />
                      </span>
                    ))}
                  </div>
                </motion.div>
              </div>

              {/* size steps: pick a size and the next piece opens (same as the bundle drawer) */}
              <div
                data-lenis-prevent
                className="min-h-0 pb-1 lg:flex-1 lg:overflow-y-auto lg:pr-1 lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden"
              >
                <BundleSteps
                  products={bundle.products}
                  sizes={selectedSizes}
                  onSizeChange={handleSizeChange}
                  getSizeNames={(product) => getAvailableSizes(product).map(getSizeName)}
                  getStock={(product, name) => Number(product?.inventory?.[name] ?? 0)}
                  isProductSoldOut={isProductOutOfStock}
                  flashId={flashId}
                  resetKey={bundle.publicId}
                />
              </div>

              {/* buttons */}
              <motion.div {...rise(7)} ref={ctaRef} className="mt-4 shrink-0 space-y-3">
                {unavailableProduct && !isBundleOutOfStock && (
                  <p className="ed-mono text-[12px] font-bold text-[var(--ed-orange)]">
                    {unavailableProduct.title} is out of stock, so this bundle can't be added right now.
                  </p>
                )}

                <div className="flex items-stretch gap-3">
                  <button
                    type="button"
                    disabled={cannotAdd || adding}
                    onClick={() => (allSizesSelected ? handleAddToCart() : flashMissing())}
                    className="ed-btn !h-14 flex-1 !gap-2.5"
                  >
                    {added ? <Check size={17} /> : <ShoppingBag size={17} />}
                    {addLabel}
                  </button>

                  <button
                    type="button"
                    onClick={toggleWishlist}
                    aria-pressed={wishlisted}
                    aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    className="flex h-14 w-14 shrink-0 items-center justify-center border border-[var(--ed-brown)] transition hover:border-[var(--ed-orange)] hover:text-[var(--ed-orange)]"
                  >
                    <motion.span
                      key={String(wishlisted)}
                      initial={{ scale: 0.6 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 500, damping: 15 }}
                    >
                      <Heart size={19} className={wishlisted ? "fill-[var(--ed-orange)] text-[var(--ed-orange)]" : ""} />
                    </motion.span>
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* WHAT'S INSIDE */}
      <section className="mx-auto mt-20 max-w-[1500px] px-5 md:mt-32 md:px-10">
        <div className="mb-10 flex items-end justify-between gap-6">
          <div>
            <p className="ed-eyebrow mb-5">[ Inside the bundle ]</p>
            <SplitHeading
              lines={["What you", "get"]}
              className="ed-display text-[clamp(38px,5vw,84px)]"
            />
          </div>
          <span className="ed-display flex h-12 min-w-12 items-center justify-center bg-[var(--ed-orange)] px-3 text-2xl text-white">
            {total}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
          {bundle.products.map((product, i) => (
            <motion.div
              key={product._id}
              initial={{ opacity: 0, y: 48 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -8% 0px" }}
              transition={{ duration: 0.8, ease: EASE, delay: (i % 4) * 0.07 }}
            >
              <Link to={`/product/${product.publicId}`} className="group block">
                <div className="ed-cut-tr relative aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
                  <img
                    src={product.images?.[0] || "/images/placeholder.png"}
                    alt={product.title}
                    loading="lazy"
                    className="ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
                  />
                  <span className="ed-mono absolute left-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ed-brown)] text-[11px] font-bold text-[var(--ed-cream)]">
                    {i + 1}
                  </span>
                </div>
                <p className="ed-display mt-4 line-clamp-2 text-[clamp(18px,1.6vw,24px)] transition-colors group-hover:text-[var(--ed-orange)]">{product.title}</p>
                <p className="ed-mono mt-1.5 text-[12px]">
                  <b>₹{Number(product.price || 0).toLocaleString("en-IN")}</b>
                  {selectedSizes[product._id] && (
                    <span className="ed-panel ml-2 px-2 py-0.5 text-[11px] font-bold">
                      Size {selectedSizes[product._id]}
                    </span>
                  )}
                </p>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* DETAILS */}
      <section className="mx-auto mt-20 max-w-[1500px] px-5 pb-20 md:mt-32 md:px-10 md:pb-28">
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
              {OFFERS.map((offer) => (
                <motion.div
                  key={offer}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, ease: EASE }}
                  className="ed-panel-line flex items-center gap-4 p-4 transition hover:border-[var(--ed-orange)] md:p-5"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white">
                    <Gift className="h-5 w-5" />
                  </span>
                  <p className="ed-display text-[19px] leading-[1.05]">{offer}</p>
                </motion.div>
              ))}
            </div>
          </div>

          <PdpAccordion sections={sections} />
        </div>
      </section>

      <RelatedProducts type="bundle" publicId={publicId} />

      <RecentlyViewed currentProduct={bundle} type="bundle" />

      <BundleBuyBar
        show={!ctaVisible && !cannotAdd}
        image={images[0]}
        title={bundle.title}
        price={inr(price)}
        progress={allSizesSelected ? "All sizes chosen" : `${selectedCount}/${total} sizes`}
        onAdd={() =>
          allSizesSelected
            ? handleAddToCart()
            : ctaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
        }
        added={added}
        disabled={adding}
        label={allSizesSelected ? (added ? "Added" : "Add to bag") : "Choose sizes"}
      />
    </div>
  );
}
