// Giant category names that scroll sideways forever.
//   GSAP: the endless loop; ScrollTrigger speeds it up (and flips its direction) with the page scroll.

import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";

import { gsap, ScrollTrigger, prefersReducedMotion } from "./gsap";

const FALLBACK = ["T-shirts", "Shirts", "Jeans", "Bundles"];

export default function CategoryMarquee({ categories }) {
  const root = useRef(null);
  const track = useRef(null);

  const items = useMemo(() => {
    const named = (categories || [])
      .filter((c) => c?.name)
      .slice(0, 8)
      .map((c) => ({
        label: c.name,
        to: `/products?category=${encodeURIComponent(c.slug || c.name)}`,
      }));

    return named.length
      ? named
      : FALLBACK.map((label) => ({ label, to: "/products" }));
  }, [categories]);

  useEffect(() => {
    if (prefersReducedMotion() || !track.current) return undefined;

    const ctx = gsap.context(() => {
      const loop = gsap.to(track.current, {
        xPercent: -50,
        duration: 45,
        ease: "none",
        repeat: -1,
      });

      ScrollTrigger.create({
        trigger: root.current,
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => {
          const boost = 1 + Math.min(Math.abs(self.getVelocity()) / 250, 6);
          loop.timeScale(self.direction * boost);
          gsap.to(loop, { timeScale: self.direction, duration: 0.6, overwrite: true });
        },
      });
    }, root);

    return () => ctx.revert();
  }, [items]);

  return (
    <section
      ref={root}
      aria-label="Categories"
      className="overflow-hidden border-b border-[#E7E4DE] bg-white py-8 md:py-11"
    >
      {/* Two copies so the loop can wrap seamlessly at -50%. */}
      <div ref={track} className="flex w-max items-center whitespace-nowrap">
        {[0, 1].map((copy) =>
          items.map((item, i) => (
            <span key={`${copy}-${item.label}-${i}`} className="flex items-center gap-8 pr-8 md:gap-14 md:pr-14">
              <Link
                to={item.to}
                tabIndex={copy ? -1 : 0}
                aria-hidden={copy ? true : undefined}
                className={`font-display text-[clamp(38px,8vw,112px)] font-black uppercase leading-none tracking-[-0.04em] transition-opacity hover:opacity-60 ${
                  i % 2 ? "text-transparent" : "text-black"
                }`}
                style={i % 2 ? { WebkitTextStroke: "2px #0B0B0B" } : undefined}
              >
                {item.label}
              </Link>
              <span className="h-3 w-3 shrink-0 rounded-full border-2 border-black bg-black md:h-[18px] md:w-[18px]" />
            </span>
          ))
        )}
      </div>
    </section>
  );
}
