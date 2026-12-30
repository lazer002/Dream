// "Build your look": a pinned, scroll-scrubbed story (desktop). As you scroll, the section stays put
// while the three steps light up one by one, the top and bottom pieces slide together and the price
// counts down to the 10% look discount.
//   GSAP + ScrollTrigger: pin + scrub timeline. Below 1024px there is no pin, just a plain stacked layout.
//
// Uses real products: a top and (if there is one) a bottom, so the prices are real.

import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";

import { gsap, money, prefersReducedMotion } from "./gsap";

const STEPS = [
  { n: "01", title: "Pick your top", text: "Tees, polos and shirts, straight from the drop." },
  { n: "02", title: "Pick your bottom", text: "Jeans and trousers to finish the look." },
  { n: "03", title: "We take 10% off", text: "The pair is discounted automatically in your bag." },
];

const isBottom = (p) => /jean|pant|trouser|short|chino|denim/i.test(p.category?.name || p.title || "");

export default function BuildLook({ products }) {
  const root = useRef(null);

  const [top, bottom] = useMemo(() => {
    const list = products.filter((p) => p.images?.[0]);
    const bottoms = list.filter(isBottom);
    const tops = list.filter((p) => !isBottom(p));
    const a = tops[0] || list[0];
    const b = bottoms[0] || list.find((p) => p !== a);
    return [a, b];
  }, [products]);

  const total = Math.round((Number(top?.price) || 0) + (Number(bottom?.price) || 0));
  const discounted = Math.round(total * 0.9);

  useEffect(() => {
    if (prefersReducedMotion() || !root.current) return undefined;

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px)", () => {
      const price = { v: total };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current,
          start: "top top+=96",
          end: "+=1500",
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
        },
        defaults: { ease: "none" },
      });

      // start state
      gsap.set(".bl-top", { xPercent: -30, opacity: 0.25 });
      gsap.set(".bl-bottom", { xPercent: 30, opacity: 0 });
      gsap.set(".bl-plus", { scale: 0, rotate: -90 });
      gsap.set(".bl-summary", { y: 40, opacity: 0 });
      gsap.set(".bl-step", { opacity: 0.35 });
      gsap.set(".bl-step-0", { opacity: 1 });

      tl.to(".bl-top", { xPercent: 0, opacity: 1, duration: 1 })
        .to(".bl-step-0", { opacity: 0.35, duration: 0.3 }, ">0.2")
        .to(".bl-step-1", { opacity: 1, duration: 0.3 }, "<")
        .to(".bl-bottom", { xPercent: 0, opacity: 1, duration: 1 }, "<")
        .to(".bl-plus", { scale: 1, rotate: 0, duration: 0.5, ease: "back.out(2)" }, ">-0.2")
        .to(".bl-step-1", { opacity: 0.35, duration: 0.3 }, ">0.3")
        .to(".bl-step-2", { opacity: 1, duration: 0.3 }, "<")
        .to(".bl-summary", { y: 0, opacity: 1, duration: 0.6 }, "<")
        .to(
          price,
          {
            v: discounted,
            duration: 0.8,
            onUpdate: () => {
              const el = root.current?.querySelector(".bl-price");
              if (el) el.textContent = money(Math.round(price.v));
            },
          },
          "<0.2"
        )
        .to(".bl-progress", { scaleY: 1, duration: 3.4 }, 0);

      return () => {
        const el = root.current?.querySelector(".bl-price");
        if (el) el.textContent = money(discounted);
      };
    });

    return () => mm.revert();
  }, [total, discounted]);

  if (!top) return null;

  return (
    <section ref={root} className="overflow-x-clip bg-[#F4F2EE]">
      <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 py-16 md:px-12 lg:h-[calc(100svh-96px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-20 lg:py-0">
        {/* TEXT */}
        <div>
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
            Build your look
          </p>
          <h2 className="font-display text-[clamp(36px,5.6vw,92px)] lg:text-[min(5.6vw,10vh,92px)] font-black uppercase leading-[0.92] tracking-[-0.04em]">
            Two pieces.
            <br />
            One look.
            <br />
            <span className="text-transparent" style={{ WebkitTextStroke: "2px #0B0B0B" }}>
              10% off.
            </span>
          </h2>

          <div className="relative mt-8 max-w-[520px] pl-6 lg:mt-[min(32px,3vh)]">
            <span className="absolute bottom-0 left-0 top-0 w-[2px] bg-[#CFCBC2]" />
            <span className="bl-progress absolute bottom-0 left-0 top-0 w-[2px] origin-top bg-black lg:scale-y-0" />
            {STEPS.map((s, i) => (
              <div key={s.n} className={`bl-step bl-step-${i} flex items-start gap-5 py-4 lg:py-[min(16px,1.5vh)]`}>
                <span className="font-display w-9 text-xl font-black">{s.n}</span>
                <div>
                  <p className="text-[19px] font-semibold">{s.title}</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-600">{s.text}</p>
                </div>
              </div>
            ))}
          </div>

          <Link
            to="/build-your-look"
            className="mt-8 inline-flex h-[52px] lg:mt-[min(32px,3vh)] items-center rounded-full bg-black px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-neutral-700"
          >
            Start building →
          </Link>
        </div>

        {/* STAGE */}
        <div className="relative mx-auto h-[480px] w-full max-w-[720px] md:h-[740px] lg:h-[min(740px,calc(100svh-96px-40px))]">
          <Link
            to={`/product/${top.publicId}`}
            className="bl-top absolute left-0 top-0 block h-[78%] w-[58%] overflow-hidden rounded-3xl bg-[#D8D4CD]"
          >
            <img src={top.images[0]} alt={top.title} className="h-full w-full object-cover" loading="lazy" />
            <span className="absolute left-4 top-4 rounded-full bg-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em]">
              Top · {money(top.price)}
            </span>
          </Link>

          {bottom && (
            <Link
              to={`/product/${bottom.publicId}`}
              className="bl-bottom absolute bottom-0 right-0 block h-[72%] w-[52%] overflow-hidden rounded-3xl bg-[#A3B3CE] shadow-[0_30px_60px_rgba(0,0,0,.18)]"
            >
              <img src={bottom.images[0]} alt={bottom.title} className="h-full w-full object-cover" loading="lazy" />
              <span className="absolute left-4 top-4 rounded-full bg-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em]">
                Bottom · {money(bottom.price)}
              </span>
            </Link>
          )}

          <span className="bl-plus absolute left-[44%] top-[56%] z-10 flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[#F4F2EE] bg-black text-white">
            <Plus className="h-[22px] w-[22px]" strokeWidth={2.6} />
          </span>

          <div className="bl-summary absolute bottom-3 left-0 min-w-[250px] rounded-[20px] bg-[#0B0B0B] px-[22px] py-[18px] text-white">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A8A8A8]">Your look</p>
            <p className="mt-2 flex items-baseline gap-2.5">
              <b className="bl-price text-[28px] tracking-tight">{money(discounted)}</b>
              <span className="text-sm text-[#A8A8A8] line-through">{money(total)}</span>
              <span className="text-xs font-bold text-white">−10%</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
