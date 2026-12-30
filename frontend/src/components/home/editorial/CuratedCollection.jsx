// "Curated collection": four real products in a staggered row. Tap / hover for quick add.

import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";

import { SplitHeading } from "../Reveal";
import { money } from "../gsap";
import { CutImage, imgOf, Rise } from "./shared";

const SLOTS = [
  { cut: "br", ratio: "aspect-[3/4]", offset: "md:mt-0" },
  { cut: "tr", ratio: "aspect-[3/5]", offset: "md:mt-20" },
  { cut: "tl", ratio: "aspect-[3/4]", offset: "md:mt-0" },
  { cut: "bl", ratio: "aspect-[4/5]", offset: "md:mt-14" },
];

export default function CuratedCollection({ products, onQuickAdd }) {
  const list = products.slice(5, 9).length === 4 ? products.slice(5, 9) : products.slice(0, 4);

  if (!list.length) return null;

  return (
    <section className="px-5 py-20 md:px-12 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SplitHeading
            lines={["Curated collection"]}
            className="ed-display text-[clamp(30px,4.2vw,60px)]"
          />
          <Rise className="max-w-[320px]">
            <p className="ed-mono text-[11px] leading-[1.7]">
              A refined selection of elevated pieces crafted to bring confidence, comfort, and timeless style.
            </p>
          </Rise>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:mt-16 md:grid-cols-4 md:gap-x-6">
          {list.map((p, i) => {
            const slot = SLOTS[i];

            return (
              <Rise key={p._id || p.publicId} delay={i * 0.1} className={slot.offset}>
                <div className="group">
                  <Link to={`/product/${p.publicId}`} className="block">
                    <CutImage src={imgOf(p)} alt={p.title} cut={slot.cut} className={`w-full ${slot.ratio}`} />
                  </Link>

                  <div className="mt-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link to={`/product/${p.publicId}`}>
                        <p className="ed-display truncate text-[clamp(14px,1.3vw,20px)]">{p.title}</p>
                      </Link>
                      <p className="ed-mono mt-1 text-[11px]">{money(p.displayPrice ?? p.price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickAdd(p)}
                      aria-label={`Quick add ${p.title}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--ed-brown)] text-white transition-colors duration-300 hover:bg-[var(--ed-orange)]"
                    >
                      <ShoppingBag size={15} />
                    </button>
                  </div>
                </div>
              </Rise>
            );
          })}
        </div>
      </div>
    </section>
  );
}
