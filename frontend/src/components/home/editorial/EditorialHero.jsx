// Hero: "OWN THE STREETS".
//   GSAP:          letters rise out of a mask, script word writes in, mouse parallax on the photos,
//                  the giant headline and photos drift at different speeds while scrolling
//   Framer Motion: the photos swap every few seconds (wipe), caption + progress bars, spinning "limited drop" badge
// The photos get a warm tint so product shots on white sit nicely on the cream page.

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Plus } from "lucide-react";

import { gsap, money, prefersReducedMotion } from "../gsap";
import { Arrow, CutImage, EASE, imgOf, introDelay } from "./shared";

const HEADLINE = ["OWN", "THE", "STREETS"];
const SLIDE_MS = 5500;
const BADGE_TEXT = "LIMITED DROP • NEW SEASON • ";

/** Photo frame that wipes the next photo in over the previous one when `index` changes. */
function SlideStack({ srcs, index, cut, className, delay = 0, position }) {
  const counter = useRef(0);
  const [layers, setLayers] = useState(() => [{ k: counter.current++, i: index, d: delay }]);

  useEffect(() => {
    setLayers((l) => (l[l.length - 1].i === index ? l : [l[l.length - 1], { k: counter.current++, i: index, d: 0 }]));

    // the old photo is only needed while the new one wipes in
    const id = setTimeout(() => setLayers((l) => [l[l.length - 1]]), 1700);
    return () => clearTimeout(id);
  }, [index]);

  return (
    <div className={`relative ${className}`}>
      {layers.map((layer) => (
        <div key={layer.k} className="absolute inset-0">
          <CutImage
            src={srcs[layer.i]}
            cut={cut}
            delay={layer.d}
            position={position}
            tint
            className="h-full w-full"
          />
        </div>
      ))}
    </div>
  );
}

function SpinBadge() {
  return (
    <span className="relative flex h-[104px] w-[104px] items-center justify-center md:h-[128px] md:w-[128px]">
      <motion.svg
        viewBox="0 0 100 100"
        className="absolute inset-0 h-full w-full"
        animate={{ rotate: 360 }}
        transition={{ duration: 16, ease: "linear", repeat: Infinity }}
        aria-hidden="true"
      >
        <defs>
          <path id="ed-badge-circle" d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0" />
        </defs>
        <circle cx="50" cy="50" r="49" fill="var(--ed-brown)" />
        <text className="ed-mono" fontSize="9.4" fontWeight="700" fill="var(--ed-cream)">
          <textPath href="#ed-badge-circle" textLength="228" lengthAdjust="spacing">
            {BADGE_TEXT}
          </textPath>
        </text>
      </motion.svg>
      <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white transition-transform duration-500 group-hover:rotate-45 md:h-14 md:w-14">
        <ArrowUpRight size={22} />
      </span>
    </span>
  );
}

export default function EditorialHero({ products }) {
  const root = useRef(null);
  const delay = useRef(introDelay()).current;

  const slides = products.slice(0, 3);
  const count = slides.length;
  const [index, setIndex] = useState(0);

  const current = count ? index % count : 0;
  const main = slides[current];
  const sideIndex = count ? (current + 1) % count : 0;
  const mainSrcs = slides.map((p) => imgOf(p));
  const sideSrcs = slides.map((p) => imgOf(p, 1));
  const chips = products.slice(3, 5);

  /* autoplay */
  useEffect(() => {
    if (count < 2 || prefersReducedMotion()) return undefined;

    const id = setTimeout(() => setIndex((i) => (i + 1) % count), SLIDE_MS);
    return () => clearTimeout(id);
  }, [index, count]);

  /* warm up the images that will swap in */
  useEffect(() => {
    [...mainSrcs, ...sideSrcs].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  /* intro + scroll parallax + mouse parallax */
  useEffect(() => {
    if (prefersReducedMotion() || !root.current) return undefined;

    const ctx = gsap.context(() => {
      gsap
        .timeline({ delay, defaults: { ease: "expo.out" } })
        .from(".ed-hero-sm", { opacity: 0, y: 20, duration: 0.9, stagger: 0.1 })
        .from(".ed-hero-char", { yPercent: 115, duration: 1.3, stagger: 0.035 }, "<0.1")
        .from(".ed-hero-script", { opacity: 0, x: -30, rotate: -8, duration: 1.2 }, "<0.5")
        .from(".ed-hero-badge", { scale: 0, rotate: -120, duration: 1.2, ease: "back.out(1.6)" }, "<0.2");

      // headline drifts up slower than the page, photos a touch faster
      gsap.to(".ed-hero-title", {
        yPercent: -22,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
      gsap.to(".ed-hero-photos", {
        yPercent: 8,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });

      // mouse parallax (desktop pointers only)
      const mm = gsap.matchMedia();

      mm.add("(hover: hover) and (min-width: 768px)", () => {
        const layers = gsap.utils.toArray("[data-depth]").map((el) => ({
          depth: Number(el.dataset.depth),
          x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3.out" }),
          y: gsap.quickTo(el, "y", { duration: 0.9, ease: "power3.out" }),
        }));

        const move = (e) => {
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;

          layers.forEach((l) => {
            l.x(nx * l.depth);
            l.y(ny * l.depth);
          });
        };

        const el = root.current;
        el.addEventListener("pointermove", move);
        return () => el.removeEventListener("pointermove", move);
      });
    }, root);

    return () => ctx.revert();
  }, [delay]);

  return (
    <section ref={root} className="relative overflow-hidden px-5 pb-6 pt-8 md:px-12 md:pt-12">
      <div className="mx-auto max-w-[1440px]">
        <div className="ed-hero-photos relative grid grid-cols-12 gap-x-4 md:min-h-[560px]">
          {/* left copy */}
          <div className="col-span-6 flex flex-col justify-between md:col-span-3 md:pb-[6.5vw] md:pt-6">
            <div>
              <p className="ed-hero-sm ed-display text-[clamp(26px,3vw,44px)] leading-[1.05]">
                Built for
                <br />
                <span className="ml-[1.4em] inline-block">the bold</span>
              </p>
              <Link
                to="/newarrivals"
                className="ed-hero-sm group ed-mono mt-5 inline-flex items-center gap-2 text-[11px] font-bold uppercase md:hidden"
              >
                <Arrow className="h-7 w-7" />
                Shop now
              </Link>
            </div>

            <div className="hidden md:block">
              <p className="ed-hero-sm ed-mono max-w-[240px] text-[11px] leading-[1.7]">
                Elevate your everyday wardrobe with statement pieces crafted for movement, comfort, and
                individuality.
              </p>
              <Link
                to="/newarrivals"
                className="ed-hero-sm group ed-mono mt-5 inline-flex items-center gap-3 text-[12px] font-bold uppercase"
              >
                <Arrow className="h-10 w-10" />
                Shop the drop
              </Link>
            </div>
          </div>

          {/* main photo */}
          <div className="relative col-span-12 row-start-2 mt-8 md:col-span-5 md:col-start-4 md:row-start-1 md:mt-0">
            <div data-depth="14" className="relative mx-auto w-[78%] md:w-[76%]">
              <SlideStack srcs={mainSrcs} index={current} cut="br" delay={delay} className="aspect-[4/5] w-full" />

              <span className="ed-script ed-hero-script pointer-events-none absolute -left-[16%] -top-[7%] z-10 text-[clamp(48px,7vw,104px)] text-[var(--ed-orange)]">
                Streetwear
              </span>

              {/* spinning badge, links to the shown product */}
              <Link
                to={main?.publicId ? `/product/${main.publicId}` : "/products"}
                aria-label="Shop the featured piece"
                className="ed-hero-badge group absolute bottom-[3vw] -right-4 z-20 md:bottom-[6.5vw] md:-right-8"
              >
                <SpinBadge />
              </Link>

              {/* caption + progress */}
              <div className="absolute bottom-3 left-3 z-20 max-w-[78%] md:bottom-[7.2vw] bg-[color-mix(in_srgb,var(--ed-cream)_90%,transparent)] px-3 py-2 backdrop-blur-sm">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={current}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="ed-mono flex items-center gap-1 text-[10px] font-bold uppercase"
                  >
                    <span className="shrink-0">
                      0{current + 1} / 0{count || 1} ·
                    </span>
                    <span className="truncate">{main?.title || "New in"}</span>
                    {main && (
                      <span className="shrink-0 text-[var(--ed-orange)]">
                        · {money(main.displayPrice ?? main.price)}
                      </span>
                    )}
                  </motion.p>
                </AnimatePresence>
                <div className="mt-1.5 flex gap-1">
                  {slides.map((p, i) => (
                    <button
                      key={p._id || i}
                      type="button"
                      aria-label={`Show photo ${i + 1}`}
                      onClick={() => setIndex(i)}
                      className="relative h-[3px] flex-1 overflow-hidden bg-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)]"
                    >
                      {i === current && (
                        <motion.span
                          key={index}
                          className="absolute inset-0 origin-left bg-[var(--ed-orange)]"
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: SLIDE_MS / 1000, ease: "linear" }}
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* right column */}
          <div className="col-span-6 flex flex-col items-end justify-between md:col-span-3 md:col-start-10 md:pb-[6.5vw] md:pt-2">
            <div data-depth="-22" className="w-[78%] max-w-[200px] md:w-[72%] md:max-w-[240px]">
              <SlideStack
                srcs={sideSrcs}
                index={sideIndex}
                cut="br"
                delay={delay + 0.15}
                className="aspect-[3/4] w-full"
              />
            </div>

            <div className="ed-hero-sm mt-5 flex w-full items-center justify-between gap-3 md:mt-0">
              <div className="flex items-center">
                {chips.map((p, i) => (
                  <img
                    key={p._id || i}
                    src={imgOf(p)}
                    alt=""
                    className="-ml-2 h-9 w-9 rounded-full border-2 border-[var(--ed-cream)] object-cover first:ml-0"
                  />
                ))}
                <Link
                  to="/products"
                  aria-label="Shop all"
                  className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white transition-transform duration-300 hover:rotate-90"
                >
                  <Plus size={16} />
                </Link>
              </div>
              <span className="ed-mono hidden gap-6 text-[10px] md:flex">
                <span>[LIMITED DROP]</span>
                <span>[ESSENTIALS]</span>
              </span>
            </div>
          </div>
        </div>

        {/* giant headline, overlapping the bottom of the photos */}
        <h1
          className="ed-hero-title ed-display relative z-10 -mt-[2.2vw] flex select-none justify-between gap-[0.12em] whitespace-nowrap text-[11.4vw] leading-[0.9] text-[var(--ed-brown)] md:-mt-[6vw] md:gap-0 md:text-[clamp(52px,12.6vw,190px)]"
          aria-label="Own the streets"
        >
          {HEADLINE.map((word) => (
            <span key={word} className="flex" aria-hidden="true">
              {word.split("").map((c, i) => (
                <span key={`${c}-${i}`} className="inline-block overflow-hidden pb-[0.04em]">
                  <span className="ed-hero-char inline-block transition-colors duration-200 hover:text-[var(--ed-orange)]">
                    {c}
                  </span>
                </span>
              ))}
            </span>
          ))}
        </h1>
      </div>
    </section>
  );
}
