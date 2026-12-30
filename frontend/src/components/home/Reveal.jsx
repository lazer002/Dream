// Small shared animation pieces for the home page.
//   SplitHeading  headline whose lines / words rise out of a mask when scrolled into view
//   Magnetic      wrapper that gently pulls its child towards the cursor
//   CountUp       number that counts up when scrolled into view
//   ScrollProgress thin lime bar at the very top that fills as the page scrolls

import { useEffect, useRef } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
} from "framer-motion";

import { prefersReducedMotion } from "./gsap";

const EASE = [0.16, 1, 0.3, 1];

/** lines: array of strings (one block per line). Each word rises out of its own mask. */
export function SplitHeading({
  lines,
  className = "",
  outlineLast = false,
  strokeColor = "#0B0B0B", // outline colour: text-transparent also makes "currentColor" transparent
  delay = 0,
  as: Tag = "h2",
}) {
  let word = 0;

  // Watch the heading itself, not the words: a word that is translated out of its mask is clipped,
  // so it never counts as "in view" and would stay hidden.
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });

  return (
    <Tag ref={ref} className={className}>
      {lines.map((line, li) => (
        <span key={line} className="block">
          {line.split(" ").map((w) => {
            const i = word++;
            const outlined = outlineLast && li === lines.length - 1;
            return (
              <span key={`${w}-${i}`} className="mr-[0.22em] inline-block overflow-hidden pb-[0.06em] align-bottom">
                <motion.span
                  className={`inline-block ${outlined ? "text-transparent" : ""}`}
                  style={outlined ? { WebkitTextStroke: `2px ${strokeColor}` } : undefined}
                  initial={{ y: "110%" }}
                  animate={{ y: inView ? 0 : "110%" }}
                  transition={{ duration: 1, ease: EASE, delay: delay + i * 0.07 }}
                >
                  {w}
                </motion.span>
              </span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}

export function Magnetic({ children, strength = 0.35, className = "" }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 16, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 16, mass: 0.4 });

  const move = (e) => {
    if (prefersReducedMotion()) return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };

  const leave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      onMouseMove={move}
      onMouseLeave={leave}
      style={{ x: sx, y: sy }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function CountUp({ to, duration = 1.8, className = "" }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const target = Number(to) || 0;

    if (!inView || prefersReducedMotion()) {
      el.textContent = inView ? String(target) : "0";
      return undefined;
    }

    const controls = animate(0, target, {
      duration,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = String(Math.round(v));
      },
    });

    return () => controls.stop();
  }, [inView, to, duration]);

  return (
    <span ref={ref} className={className}>
      0
    </span>
  );
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.3 });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[10001] h-[3px] origin-left bg-[#F0532D]"
    />
  );
}
