// Split-screen layout for sign in / create account.
//   Left (desktop): a slowly moving wall of real product photos with a big headline.
//   Right:          the form (children).
// The site header stays visible above it, so the height is the window minus the header.

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { useGetProductsQuery } from "@/store/api";
import { SplitHeading } from "@/components/home/Reveal";

const FALLBACK = ["/images/3.avif", "/images/4.avif", "/images/3.avif", "/images/4.avif"];

function PhotoColumn({ images, reverse, still }) {
  // The list is doubled so the loop can wrap seamlessly at -50%.
  const list = [...images, ...images];

  return (
    <motion.div
      className="flex flex-col gap-4"
      initial={{ y: reverse ? "-50%" : "0%" }}
      animate={still ? undefined : { y: reverse ? ["-50%", "0%"] : ["0%", "-50%"] }}
      transition={{ duration: 60, ease: "linear", repeat: Infinity }}
    >
      {list.map((src, i) => (
        <div key={`${src}-${i}`} className="aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
          <img src={src} alt="" loading="lazy" className="ed-tint h-full w-full object-cover" />
        </div>
      ))}
    </motion.div>
  );
}

export default function AuthShell({ eyebrow, headline, blurb, children }) {
  const reduced = useReducedMotion();

  // Same arguments as the home page, so the request is shared / cached.
  const { data } = useGetProductsQuery({ q: "", limit: 24 });

  const photos = useMemo(() => {
    const list = (data?.items || data?.products || [])
      .map((p) => p.images?.[1] || p.images?.[0])
      .filter(Boolean)
      .slice(0, 10);
    return list.length >= 4 ? list : FALLBACK;
  }, [data]);

  const half = Math.ceil(photos.length / 2);
  const colA = photos.slice(0, half);
  const colB = photos.slice(half).length ? photos.slice(half) : photos.slice(0, half).reverse();

  return (
    <div className="grid min-h-[calc(100svh-96px)] bg-[var(--ed-cream)] text-[var(--ed-brown)] lg:grid-cols-[1.05fr_1fr]">
      {/* EDITORIAL SIDE */}
      <aside className="relative hidden bg-[var(--ed-brown)] text-[var(--ed-cream)] lg:block" aria-hidden="true">
        {/* window-high panel that stays in view while the form column scrolls */}
        <div className="sticky top-[96px] h-[calc(100svh-96px)] overflow-hidden">
        {/* big angled photo wall, warm tinted */}
        <div className="ed-cut-tr absolute inset-x-8 bottom-8 top-8 overflow-hidden bg-[var(--ed-tan)]">
          <div className="absolute inset-x-6 -inset-y-40 grid -rotate-6 grid-cols-2 gap-4">
            <PhotoColumn images={colA} still={reduced} />
            <PhotoColumn images={colB} reverse still={reduced} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--ed-brown)] via-[color-mix(in_srgb,var(--ed-brown)_55%,transparent)] to-transparent" />
        </div>

        <div className="absolute inset-x-14 bottom-16">
          <p className="ed-script mb-2 text-[clamp(44px,4.6vw,76px)] text-[var(--ed-orange)]">{eyebrow}</p>
          <SplitHeading
            lines={headline}
            delay={0.2}
            className="ed-display text-[clamp(40px,4.6vw,84px)] text-[var(--ed-cream)]"
          />
          <p className="ed-mono mt-6 max-w-sm text-[12px] leading-[1.7] text-[color-mix(in_srgb,var(--ed-cream)_80%,transparent)]">{blurb}</p>
        </div>
        </div>
      </aside>

      {/* FORM SIDE */}
      <section className="flex items-center px-5 py-12 sm:px-10 lg:px-16 lg:py-16">
        <div className="mx-auto w-full max-w-[460px]">{children}</div>
      </section>
    </div>
  );
}
