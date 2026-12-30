// Ticker strip under the hero. It loops forever (GSAP) and speeds up while you scroll.

import { useEffect, useRef } from "react";

import { gsap, prefersReducedMotion, ScrollTrigger } from "../gsap";

const ITEMS = ["Arrivals", "Premium fabrics", "Limited edition", "Bold look", "Free delivery", "Easy returns"];

export default function EditorialMarquee() {
  const root = useRef(null);
  const track = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion() || !track.current) return undefined;

    const ctx = gsap.context(() => {
      const loop = gsap.to(track.current, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });

      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          const boost = 1 + Math.min(Math.abs(self.getVelocity()) / 260, 6);

          gsap.killTweensOf(loop);
          loop.timeScale(boost);
          gsap.to(loop, { timeScale: 1, duration: 1.1, ease: "power2.out" });
        },
      });
    }, root);

    return () => ctx.revert();
  }, []);

  // two identical halves so the loop is seamless
  const half = (key) => (
    <div key={key} className="flex shrink-0 items-center" aria-hidden={key === "b" ? "true" : undefined}>
      {ITEMS.map((t) => (
        <div key={t} className="flex items-center">
          <span className="ed-mono whitespace-nowrap px-6 text-[12px] font-bold uppercase tracking-wide md:px-10 md:text-[13px]">
            {t}
          </span>
          <span className="text-[22px] font-light leading-none">+</span>
        </div>
      ))}
    </div>
  );

  return (
    <div
      ref={root}
      className="mt-6 overflow-hidden border-y border-[var(--ed-brown)]/25 py-4 text-[var(--ed-brown)] md:mt-10 md:py-5"
    >
      <div ref={track} className="ed-marquee-track flex w-max">
        {half("a")}
        {half("b")}
      </div>
    </div>
  );
}
