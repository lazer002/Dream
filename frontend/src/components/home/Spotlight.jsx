// Product spotlight: the best-discounted product gets a full-screen, scroll-driven showcase (desktop).
//   GSAP + ScrollTrigger: pins the section; the photo frame grows, the photos crossfade one after the
//   other, a giant category word slides behind it and the detail rows appear one by one.
// Everything shown is real product data (price, discount, sizes in stock, stock level, photos).

import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";

import { gsap, money, prefersReducedMotion } from "./gsap";

const discountOf = (p) =>
  Number(p.oldPrice) > Number(p.price)
    ? ((Number(p.oldPrice) - Number(p.price)) / Number(p.oldPrice)) * 100
    : 0;

export default function Spotlight({ products, onQuickAdd }) {
  const root = useRef(null);

  const pick = useMemo(
    () =>
      products
        .filter((p) => (p.images?.length || 0) >= 2)
        .sort((a, b) => discountOf(b) - discountOf(a))[0],
    [products]
  );

  useEffect(() => {
    if (prefersReducedMotion() || !root.current || !pick) return undefined;

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px)", () => {
      const imgs = gsap.utils.toArray(".sp-img");

      gsap.set(".sp-frame", { scale: 0.74, borderRadius: 40 });
      gsap.set(imgs.slice(1), { opacity: 0 });
      gsap.set(".sp-row", { opacity: 0, y: 40 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current,
          start: "top top+=96",
          end: "+=2200",
          pin: true,
          scrub: 0.7,
          anticipatePin: 1,
        },
        defaults: { ease: "none" },
      });

      tl.to(".sp-frame", { scale: 1, borderRadius: 24, duration: 1.2 })
        .to(".sp-word", { xPercent: -28, duration: 4.6 }, 0)
        .to(".sp-row-0", { opacity: 1, y: 0, duration: 0.6 }, 0.6)
        .to(".sp-row-1", { opacity: 1, y: 0, duration: 0.6 }, 1.6)
        .to(".sp-row-2", { opacity: 1, y: 0, duration: 0.6 }, 2.6)
        .to(".sp-row-3", { opacity: 1, y: 0, duration: 0.6 }, 3.4);

      imgs.slice(1).forEach((img, i) => {
        tl.to(img, { opacity: 1, duration: 0.8 }, 1.2 + i * 1.2);
      });

      tl.to(".sp-bar", { scaleX: 1, duration: 4.6 }, 0);
    });

    return () => mm.revert();
  }, [pick]);

  if (!pick) return null;

  const imgs = pick.images.slice(0, 4);
  const price = Number(pick.price) || 0;
  const was = Number(pick.oldPrice) > price ? Number(pick.oldPrice) : null;
  const off = Math.round(discountOf(pick));

  const inventory = pick.inventory || {};
  const stock = inventory.stock || inventory;
  const sizes = Object.entries(stock)
    .filter(([k, q]) => typeof q === "number" && Number(q) > 0 && !["reserved", "available"].includes(k))
    .map(([k]) => k);
  const total = Object.entries(stock).reduce(
    (s, [k, q]) => (["reserved", "available"].includes(k) ? s : s + Math.max(0, Number(q) || 0)),
    0
  );

  const rows = [
    { k: "The deal", v: was ? `${off}% off, now ${money(price)} (was ${money(was)})` : money(price) },
    { k: "Sizes in stock", v: sizes.length ? sizes.join("  ·  ") : "Check the product page" },
    { k: "Availability", v: total > 0 && total <= 5 ? `Only ${total} left` : "Ready to ship" },
    { k: "Category", v: pick.category?.name || "ENDPOINT" },
  ];

  return (
    <section ref={root} className="relative overflow-hidden bg-[#0B0B0B] text-white">
      <div className="relative mx-auto grid max-w-[1440px] lg:h-[calc(100svh-96px)] items-center gap-12 px-5 py-20 md:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:py-0">
        {/* giant word behind */}
        <p
          aria-hidden="true"
          className="sp-word font-display pointer-events-none absolute left-[2%] top-1/2 -translate-y-1/2 whitespace-nowrap text-[clamp(180px,30vw,460px)] font-black uppercase leading-none tracking-[-0.05em] text-transparent"
          style={{ WebkitTextStroke: "2px #262626" }}
        >
          {pick.category?.name || "Spotlight"} · {pick.category?.name || "Spotlight"}
        </p>

        <div className="relative z-10">
          <p className="mb-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A8A8A8]">
            <span className="h-px w-10 bg-white/40" />
            Spotlight
          </p>
          <h2 className="font-display text-[clamp(38px,5.6vw,92px)] lg:text-[min(5.6vw,9vh,92px)] font-black uppercase leading-[0.92] tracking-[-0.04em]">
            {pick.title}
          </h2>

          <div className="relative mt-10 max-w-[560px] lg:mt-[min(40px,4vh)]">
            <span className="absolute inset-x-0 top-0 h-px bg-[#2E2E2E]" />
            <span className="sp-bar absolute inset-x-0 top-0 h-px origin-left bg-[#B6FF2E] lg:scale-x-0" />
            {rows.map((r, i) => (
              <div
                key={r.k}
                className={`sp-row sp-row-${i} flex items-baseline justify-between gap-6 border-b border-[#1F1F1F] py-5 lg:py-[min(20px,2vh)]`}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A8A8A8]">
                  {r.k}
                </span>
                <span className="text-right text-[17px] font-medium">{r.v}</span>
              </div>
            ))}
          </div>

          <div className="mt-9 flex flex-wrap gap-3 lg:mt-[min(36px,3.5vh)]">
            <button
              type="button"
              onClick={() => onQuickAdd(pick)}
              className="flex h-14 items-center gap-2.5 rounded-full bg-white px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-black transition hover:bg-neutral-200"
            >
              <ShoppingBag className="h-4 w-4" />
              Quick add
            </button>
            <Link
              to={`/product/${pick.publicId}`}
              className="flex h-14 items-center rounded-full border border-white/45 px-8 text-[13px] font-bold uppercase tracking-[0.12em] transition hover:bg-white hover:text-black"
            >
              View product
            </Link>
          </div>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[560px]">
          <div className="sp-frame relative mx-auto aspect-[3/4] w-full overflow-hidden rounded-3xl bg-[#1A1A1A] lg:h-[min(780px,calc(100svh-96px-48px))] lg:w-auto">
            {imgs.map((src, i) => (
              <img
                key={src}
                src={src}
                alt={i === 0 ? pick.title : ""}
                loading="lazy"
                className="sp-img absolute inset-0 h-full w-full object-cover"
              />
            ))}
            {off > 0 && (
              <span className="absolute left-5 top-5 rounded-full bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-black">
                {off}% off
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
