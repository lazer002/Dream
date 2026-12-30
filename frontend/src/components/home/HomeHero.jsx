// Hero: giant "WEAR YOUR STORY." headline + a featured-product card that cycles through the first
// three products.
//   GSAP:          intro timeline (line-mask reveal, card, badge) + scroll parallax
//   Framer Motion: the product card swapping in / out (clip-path wipe) + the slide progress bars

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, ShoppingBag } from "lucide-react";

import { gsap, money, prefersReducedMotion } from "./gsap";
import { Magnetic } from "./Reveal";

const SLIDE_MS = 5500;
const EASE = [0.16, 1, 0.3, 1];

const percentOff = (p) => {
  const was = Number(p.oldPrice);
  const now = Number(p.price);
  return was > now ? Math.round(((was - now) / was) * 100) : 0;
};

export default function HomeHero({ products, onQuickAdd }) {
  const root = useRef(null);
  const slides = products.slice(0, 3);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const current = slides.length ? slides[index % slides.length] : null;
  const off = current ? percentOff(current) : 0;

  /* autoplay */
  useEffect(() => {
    if (slides.length < 2 || paused || prefersReducedMotion()) return undefined;

    const id = setTimeout(() => setIndex((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => clearTimeout(id);
  }, [index, paused, slides.length]);

  /* intro + scroll parallax */
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;

    // First page load: the site splash is still sweeping away, so start a little later.
    const firstLoad = performance.now() < 3500;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        delay: firstLoad ? 1.3 : 0.1,
        defaults: { ease: "expo.out" },
      });

      tl.from(".hero-eyebrow", { opacity: 0, y: 16, duration: 0.8 })
        .from(".hero-line", { yPercent: 110, duration: 1.25, stagger: 0.12 }, "<0.1")
        .from(".hero-card", { opacity: 0, y: 60, scale: 0.96, duration: 1.2 }, "<0.2")
        .from(
          ".hero-badge",
          { scale: 0, rotate: -90, duration: 0.9, ease: "back.out(1.7)" },
          "<0.4"
        )
        .from(".hero-foot", { opacity: 0, y: 20, duration: 0.8 }, "<0.3");

      const scrub = {
        trigger: root.current,
        start: "top top",
        end: "bottom top",
        scrub: true,
      };

      gsap.to(".hero-headline", { yPercent: -14, ease: "none", scrollTrigger: scrub });
      gsap.to(".hero-stack", { yPercent: -8, ease: "none", scrollTrigger: scrub });
      gsap.to(".hero-badge-spin", { rotate: 180, ease: "none", scrollTrigger: scrub });

      // the product card tilts towards the pointer
      gsap.set(".hero-card", { transformPerspective: 1100 });
      const tiltY = gsap.quickTo(".hero-card", "rotationY", { duration: 0.9, ease: "power3" });
      const tiltX = gsap.quickTo(".hero-card", "rotationX", { duration: 0.9, ease: "power3" });
      const onMove = (e) => {
        tiltY((e.clientX / window.innerWidth - 0.5) * 12);
        tiltX(-(e.clientY / window.innerHeight - 0.5) * 12);
      };
      const el = root.current;
      el.addEventListener("pointermove", onMove);
      return () => el.removeEventListener("pointermove", onMove);
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={root}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden bg-[#0B0B0B] text-white"
    >
      <div className="mx-auto grid min-h-[calc(100svh-96px)] max-w-[1440px] grid-cols-1 items-center gap-10 px-5 pb-28 pt-12 md:min-h-[max(880px,calc(100svh-96px))] md:px-12 xl:grid-cols-[minmax(0,1fr)_540px]">
        {/* HEADLINE */}
        <div className="hero-headline relative z-10">
          <p className="hero-eyebrow mb-6 flex items-center gap-3.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A8A8A8]">
            <span className="h-px w-10 bg-[#B6FF2E]" />
            The new drop
          </p>

          <h1 className="font-display text-[19vw] md:text-[15vw] xl:text-[min(13vw,196px)] font-black uppercase leading-[0.82] tracking-[-0.04em]">
            <span className="block overflow-hidden pb-[0.04em]">
              <span className="hero-line block">Wear</span>
            </span>
            <span className="block overflow-hidden pb-[0.04em]">
              <span className="hero-line block">Your</span>
            </span>
            <span className="block overflow-hidden pb-[0.04em]">
              <span
                className="hero-line block text-transparent"
                style={{ WebkitTextStroke: "2px #fff" }}
              >
                Story
                <span className="text-[#B6FF2E]" style={{ WebkitTextStroke: 0 }}>
                  .
                </span>
              </span>
            </span>
          </h1>
        </div>

        {/* FEATURED PRODUCT */}
        <div className="hero-stack relative mx-auto w-full max-w-[420px] md:max-w-[540px] xl:mx-0">
          <div className="hero-card relative aspect-[3/4] w-full">
            <div className="absolute inset-0 translate-x-5 -translate-y-3 rotate-[4deg] rounded-[28px] border border-[#2E2E2E] bg-[#1E1E1E]" />

            <div className="absolute inset-0 overflow-hidden rounded-[28px] bg-[#1A1A1A]">
              <AnimatePresence mode="popLayout" initial={false}>
                {current && (
                  <motion.div
                    key={current.publicId || current._id}
                    className="absolute inset-0"
                    initial={{ clipPath: "inset(100% 0 0 0)" }}
                    animate={{ clipPath: "inset(0% 0 0 0)" }}
                    exit={{ clipPath: "inset(0 0 100% 0)" }}
                    transition={{ duration: 0.9, ease: EASE }}
                  >
                    <Link to={`/product/${current.publicId}`} className="block h-full w-full">
                      <motion.img
                        src={current.images?.[0] || "/images/placeholder.png"}
                        alt={current.title || "Featured product"}
                        className="h-full w-full object-cover"
                        initial={{ scale: 1.18 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 1.6, ease: EASE }}
                      />
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>

              {current && (
                <div className="pointer-events-none absolute left-5 top-5 z-10 flex gap-2">
                  {current.isNewProduct && (
                    <span className="rounded-full bg-[#0B0B0B] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white">
                      New
                    </span>
                  )}
                  {off > 0 && (
                    <span className="rounded-full bg-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-black">
                      {off}% off
                    </span>
                  )}
                </div>
              )}

              {current && (
                <div className="absolute inset-x-4 bottom-4 z-10 flex items-center justify-between gap-3 rounded-[20px] bg-white/95 px-[18px] py-4 text-black backdrop-blur">
                  <div className="min-w-0">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={current.publicId || current._id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.35 }}
                      >
                        <p className="truncate text-[15px] font-semibold tracking-tight">
                          {current.title}
                        </p>
                        <p className="mt-1 text-sm">
                          <b>{money(current.price)}</b>
                          {Number(current.oldPrice) > Number(current.price) && (
                            <span className="ml-1.5 text-xs text-[#6B6B6B] line-through">
                              {money(current.oldPrice)}
                            </span>
                          )}
                        </p>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickAdd(current)}
                    className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-black px-5 text-xs font-bold uppercase tracking-[0.12em] text-white transition hover:bg-neutral-700"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Quick add
                  </button>
                </div>
              )}
            </div>

            {/* spinning badge */}
            <div className="hero-badge absolute -left-6 bottom-28 hidden h-[124px] w-[124px] items-center justify-center rounded-full bg-white text-black md:flex xl:-left-16">
              <svg
                className="hero-badge-spin absolute inset-0 h-full w-full animate-[spin_14s_linear_infinite]"
                viewBox="0 0 132 132"
                aria-hidden="true"
              >
                <defs>
                  <path id="home-badge-circle" d="M66 66 m-48 0 a48 48 0 1 1 96 0 a48 48 0 1 1 -96 0" />
                </defs>
                <text className="font-display" fontWeight="800" fontSize="12" letterSpacing="3.2" fill="#0B0B0B">
                  <textPath href="#home-badge-circle">NEW DROP • NEW DROP • NEW DROP •</textPath>
                </text>
              </svg>
              <ArrowUpRight className="h-7 w-7" strokeWidth={2.4} />
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER BAR */}
      <div className="hero-foot absolute inset-x-0 bottom-0">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 pb-8 md:px-12">
          <div className="hidden items-center gap-4 text-xs uppercase tracking-[0.2em] text-[#A8A8A8] md:flex">
            <span className="relative h-11 w-px overflow-hidden bg-[#3a3a3a]">
              <span className="absolute inset-0 origin-top animate-[heroCue_2.2s_ease-in-out_infinite] bg-[#B6FF2E]" />
            </span>
            Scroll
          </div>

          <div className="flex items-center gap-2.5" aria-label="Featured product">
            {slides.map((s, i) => (
              <button
                key={s.publicId || s._id}
                type="button"
                aria-label={`Show ${s.title}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
                className="relative h-[3px] w-14 overflow-hidden rounded-full bg-[#3a3a3a] md:w-[72px]"
              >
                {i === index && (
                  <motion.span
                    key={`${index}-${paused}`}
                    className="absolute inset-0 origin-left bg-[#B6FF2E]"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: paused ? 0 : 1 }}
                    transition={{ duration: paused ? 0 : SLIDE_MS / 1000, ease: "linear" }}
                  />
                )}
              </button>
            ))}
          </div>

          <div className="flex gap-3">
            <Magnetic>
              <Link
                to="/products"
                className="flex h-14 items-center rounded-full bg-white px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-black transition hover:bg-neutral-200"
              >
                Shop the drop
              </Link>
            </Magnetic>
            <Magnetic className="hidden sm:inline-block">
              <Link
                to="/build-your-look"
                className="flex h-14 items-center rounded-full border border-white/45 px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-white hover:text-black"
              >
                Build your look
              </Link>
            </Magnetic>
          </div>
        </div>
      </div>
    </section>
  );
}
