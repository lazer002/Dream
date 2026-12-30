// Brown closing band before the footer: statement, photo, script word and a giant wordmark that rises in.

import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import { Magnetic } from "../Reveal";
import { CutImage, EASE, imgOf, Rise } from "./shared";

export default function ClosingBand({ products }) {
  const photo = products[9] || products[3] || products[0];

  return (
    <section className="relative overflow-hidden bg-[var(--ed-brown)] px-5 pt-16 text-[var(--ed-cream)] md:px-12 md:pt-24">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 md:grid-cols-12">
        <div className="md:col-span-3">
          <CutImage src={imgOf(photo, 1)} cut="br" speed={5} className="aspect-[3/4] w-full max-w-[300px]" />
        </div>

        <Rise className="md:col-span-5 md:col-start-5">
          <h2 className="ed-display text-[clamp(34px,4.6vw,68px)]">
            Wear
            <br />
            without limits
          </h2>
          <p className="ed-mono mt-5 max-w-[320px] text-[12px] leading-[1.8] opacity-80">
            Crafting timeless essentials for modern wardrobes.
          </p>
          <Magnetic className="mt-8">
            <Link
              to="/products"
              className="ed-mono inline-flex h-12 items-center bg-[var(--ed-orange)] px-8 text-[12px] font-bold uppercase text-white transition-colors duration-300 hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)]"
            >
              Shop all
            </Link>
          </Magnetic>
        </Rise>

        <motion.span
          initial={{ opacity: 0, rotate: -14, x: -40 }}
          whileInView={{ opacity: 1, rotate: -8, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.3 }}
          className="ed-script text-[clamp(56px,8vw,120px)] text-[var(--ed-orange)] md:col-span-3 md:col-start-10"
        >
          Signature
        </motion.span>
      </div>

      {/* wordmark, cropped by the bottom edge */}
      <div className="mx-auto mt-12 max-w-[1440px] overflow-hidden md:mt-16" aria-hidden="true">
        <motion.p
          initial={{ y: "70%" }}
          whileInView={{ y: "14%" }}
          viewport={{ once: true, margin: "0px 0px -5% 0px" }}
          transition={{ duration: 1.4, ease: EASE }}
          className="ed-display text-center text-[clamp(70px,21vw,340px)] leading-[0.82] text-[var(--ed-cream)]"
        >
          ENDPOINT
        </motion.p>
      </div>
    </section>
  );
}
