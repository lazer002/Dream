// "Essentials for every expression": the first three real categories in a staggered row.
//   Framer Motion: headline mask + staggered rise. GSAP (CutImage): wipe reveal + parallax photos.

import { Link } from "react-router-dom";

import { SplitHeading } from "../Reveal";
import { Arrow, CutImage, FALLBACK_IMAGE, Rise } from "./shared";

const LINES = {
  men: "Elevated pieces for everyday wear.",
  women: "Effortless style. Endless versatility.",
  accessories: "Small details. Lasting impact.",
};

export const categoryPhoto = (category, products) =>
  category.photo ||
  products.find((p) => p.category?.name === category.name && p.images?.length)?.images?.[0] ||
  FALLBACK_IMAGE;

// layout of the three columns: offset from the top, photo shape
const SLOTS = [
  { offset: "md:mt-28", ratio: "aspect-[4/5]", cut: "br", col: "md:col-span-3" },
  { offset: "md:mt-0", ratio: "aspect-[4/5]", cut: "tr", col: "md:col-span-5" },
  { offset: "md:mt-8", ratio: "aspect-square", cut: "bl", col: "md:col-span-3 md:col-start-10" },
];

export default function Essentials({ categories, products }) {
  const list = (categories || []).filter((c) => c?.name).slice(0, 3);

  if (!list.length) return null;

  return (
    <section className="px-5 py-20 md:px-12 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <SplitHeading
          lines={["Essentials for every expression"]}
          className="ed-display text-center text-[clamp(28px,4.2vw,60px)]"
        />

        <div className="mt-12 grid grid-cols-1 gap-12 md:mt-16 md:grid-cols-12 md:gap-x-6 md:gap-y-0">
          {list.map((c, i) => {
            const slot = SLOTS[i];
            const line = LINES[String(c.slug || c.name).toLowerCase()] || `Explore ${c.name}.`;

            return (
              <Rise key={c._id || c.name} delay={i * 0.12} className={`${slot.col} ${slot.offset}`}>
                <Link
                  to={`/products?category=${encodeURIComponent(c.slug || c.name)}`}
                  className="group block"
                >
                  <p className="ed-display mb-2 text-[clamp(16px,1.5vw,22px)]">{c.name}</p>
                  <div className="relative">
                    <CutImage
                      src={categoryPhoto(c, products)}
                      alt={c.name}
                      cut={slot.cut}
                      className={`w-full ${slot.ratio}`}
                    />
                    <span className="absolute bottom-3 right-3 opacity-100 transition-opacity duration-500 md:opacity-0 md:group-hover:opacity-100">
                      <Arrow className="h-10 w-10" />
                    </span>
                  </div>
                  <p className="ed-mono mt-3 max-w-[260px] text-[11px] leading-[1.7]">{line}</p>
                </Link>
              </Rise>
            );
          })}
        </div>
      </div>
    </section>
  );
}
