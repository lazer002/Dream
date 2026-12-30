// Small pieces shared by the editorial home sections.
//   CutImage   photo with one angled corner; reveals with a wipe and drifts (parallax) while you scroll (GSAP)
//   Rise       block that fades / rises in when scrolled into view (Framer Motion)
//   Arrow      the orange square arrow button used on photos and CTAs

import { useLayoutEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import { gsap, prefersReducedMotion } from "../gsap";

export const EASE = [0.16, 1, 0.3, 1];
export const FALLBACK_IMAGE = "/images/placeholder.png";

export const imgOf = (product, index = 0) =>
  product?.images?.[index] || product?.images?.[0] || FALLBACK_IMAGE;

/** The first page load plays the site splash; start the intro a little later then. */
export const introDelay = () => (typeof performance !== "undefined" && performance.now() < 3500 ? 1.3 : 0.1);

export function CutImage({
  src,
  alt = "",
  cut = "tr",
  className = "",
  speed = 7, // parallax drift in % of the frame; negative = drifts the other way
  delay = 0,
  position = "object-top",
  tint = false, // warm multiply tint: white photo backgrounds turn into the sand colour
}) {
  const root = useRef(null);

  useLayoutEffect(() => {
    const el = root.current;

    if (!el || prefersReducedMotion()) return undefined;

    const ctx = gsap.context(() => {
      const wipe = el.querySelector("[data-wipe]");
      const img = el.querySelector("img");
      const once = { trigger: el, start: "top 90%", once: true };

      gsap.fromTo(
        wipe,
        { clipPath: "inset(100% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "expo.out", delay, scrollTrigger: once }
      );
      gsap.fromTo(img, { scale: 1.3 }, { scale: 1.02, duration: 1.9, ease: "expo.out", delay, scrollTrigger: once });
      gsap.fromTo(
        img,
        { yPercent: -speed },
        {
          yPercent: speed,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [src, speed, delay]);

  return (
    <div ref={root} className={`ed-cut-${cut} relative overflow-hidden bg-[var(--ed-tan)] ${className}`}>
      <div data-wipe className={`absolute inset-0 ${tint ? "bg-[var(--ed-tan)]" : ""}`}>
        {/* taller than the frame so the drift never shows an edge */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={`absolute inset-x-0 -top-[10%] h-[120%] w-full object-cover ${position} ${
            tint ? "mix-blend-multiply [filter:sepia(0.14)_contrast(1.04)]" : ""
          }`}
        />
      </div>
    </div>
  );
}

export function Rise({ children, className = "", delay = 0, y = 40 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

export function Arrow({ className = "h-10 w-10" }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white transition-transform duration-500 group-hover:rotate-45 ${className}`}
    >
      <ArrowUpRight size={18} />
    </span>
  );
}

/** Orange "Shop now" style button text, used as <Link className={ctaClass}>. */
export const ctaClass =
  "group inline-flex items-center gap-3 ed-mono text-[13px] font-bold text-[var(--ed-brown)]";
