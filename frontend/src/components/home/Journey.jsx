// "From drop to doorstep": four steps along a line that draws itself as you scroll.
//   GSAP + ScrollTrigger: line draw + step highlight. Steps use facts from the help centre.

import { useEffect, useRef } from "react";
import { PackageCheck, RotateCcw, ShoppingBag, Wallet } from "lucide-react";

import { gsap, prefersReducedMotion } from "./gsap";
import { SplitHeading } from "./Reveal";

const STEPS = [
  { icon: ShoppingBag, title: "Pick your piece", text: "Browse the drop, choose a size and tap Quick add straight from any card." },
  { icon: Wallet, title: "Pay your way", text: "UPI, cards, net banking, wallets and Cash on Delivery where available." },
  { icon: PackageCheck, title: "Track every step", text: "Follow your order any time from Profile, then Orders." },
  { icon: RotateCcw, title: "Changed your mind?", text: "Returns are accepted within 7 days of delivery." },
];

export default function Journey() {
  const root = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion() || !root.current) return undefined;

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px)", () => {
      gsap.set(".jn-step", { opacity: 0.3 });
      gsap.set(".jn-dot", { backgroundColor: "#fff" });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: ".jn-steps", start: "top 70%", end: "bottom 55%", scrub: 0.6 },
        defaults: { ease: "none" },
      });

      tl.fromTo(".jn-line", { scaleX: 0 }, { scaleX: 1, duration: STEPS.length });

      STEPS.forEach((_, i) => {
        tl.to(`.jn-step-${i}`, { opacity: 1, duration: 0.4 }, i)
          .to(`.jn-dot-${i}`, { backgroundColor: "#0B0B0B", scale: 1.25, duration: 0.3 }, i);
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={root} className="bg-[#F4F2EE] py-24 md:py-36">
      <div className="mx-auto max-w-[1440px] px-5 md:px-12">
        <p className="mb-6 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-600">
          How it works
        </p>
        <SplitHeading
          lines={["From drop", "to doorstep"]}
          className="font-display text-[clamp(38px,8vw,120px)] font-black uppercase leading-[0.9] tracking-[-0.045em]"
        />

        <div className="jn-steps relative mt-20">
          <span className="absolute left-0 right-0 top-[11px] hidden h-[2px] bg-[#D4D1CB] lg:block" />
          <span className="jn-line absolute left-0 right-0 top-[11px] hidden h-[2px] origin-left bg-black lg:block" />

          <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className={`jn-step jn-step-${i}`}>
                <span
                  className={`jn-dot jn-dot-${i} relative z-10 mb-8 block h-6 w-6 rounded-full border-2 border-black bg-black lg:bg-white`}
                />
                <p className="font-display text-[56px] font-black leading-none tracking-[-0.04em] text-transparent" style={{ WebkitTextStroke: "2px #0B0B0B" }}>
                  {String(i + 1).padStart(2, "0")}
                </p>
                <Icon className="mt-6 h-8 w-8" strokeWidth={1.6} />
                <h3 className="mt-4 text-2xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-3 max-w-[300px] text-base leading-relaxed text-neutral-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
