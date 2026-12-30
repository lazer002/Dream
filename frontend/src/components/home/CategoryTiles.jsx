// Shop by category: three big tiles from the real categories.
//   GSAP + ScrollTrigger: each photo drifts (parallax) inside its frame while you scroll.
//   Framer Motion: staggered rise-in and the arrow button.

import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import { gsap, prefersReducedMotion } from "./gsap";

const EASE = [0.16, 1, 0.3, 1];
const photoFor = (c, products) =>
  c.photo || products.find((p) => p.category?.name === c.name)?.images?.[0] || "/images/placeholder.png";

const ARROW = ["bg-black text-white", "bg-white text-black", "bg-white text-black"];

export default function CategoryTiles({ categories, products = [] }) {
  const root = useRef(null);
  const tiles = (categories || []).filter((c) => c?.name).slice(0, 3);

  useEffect(() => {
    if (prefersReducedMotion() || !root.current) return undefined;

    const ctx = gsap.context(() => {
      gsap.utils.toArray(".ct-photo").forEach((img) => {
        gsap.fromTo(
          img,
          { yPercent: -7 },
          {
            yPercent: 7,
            ease: "none",
            scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true },
          }
        );
      });
    }, root);

    return () => ctx.revert();
  }, [tiles.length]);

  if (!tiles.length) return null;

  return (
    <section ref={root} className="bg-white pb-24 pt-8 md:pb-40">
      <div className="mx-auto max-w-[1440px] px-5 md:px-12">
        <div className="mb-10 flex items-end justify-between md:mb-12">
          <div>
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Shop by category
            </p>
            <h2 className="font-display text-[clamp(38px,10vw,150px)] font-black uppercase leading-[0.9] tracking-[-0.04em]">
              Find your
              <br />
              fit
            </h2>
          </div>
          <Link
            to="/products"
            className="border-b-2 border-black pb-1 text-[13px] font-bold uppercase tracking-[0.12em]"
          >
            All products
          </Link>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-3 md:gap-6">
          {tiles.map((c, i) => (
            <motion.div
              key={c._id || c.name}
              initial={{ opacity: 0, y: 70 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -10% 0px" }}
              transition={{ duration: 1, ease: EASE, delay: i * 0.12 }}
              className={i === 1 ? "md:mt-16" : ""}
            >
              <Link
                to={`/products?category=${encodeURIComponent(c.slug || c.name)}`}
                className="group relative block h-[480px] overflow-hidden rounded-3xl bg-neutral-200 md:h-[720px]"
              >
                <img
                  src={photoFor(c, products)}
                  alt={c.name}
                  loading="lazy"
                  className="ct-photo absolute -top-[8%] h-[116%] w-full object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.06]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />

                <span
                  className="font-display absolute left-6 top-4 text-[88px] font-black leading-none text-transparent"
                  style={{ WebkitTextStroke: "2px #fff" }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>

                <div className="absolute inset-x-6 bottom-6 flex items-center justify-between gap-4 text-white">
                  <span className="font-display text-[clamp(28px,3vw,40px)] font-black uppercase leading-none tracking-[-0.03em]">
                    {c.name}
                  </span>
                  <span
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-transform duration-500 group-hover:rotate-45 ${
                      ARROW[i % ARROW.length]
                    }`}
                  >
                    <ArrowUpRight className="h-[22px] w-[22px]" strokeWidth={2.2} />
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
