// Two tilted text bands crossing each other. They loop in opposite directions and speed up with the
// scroll speed.
//   GSAP + ScrollTrigger

import { useEffect, useRef } from "react";

import { gsap, ScrollTrigger, prefersReducedMotion } from "./gsap";

const WORD = "Wear your story ✦ ";

function Band({ trackRef, className, dark }) {
  return (
    <div className={`absolute inset-x-[-5%] flex h-[88px] items-center overflow-hidden md:h-[120px] ${className}`}>
      <div ref={trackRef} className="flex w-max whitespace-nowrap">
        {[0, 1].map((copy) => (
          <span
            key={copy}
            className={`font-display text-[40px] font-black uppercase tracking-[-0.03em] md:text-[64px] ${
              dark ? "text-white" : "text-black"
            }`}
          >
            {WORD.repeat(8)}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function CrossBands() {
  const root = useRef(null);
  const a = useRef(null);
  const b = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion() || !a.current || !b.current) return undefined;

    const ctx = gsap.context(() => {
      const one = gsap.fromTo(a.current, { xPercent: 0 }, { xPercent: -50, duration: 60, ease: "none", repeat: -1 });
      const two = gsap.fromTo(b.current, { xPercent: -50 }, { xPercent: 0, duration: 60, ease: "none", repeat: -1 });

      ScrollTrigger.create({
        trigger: root.current,
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => {
          const boost = 1 + Math.min(Math.abs(self.getVelocity()) / 300, 5);
          one.timeScale(boost);
          two.timeScale(boost);
          gsap.to([one, two], { timeScale: 1, duration: 0.7, overwrite: true });
        },
      });
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} aria-hidden="true" className="relative h-[260px] overflow-hidden bg-white md:h-[340px]">
      <Band trackRef={a} dark className="top-[42px] -rotate-[3deg] bg-black md:top-[70px]" />
      <Band trackRef={b} className="top-[96px] rotate-[2.5deg] bg-[#E9E6DF] md:top-[130px]" />
    </section>
  );
}
