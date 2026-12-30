// The story, told as chapters: one per category (real categories + real photos).
//   Left (desktop): a sticky title with a big chapter counter that changes as you scroll.
//   Right: tall chapters. Each photo is revealed with a clip-path wipe while a parallax scale settles.
//   GSAP + ScrollTrigger (reveal, parallax, active chapter) + Framer Motion (counter swap).
// Chapter lines are short brand copy keyed by category name; edit LINES below.

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import { gsap, ScrollTrigger, prefersReducedMotion } from "./gsap";
import { SplitHeading } from "./Reveal";

const EASE = [0.16, 1, 0.3, 1];

const LINES = {
  hoodie: "Heavyweight, oversized and loud. The one you reach for first.",
  jeans: "Wide-leg and relaxed, washed to look like you've had them for years.",
  shirt: "Easy layers that work open, buttoned or thrown over a tee.",
  jacket: "The last layer that finishes the look, cut roomy for real days.",
  cargo: "Utility pockets, relaxed fit. Built for moving around.",
  pant: "Utility pockets, relaxed fit. Built for moving around.",
  tshirt: "Soft, easy and made to be worn on repeat.",
};

const lineFor = (c) =>
  LINES[String(c.slug || c.name || "").toLowerCase()] ||
  "Cut for real days and dropped in small batches.";

export default function StoryChapters({ categories, products }) {
  const root = useRef(null);
  const [active, setActive] = useState(0);

  const chapters = useMemo(
    () =>
      (categories || [])
        .map((c) => {
          const p = products.find((x) => x.category?.name === c.name && x.images?.length);
          return { c, image: p?.images?.[1] || p?.images?.[0] || c.photo };
        })
        .filter((x) => x.image)
        .slice(0, 3),
    [categories, products]
  );

  useEffect(() => {
    if (!root.current || !chapters.length) return undefined;

    const ctx = gsap.context(() => {
      gsap.utils.toArray(".sc-chapter").forEach((el, i) => {
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (self) => self.isActive && setActive(i),
        });

        if (prefersReducedMotion()) return;

        gsap.fromTo(
          el.querySelector(".sc-wipe"),
          { clipPath: "inset(100% 0% 0% 0%)" },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            ease: "none",
            scrollTrigger: { trigger: el, start: "top 88%", end: "top 30%", scrub: true },
          }
        );

        gsap.fromTo(
          el.querySelector(".sc-photo"),
          { scale: 1.35, yPercent: -6 },
          {
            scale: 1,
            yPercent: 6,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
          }
        );

        gsap.from(el.querySelectorAll(".sc-in"), {
          opacity: 0,
          y: 40,
          stagger: 0.1,
          duration: 0.9,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 60%" },
        });
      });
    }, root);

    return () => ctx.revert();
  }, [chapters.length]);

  if (!chapters.length) return null;

  const total = String(chapters.length).padStart(2, "0");

  return (
    <section ref={root} className="bg-[#0B0B0B] py-24 text-white md:py-40">
      <div className="mx-auto grid max-w-[1440px] gap-16 px-5 md:px-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        {/* sticky title */}
        <div className="lg:sticky lg:top-[130px] lg:self-start">
          <p className="mb-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A8A8A8]">
            <span className="h-px w-10 bg-white/40" />
            The story
          </p>

          <SplitHeading
            lines={["Where a look", "ends, your", "story starts"]}
            className="font-display text-[clamp(38px,4.3vw,72px)] font-black uppercase leading-[0.92] tracking-[-0.04em]"
          />

          <div className="mt-14 hidden items-end gap-4 lg:flex">
            <div className="relative h-[clamp(96px,11vw,170px)] w-[clamp(120px,14vw,220px)] overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={active}
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "-100%" }}
                  transition={{ duration: 0.7, ease: EASE }}
                  className="font-display absolute inset-0 block text-[clamp(96px,11vw,170px)] font-black leading-none tracking-[-0.05em] text-white"
                >
                  {String(active + 1).padStart(2, "0")}
                </motion.span>
              </AnimatePresence>
            </div>
            <span className="pb-3 text-2xl font-semibold text-[#5A5A5A]">/ {total}</span>
          </div>
        </div>

        {/* chapters */}
        <div className="flex flex-col gap-24 md:gap-40">
          {chapters.map(({ c, image }, i) => (
            <article key={c._id || c.name} className="sc-chapter">
              <Link
                to={`/products?category=${encodeURIComponent(c.slug || c.name)}`}
                className="group block"
              >
                <div className="sc-wipe overflow-hidden rounded-[28px] bg-[#1A1A1A]">
                  <div className="aspect-[4/5] w-full overflow-hidden">
                    <img
                      src={image}
                      alt={c.name}
                      loading="lazy"
                      className="sc-photo h-full w-full object-cover"
                    />
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
                  <div className="max-w-[520px]">
                    <p className="sc-in text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A8A8A8]">
                      Chapter {String(i + 1).padStart(2, "0")}
                    </p>
                    <h3
                      className="sc-in font-display mt-3 text-[clamp(36px,6.5vw,104px)] font-black uppercase leading-[0.9] tracking-[-0.04em] text-transparent transition-colors duration-500 group-hover:text-white"
                      style={{ WebkitTextStroke: "2px #fff" }}
                    >
                      {c.name}
                    </h3>
                    <p className="sc-in mt-5 text-lg leading-relaxed text-[#C9C9C9]">{lineFor(c)}</p>
                  </div>

                  <span className="sc-in flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform duration-500 group-hover:rotate-45">
                    <ArrowUpRight className="h-6 w-6" strokeWidth={2.2} />
                  </span>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
