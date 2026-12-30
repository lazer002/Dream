// "The new drop": wide gradient panel with a photo, links to New arrivals.

import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import { Magnetic } from "../Reveal";
import { Arrow, CutImage, ctaClass, EASE, imgOf } from "./shared";

export default function NewDrop({ products }) {
  const a = products[6] || products[0];
  const b = products[7] || products[1] || products[0];

  return (
    <section className="px-5 py-16 md:px-12 md:py-28">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-end gap-8 md:grid-cols-12">
        <div className="hidden md:col-span-3 md:block">
          <CutImage src={imgOf(a)} cut="br" className="aspect-[4/5] w-full" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 70 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px 0px -8% 0px" }}
          transition={{ duration: 1, ease: EASE }}
          className="ed-cut-tl relative grid grid-cols-1 items-center bg-gradient-to-br from-[var(--ed-tan)] to-[var(--ed-cream)] md:col-span-9 md:grid-cols-9"
        >
          <div className="md:col-span-4">
            <CutImage src={imgOf(b, 1)} cut="tl" speed={5} className="aspect-[4/5] w-full md:aspect-[4/5]" />
          </div>
          <div className="p-6 pb-10 md:col-span-5 md:p-12">
            <p className="ed-mono text-[11px]">[ JUST LANDED ]</p>
            <h2 className="ed-display mt-3 text-[clamp(34px,4.6vw,68px)]">The new drop</h2>
            <p className="ed-mono mt-5 max-w-[320px] text-[12px] leading-[1.8]">
              Fresh silhouettes and elevated essentials, designed to be worn right now.
            </p>
            <Magnetic className="mt-8">
              <Link to="/newarrivals" className={ctaClass}>
                <Arrow className="h-8 w-8" />
                Shop now
              </Link>
            </Magnetic>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
