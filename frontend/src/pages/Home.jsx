import {
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import { useNavigate } from "react-router-dom";
import FAQ from "@/components/Faq";
import EditorialHero from "@/components/home/editorial/EditorialHero";
import EditorialMarquee from "@/components/home/editorial/EditorialMarquee";
import Essentials from "@/components/home/editorial/Essentials";
import CraftedBand from "@/components/home/editorial/CraftedBand";
import CuratedCollection from "@/components/home/editorial/CuratedCollection";
import BundleSet from "@/components/home/editorial/BundleSet";
import LivingStats from "@/components/home/editorial/LivingStats";
import NewDrop from "@/components/home/editorial/NewDrop";
import Promises from "@/components/home/editorial/Promises";
import ClosingBand from "@/components/home/editorial/ClosingBand";
import { ScrollProgress } from "@/components/home/Reveal";
import { ScrollTrigger, useLenisSync } from "@/components/home/gsap";

import { useCart } from "@/state/CartContext";

import QuickViewModal from "@/components/QuickViewModal";

import { ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import { errorMessage } from "@/utils/session";

import { useGetCategoriesQuery } from "@/store/api";
import { markHomeReady } from "@/components/SiteSplash";
import BundleModal from "@/components/BundleModal";
import {
  useGetProductsQuery,
  useGetBundlesQuery,
} from "@/store/api";

/* ---------- debounce ---------- */

function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(value);
    }, delay);

    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}

export default function Home() {
  const navigate = useNavigate();

  // Keeps GSAP ScrollTrigger in step with the Lenis smooth scroll.
  useLenisSync();

  const fmt = (v) =>
    Number(v || 0).toLocaleString("en-IN");

  /* =========================
     CATEGORIES
  ========================= */

  const {
    data: categoriesData,
    isLoading: categoriesLoading,
  } = useGetCategoriesQuery();

  const categories =
    categoriesData?.categories ||
    categoriesData ||
    [];

  /* =========================
     SEARCH
  ========================= */

  const [q, setQ] = useState("");

  const debouncedQ = useDebounce(q, 350);

  /* =========================
     PRODUCTS
  ========================= */

  const {
    data: productsData,
    isLoading: productsLoading,
    isError: productsError,
  } = useGetProductsQuery({
    q: debouncedQ || "",
    // The hero uses the first 3; the showcase, spotlight, deals, build-your-look and lookbook use the rest.
    limit: 24,
  });

  const products =
    productsData?.items ||
    productsData?.products ||
    [];

  /* =========================
     BUNDLES
  ========================= */

  const {
    data: bundlesData,
    isLoading: bundlesLoading,
    isError: bundlesError,
  } = useGetBundlesQuery({
    limit: 4,
  });

  const bundles =
    bundlesData?.items ||
    bundlesData?.bundles ||
    [];

  // Tells the site splash the home content is ready to be revealed.
  useEffect(() => {
    if (categoriesLoading || productsLoading || bundlesLoading) return undefined;

    markHomeReady();

    // sections changed height when the data arrived: re-measure the scroll animations
    const id = setTimeout(() => ScrollTrigger.refresh(), 300);
    return () => clearTimeout(id);
  }, [categoriesLoading, productsLoading, bundlesLoading]);

  /* =========================
     CART
  ========================= */

  const {
    addBundleToCart,
  } = useCart();

  /* =========================
     PRODUCT MODAL
  ========================= */

  const [selectedProduct, setSelectedProduct] =
    useState(null);

  const openModal = useCallback((product) => {
    setSelectedProduct(product);
  }, []);

  /* =========================
     BUNDLE MODAL
  ========================= */

  const [selectedBundle, setSelectedBundle] =
    useState(null);

  const [isOpen, setIsOpen] =
    useState(false);

  const [selectedSizes, setSelectedSizes] =
    useState({});

  const openBundleModal = useCallback(
    (bundle) => {
      setSelectedBundle(bundle);

      const initialSizes = (
        bundle.products || []
      ).reduce((acc, product) => {
        acc[product._id] = "";
        return acc;
      }, {});

      setSelectedSizes(initialSizes);
      setIsOpen(true);
    },
    []
  );

  const handleSizeChange = useCallback(
    (productId, size) => {
      setSelectedSizes((prev) => ({
        ...prev,
        [productId]: size,
      }));
    },
    []
  );

  const [addingBundle, setAddingBundle] = useState(false);

  const handleAddBundle = useCallback(async () => {
    if (!selectedBundle || addingBundle) return;

    setAddingBundle(true);
    const added = await addBundleToCart(
      selectedBundle,
      selectedSizes
    ).finally(() => setAddingBundle(false));

    // Keep the modal (and chosen sizes) open when adding failed.
    if (added === false) return;

    setIsOpen(false);
    setSelectedBundle(null);
  }, [
    selectedBundle,
    selectedSizes,
    addBundleToCart,
    addingBundle,
  ]);

  /* =========================
     CONTACT
  ========================= */

  const [loading, setLoading] =
    useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });

  const handleChange = useCallback((e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !form.name ||
      !form.email ||
      !form.message
    ) {
      toast.error(
        "Please fill all required fields"
      );
      return;
    }

    try {
      setLoading(true);

      // Keep your existing axios instance
      // only for mutations that are not RTK Query yet.
      const { default: api } = await import(
        "@/utils/config"
      );

      await api.post("/contact", form);

      toast.success("Message sent 🚀");

      setForm({
        name: "",
        email: "",
        phone: "",
        message: "",
      });
    } catch (error) {
      toast.error(
        errorMessage(
          error,
          "Failed to send message"
        )
      );
    } finally {
      setLoading(false);
    }
  };

  /* =========================
     NORMALIZE PRODUCTS
  ========================= */

  const normalize = useCallback((p) => {
    const original =
      p.compareAtPrice ??
      p.originalPrice ??
      p.mrp ??
      p.oldPrice ??
      null;

    const price =
      Number(p.price) || 0;

    let discountPercent = null;

    if (p.discountPercent) {
      discountPercent =
        Number(p.discountPercent);
    } else if (
      original &&
      Number(original) > price
    ) {
      discountPercent = Math.round(
        ((Number(original) - price) /
          Number(original)) *
          100
      );
    }

    return {
      ...p,
      displayPrice: price,
      originalPrice: original
        ? Number(original)
        : null,
      discountPercent,
    };
  }, []);

  const normalized = useMemo(
    () =>
      Array.isArray(products)
        ? products.map(normalize)
        : [],
    [products, normalize]
  );

  // Photos for the editorial sections: products that really have a picture come first.
  const shots = useMemo(() => {
    const withImage = normalized.filter((p) => p.images?.length);
    return withImage.length ? withImage : normalized;
  }, [normalized]);

  /* =========================
     MODAL BODY SCROLL
  ========================= */

  useEffect(() => {
    document.body.style.overflow = isOpen
      ? "hidden"
      : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <div className="ed bg-[var(--ed-cream)] text-[var(--ed-brown)]">
      <ScrollProgress />
      <EditorialHero products={shots} />
      <EditorialMarquee />
      <Essentials categories={categories} products={shots} />
      <CraftedBand products={shots} />
      <CuratedCollection products={shots} onQuickAdd={openModal} />
      <BundleSet bundles={bundles} products={shots} onAdd={openBundleModal} />
      <LivingStats
        products={shots}
        styles={productsData?.total ?? normalized.length}
        categories={categories.length}
        bundles={bundlesData?.total ?? bundles.length}
      />
      <NewDrop products={shots} />
      <Promises products={shots} />
      <FAQ />

      {/* contact */}
      
      <section className="bg-[var(--ed-sand)] py-16 text-[var(--ed-brown)] md:py-24">
        <div className="mx-auto max-w-4xl px-6 lg:px-8">
          {/* Heading */}
          <div className="mb-10 text-center">
            <h2 className="ed-display mb-4 text-4xl md:text-6xl">
              Reach Out To Us
            </h2>
            <p className="ed-mono mx-auto max-w-2xl text-[13px] leading-[1.8]">
              Got questions, ideas, or just wanna vibe with us? At{" "}
              <span className="font-bold">ENDPOINT</span>, we’re all ears.
            </p>
          </div>

          {/* Form */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Name */}
            <div>
              <label htmlFor="ContactForm-name" className="ed-mono mb-2 block text-[11px] font-bold uppercase">Name</label>
              <div className="border border-[var(--ed-brown)]/40 bg-[var(--ed-cream)] px-3 py-2 transition-colors focus-within:border-[var(--ed-orange)]">
<input
                id="ContactForm-name"
                type="text"
                name="name"
                onChange={handleChange}
                value={form.name}
                placeholder="Enter your name"
                className="w-full ed-mono bg-transparent text-[13px] text-[var(--ed-brown)] placeholder:text-[var(--ed-brown)]/50"
                required
              />
</div>
            </div>

            {/* Email */}
            <div>
              <label htmlFor="ContactForm-email" className="ed-mono mb-2 block text-[11px] font-bold uppercase">Email</label>
              <div className="border border-[var(--ed-brown)]/40 bg-[var(--ed-cream)] px-3 py-2 transition-colors focus-within:border-[var(--ed-orange)]">
<input
                id="ContactForm-email"
                type="email"
                name="email"
                onChange={handleChange}
                value={form.email}
                placeholder="Enter your email"
                className="w-full ed-mono bg-transparent text-[13px] text-[var(--ed-brown)] placeholder:text-[var(--ed-brown)]/50"
                required
              />
</div>
            </div>

            {/* Phone */}
            <div className="md:col-span-2">
              <label htmlFor="ContactForm-phone" className="ed-mono mb-2 block text-[11px] font-bold uppercase">Phone Number</label>
              <div className="border border-[var(--ed-brown)]/40 bg-[var(--ed-cream)] px-3 py-2 transition-colors focus-within:border-[var(--ed-orange)]">
<input
                id="ContactForm-phone"
                type="tel"
                name="phone"
                pattern="[0-9\-]*"
                onChange={handleChange}
                value={form.phone}
                placeholder="Enter your phone number"
                required
                className="w-full ed-mono bg-transparent text-[13px] text-[var(--ed-brown)] placeholder:text-[var(--ed-brown)]/50"
              />
</div>
            </div>

            {/* Comment */}
            <div className="md:col-span-2">
              <label htmlFor="ContactForm-body" className="ed-mono mb-2 block text-[11px] font-bold uppercase">Comment</label>
              <div className="border border-[var(--ed-brown)]/40 bg-[var(--ed-cream)] px-3 py-2 transition-colors focus-within:border-[var(--ed-orange)]">
<textarea
                id="ContactForm-body"
                name="message"
                rows={5}
                placeholder="Tell us what's on your mind"
                required
                className="w-full ed-mono bg-transparent text-[13px] text-[var(--ed-brown)] placeholder:text-[var(--ed-brown)]/50 resize-none"
                onChange={handleChange}
                value={form.message}
              />
</div>
            </div>

            {/* Submit */}
            <div className="mt-2 text-center md:col-span-2">
              <button
                type="submit"
                onClick={handleSubmit}
                className="ed-mono inline-flex items-center gap-3 bg-[var(--ed-orange)] px-12 py-4 text-[12px] font-bold uppercase text-white transition-colors duration-300 hover:bg-[var(--ed-brown)]"
              >
                Send Message
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </section>
      <ClosingBand products={shots} />

      {/* Quick add: the same quick view as the product list and the product page */}
      {selectedProduct && (
        <QuickViewModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}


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
}
