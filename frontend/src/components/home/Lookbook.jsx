// Lookbook: a horizontal gallery that scrolls sideways while the page scrolls down (desktop).
//   GSAP + ScrollTrigger: pin + scrub the track. Below 1024px it's a normal swipeable row.
// Frames are the products' second photos (worn shots) so no extra assets are needed.

import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { gsap, prefersReducedMotion } from "./gsap";

export default function Lookbook({ products }) {
  const root = useRef(null);
  const track = useRef(null);

  const frames = useMemo(
    () =>
      products
        .filter((p) => p.images?.[1] || p.images?.[0])
        .slice(0, 6)
        .map((p) => ({ p, src: p.images[1] || p.images[0] })),
    [products]
  );

  useEffect(() => {
    if (prefersReducedMotion() || !root.current || !track.current || frames.length < 3) {
      return undefined;
    }

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px)", () => {
      const distance = () => Math.max(0, track.current.scrollWidth - window.innerWidth + 96);

      const tween = gsap.to(track.current, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: root.current,
          start: "top top+=96",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          anticipatePin: 1,
        },
      });

      // frames lift slightly as they pass the centre
      gsap.utils.toArray(".lb-frame").forEach((el, i) => {
        gsap.fromTo(
          el,
          { yPercent: i % 2 ? 6 : -2 },
          {
            yPercent: i % 2 ? -4 : 4,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top top+=96",
              end: () => `+=${distance()}`,
              scrub: true,
              invalidateOnRefresh: true,
            },
          }
        );
      });

      return () => tween.kill();
    });

    return () => mm.revert();
  }, [frames.length]);

  if (frames.length < 3) return null;

  return (
    <section ref={root} className="overflow-hidden bg-[#0B0B0B] text-white">
      <div className="flex flex-col justify-center py-20 lg:h-[calc(100svh-96px)] lg:py-0">
        <div className="mx-auto mb-10 flex w-full max-w-[1440px] items-end justify-between px-5 md:px-12 lg:mb-5">
          <div>
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A8A8A8] lg:mb-2">
              Lookbook
            </p>
            {/* On desktop the section is pinned, so it has to fit the window height: one line, sized by height. */}
            <h2 className="font-display text-[clamp(38px,10vw,150px)] font-black uppercase leading-[0.9] tracking-[-0.04em] lg:text-[min(7vw,11vh,120px)]">
              Worn,
              <br className="lg:hidden" /> not posed
            </h2>
          </div>
          <p className="hidden items-center gap-3.5 text-xs uppercase tracking-[0.2em] text-[#A8A8A8] lg:flex">
            Keep scrolling
            <ArrowRight className="h-4 w-8 text-white" />
          </p>
        </div>

        <div className="overflow-x-auto px-5 pb-4 [scrollbar-width:none] md:px-12 lg:overflow-visible lg:pb-0 [&::-webkit-scrollbar]:hidden">
          <div ref={track} className="flex w-max gap-5 lg:gap-6">
            {frames.map(({ p, src }, i) => (
              <Link
                key={p.publicId || p._id}
                to={`/product/${p.publicId}`}
                className={`lb-frame group block w-[72vw] shrink-0 sm:w-[44vw] lg:w-auto ${
                  i % 2 ? "lg:mt-6" : ""
                }`}
              >
                <div className="aspect-[3/4] overflow-hidden rounded-[20px] bg-[#1A1A1A] lg:h-[max(280px,calc(100svh-96px-270px))]">
                  <img
                    src={src}
                    alt={p.title || "Look"}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-4 text-[13px]">
                  <span className="font-semibold">Look {String(i + 1).padStart(2, "0")}</span>
                  <span className="truncate text-[#A8A8A8]">{p.title}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
