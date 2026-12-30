// "Steal the deal": a lime band with the most-discounted products scrolling past on their own.
//   GSAP: endless loop that pauses while the pointer is over it. Cards are real products.

import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { gsap, money, prefersReducedMotion } from "./gsap";

const discountOf = (p) =>
  Number(p.oldPrice) > Number(p.price)
    ? Math.round(((Number(p.oldPrice) - Number(p.price)) / Number(p.oldPrice)) * 100)
    : 0;

export default function DealsBand({ products }) {
  const track = useRef(null);

  const deals = useMemo(
    () =>
      products
        .filter((p) => p.images?.[0] && discountOf(p) > 0)
        .sort((a, b) => discountOf(b) - discountOf(a))
        .slice(0, 8),
    [products]
  );

  useEffect(() => {
    if (prefersReducedMotion() || !track.current || deals.length < 3) return undefined;

    const loop = gsap.to(track.current, { xPercent: -50, duration: 50, ease: "none", repeat: -1 });
    const el = track.current.parentElement;
    const slow = () => gsap.to(loop, { timeScale: 0, duration: 0.5 });
    const go = () => gsap.to(loop, { timeScale: 1, duration: 0.5 });

    el.addEventListener("mouseenter", slow);
    el.addEventListener("mouseleave", go);

    return () => {
      el.removeEventListener("mouseenter", slow);
      el.removeEventListener("mouseleave", go);
      loop.kill();
    };
  }, [deals.length]);

  if (deals.length < 3) return null;

  return (
    <section className="overflow-hidden bg-[#F4F2EE] py-20 text-black md:py-28">
      <div className="mx-auto mb-12 flex max-w-[1440px] flex-wrap items-end justify-between gap-6 px-5 md:px-12">
        <h2 className="font-display text-[clamp(38px,9vw,140px)] font-black uppercase leading-[0.85] tracking-[-0.05em]">
          Steal
          <br />
          the deal
        </h2>
        <Link
          to="/products?onSale=true"
          className="group flex h-14 items-center gap-3 rounded-full bg-black px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-white hover:text-black"
        >
          All sale items
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="w-full">
        <div ref={track} className="flex w-max gap-5 pl-5 md:pl-12">
          {[0, 1].map((copy) =>
            deals.map((p) => (
              <Link
                key={`${copy}-${p.publicId || p._id}`}
                to={`/product/${p.publicId}`}
                tabIndex={copy ? -1 : 0}
                aria-hidden={copy ? true : undefined}
                className="group block w-[260px] shrink-0 md:w-[320px]"
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-3xl bg-black/10">
                  <img
                    src={p.images[0]}
                    alt={p.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 rounded-full bg-black px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white">
                    −{discountOf(p)}%
                  </span>
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <p className="line-clamp-1 text-[15px] font-semibold">{p.title}</p>
                  <p className="shrink-0 text-[15px] font-bold">{money(p.price)}</p>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
