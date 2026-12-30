// "Built for real days": two overlapping photos that drift at different speeds next to the story copy.
//   GSAP + ScrollTrigger: parallax. Framer Motion (SplitHeading): headline reveal.

import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";

import { gsap, prefersReducedMotion } from "./gsap";
import { SplitHeading } from "./Reveal";

export default function BrandStory({ products, categories }) {
  const root = useRef(null);

  const [first, second] = useMemo(() => {
    const withPhotos = products.filter((p) => p.images?.[0]);
    const a = withPhotos[0];
    const b = withPhotos.find((p) => p.category?.name !== a?.category?.name) || withPhotos[1];
    return [a, b];
  }, [products]);

  useEffect(() => {
    if (prefersReducedMotion() || !root.current) return undefined;

    const ctx = gsap.context(() => {
      const scrub = { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true };
      gsap.to(".bs-a", { yPercent: -12, ease: "none", scrollTrigger: scrub });
      gsap.to(".bs-b", { yPercent: 16, ease: "none", scrollTrigger: scrub });
      gsap.to(".bs-sticker", { rotate: 120, ease: "none", scrollTrigger: scrub });
      gsap.from(".bs-fact", {
        opacity: 0,
        x: 40,
        stagger: 0.12,
        duration: 0.9,
        ease: "expo.out",
        scrollTrigger: { trigger: ".bs-facts", start: "top 85%" },
      });
    }, root);

    return () => ctx.revert();
  }, [first?.publicId]);

  if (!first) return null;

  const names = (categories || []).map((c) => c.name).filter(Boolean);

  return (
    <section ref={root} className="overflow-hidden bg-white py-24 md:py-36">
      <div className="mx-auto grid max-w-[1440px] items-center gap-16 px-5 md:px-12 lg:grid-cols-2 lg:gap-24">
        {/* photos */}
        <div className="relative mx-auto h-[520px] w-full max-w-[600px] md:h-[720px]">
          <div className="bs-a absolute left-0 top-0 h-[78%] w-[62%] overflow-hidden rounded-3xl bg-neutral-200">
            <img src={first.images[0]} alt={first.title} loading="lazy" className="h-full w-full object-cover" />
          </div>
          {second && (
            <div className="bs-b absolute bottom-0 right-0 h-[62%] w-[50%] overflow-hidden rounded-3xl bg-neutral-200 shadow-2xl">
              <img src={second.images[0]} alt={second.title} loading="lazy" className="h-full w-full object-cover" />
            </div>
          )}
          <div className="bs-sticker absolute -right-2 top-[12%] flex h-28 w-28 items-center justify-center rounded-full bg-black text-white md:h-36 md:w-36">
            <svg viewBox="0 0 132 132" className="absolute inset-0 h-full w-full" aria-hidden="true">
              <defs>
                <path id="bs-circle" d="M66 66 m-48 0 a48 48 0 1 1 96 0 a48 48 0 1 1 -96 0" />
              </defs>
              <text className="font-display" fontWeight="800" fontSize="12" letterSpacing="3.2" fill="#fff">
                <textPath href="#bs-circle">MADE FOR REAL DAYS • MADE FOR REAL DAYS •</textPath>
              </text>
            </svg>
          </div>
        </div>

        {/* copy */}
        <div>
          <p className="mb-6 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-600">
            Our story
          </p>
          <SplitHeading
            lines={["Built for", "real days"]}
            outlineLast
            className="font-display text-[clamp(38px,8vw,130px)] font-black uppercase leading-[0.9] tracking-[-0.045em]"
          />
          <p className="mt-8 max-w-[520px] text-lg leading-relaxed text-neutral-700">
            Clothes that feel as good on a Monday commute as on a Saturday night. We keep the fits
            easy, the graphics loud and the drops small, so what you wear still feels like yours.
          </p>

          <div className="bs-facts mt-10 max-w-[520px] divide-y divide-neutral-200 border-y border-neutral-200">
            {[
              ["Easy fits", "Oversized, relaxed and wide-leg cuts."],
              ["Small drops", "New styles land often, in limited runs."],
              ["Made to mix", "Pair any top and bottom and save 10%."],
            ].map(([t, d]) => (
              <div key={t} className="bs-fact flex items-baseline justify-between gap-6 py-5">
                <span className="text-[17px] font-semibold">{t}</span>
                <span className="text-right text-sm text-neutral-600">{d}</span>
              </div>
            ))}
          </div>

          {names.length > 0 && (
            <p className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
              {names.slice(0, 6).join("  /  ")}
            </p>
          )}

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              to="/products"
              className="flex h-14 items-center rounded-full bg-black px-9 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-neutral-700"
            >
              Shop the drop
            </Link>
            <Link
              to="/build-your-look"
              className="flex h-14 items-center rounded-full border border-black px-9 text-[13px] font-bold uppercase tracking-[0.12em] transition hover:bg-black hover:text-white"
            >
              Build your look
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
