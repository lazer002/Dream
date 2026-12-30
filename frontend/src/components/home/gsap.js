// One place that registers GSAP + ScrollTrigger for the home page sections.
//
// Smooth scrolling is done by Lenis (see components/SmoothScroll.jsx). ScrollTrigger has to be told
// when Lenis scrolls, otherwise pinned / scrubbed sections lag behind the page.

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const money = (value) => `₹ ${Number(value || 0).toLocaleString("en-IN")}`;

/** Keeps ScrollTrigger in step with Lenis for as long as the component using it is mounted. */
export function useLenisSync() {
  useEffect(() => {
    let off;
    let raf;
    let tries = 0;

    const attach = () => {
      const lenis = window.lenis;

      if (lenis) {
        const unsubscribe = lenis.on("scroll", ScrollTrigger.update);
        off =
          typeof unsubscribe === "function"
            ? unsubscribe
            : () => lenis.off("scroll", ScrollTrigger.update);
        ScrollTrigger.refresh();
        return;
      }

      // Lenis is created by a parent effect, which runs after this one.
      if (tries++ < 60) raf = requestAnimationFrame(attach);
    };

    attach();

    return () => {
      cancelAnimationFrame(raf);
      if (off) off();
    };
  }, []);
}
