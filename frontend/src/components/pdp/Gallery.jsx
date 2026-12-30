// Product photos.
//   Desktop: every photo stacked big in a column. Each one wipes in as it scrolls into view, drifts
//            slightly inside its frame (GSAP parallax) and reports itself as the "current" photo.
//   Phone:   a swipeable carousel (CSS scroll-snap) with a counter.
//   Click / tap a photo: full-screen viewer with arrows, keyboard and swipe (replaces the old magnifier).

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";

import { gsap, prefersReducedMotion } from "@/components/home/gsap";

const EASE = [0.16, 1, 0.3, 1];

function Lightbox({ images, index, onIndex, onClose, title }) {
  const touchX = useRef(null);

  const go = useCallback(
    (dir) => onIndex((i) => (i + dir + images.length) % images.length),
    [images.length, onIndex]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} photos`}
      className="fixed inset-0 z-[99999] bg-[var(--ed-brown)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const d = touchX.current - e.changedTouches[0].clientX;
        if (Math.abs(d) > 50) go(d > 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-5 top-5 z-10 flex h-12 w-12 items-center justify-center bg-[var(--ed-orange)] text-white transition hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)]"
      >
        <X size={20} />
      </button>

      <p className="ed-mono absolute left-6 top-7 z-10 text-xs font-bold uppercase tracking-[0.04em] text-[var(--ed-cream)]">
        {String(index + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
      </p>

      <AnimatePresence mode="wait" initial={false}>
        <motion.img
          key={index}
          src={images[index]}
          alt={`${title} ${index + 1}`}
          className="absolute inset-0 h-full w-full object-contain p-4 md:p-12"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
        />
      </AnimatePresence>

      {images.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => go(-1)}
            className="absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center bg-[color-mix(in_srgb,var(--ed-cream)_14%,transparent)] text-[var(--ed-cream)] transition hover:bg-[var(--ed-orange)] hover:text-white md:left-8"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => go(1)}
            className="absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center bg-[color-mix(in_srgb,var(--ed-cream)_14%,transparent)] text-[var(--ed-cream)] transition hover:bg-[var(--ed-orange)] hover:text-white md:right-8"
          >
            <ChevronRight size={22} />
          </button>
        </>
      )}
    </motion.div>
  );
}

export default function Gallery({ images, title, badge, onActiveChange }) {
  const root = useRef(null);
  const carousel = useRef(null);
  const [viewer, setViewer] = useState(null); // index or null
  const [mobileIndex, setMobileIndex] = useState(0);

  // Photo parallax (desktop): the image inside each frame moves slower than the page.
  useEffect(() => {
    if (prefersReducedMotion() || !root.current) return undefined;

    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      gsap.utils.toArray(".pdp-photo").forEach((img) => {
        gsap.fromTo(
          img,
          { yPercent: -4, scale: 1.12 },
          {
            yPercent: 4,
            scale: 1.12,
            ease: "none",
            scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true },
          }
        );
      });
    });

    return () => mm.revert();
  }, [images.length]);

  // Which photo is in the middle of the screen (desktop): feeds the "01 / 06" counter.
  useEffect(() => {
    if (!root.current || !onActiveChange) return undefined;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) onActiveChange(Number(e.target.dataset.photo));
        });
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );

    root.current.querySelectorAll("[data-photo]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [images.length, onActiveChange]);

  const onCarouselScroll = () => {
    const el = carousel.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setMobileIndex(i);
    onActiveChange?.(i);
  };

  return (
    <div ref={root}>
      {/* PHONE / TABLET: swipeable carousel */}
      <div className="relative lg:hidden">
        <div
          ref={carousel}
          onScroll={onCarouselScroll}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setViewer(i)}
              aria-label={`Open photo ${i + 1}`}
              className="ed-cut-tr aspect-[4/5] w-full shrink-0 snap-center bg-[var(--ed-tan)]"
            >
              <img src={src} alt={`${title} ${i + 1}`} className="ed-tint h-full w-full object-cover" loading={i ? "lazy" : "eager"} />
            </button>
          ))}
        </div>

        {badge}

        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center justify-between">
          <span className="ed-mono bg-[var(--ed-brown)] px-3 py-1.5 text-[11px] font-bold text-[var(--ed-cream)]">
            {mobileIndex + 1} / {images.length}
          </span>
          <span className="flex gap-1.5">
            {images.slice(0, 8).map((_, i) => (
              <span
                key={i}
                className={`h-1.5 transition-all duration-300 ${
                  i === mobileIndex ? "w-5 bg-[var(--ed-orange)]" : "w-1.5 bg-[var(--ed-brown)] opacity-50"
                }`}
              />
            ))}
          </span>
        </div>
      </div>

      {/* DESKTOP: stacked, scroll-revealed photos */}
      <div className="hidden gap-4 lg:grid lg:grid-cols-2">
        {images.map((src, i) => (
          // The observed box (outer) is never clipped; only the inner button is wiped in, because an
          // element that is fully clipped can never count as "in view".
          <motion.div
            key={`${src}-${i}`}
            data-photo={i}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 1.1, ease: EASE }}
            className={`relative ${
              i === 0 ? "ed-cut-tr" : i % 2 === 1 ? "ed-cut-bl" : "ed-cut-br"
            } ${
              i === 0
                ? "col-span-2 aspect-[4/5]"
                : i === images.length - 1 && images.length % 2 === 0
                  ? "col-span-2 aspect-[4/3]"
                  : "aspect-[3/4]"
            }`}
          >
            <motion.button
              type="button"
              onClick={() => setViewer(i)}
              aria-label={`Open photo ${i + 1} full screen`}
              variants={{
                hidden: { clipPath: "inset(100% 0% 0% 0%)" },
                show: { clipPath: "inset(0% 0% 0% 0%)" },
              }}
              className="group absolute inset-0 cursor-zoom-in overflow-hidden bg-[var(--ed-tan)]"
            >
              <img
                src={src}
                alt={`${title} ${i + 1}`}
                loading={i < 2 ? "eager" : "lazy"}
                className="pdp-photo ed-tint h-full w-full object-cover"
              />
              <span className="absolute bottom-4 left-1/2 flex h-11 w-11 -translate-x-1/2 items-center justify-center bg-[var(--ed-orange)] text-white opacity-0 transition duration-300 group-hover:opacity-100">
                <Expand size={17} />
              </span>
              {i === 0 && badge}
            </motion.button>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {viewer !== null && (
          <Lightbox
            images={images}
            index={viewer}
            onIndex={setViewer}
            onClose={() => setViewer(null)}
            title={title}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
