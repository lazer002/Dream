// "Crafted to endure": sand band, two photos drifting in opposite directions around a short statement.

import { Link } from "react-router-dom";

import { Magnetic, SplitHeading } from "../Reveal";
import { Arrow, CutImage, ctaClass, imgOf, Rise } from "./shared";

export default function CraftedBand({ products }) {
  const left = products[3] || products[0];
  const right = products[4] || products[1] || products[0];

  return (
    <section className="bg-[var(--ed-sand)] px-5 py-20 md:px-12 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <SplitHeading
          lines={["Crafted to endure"]}
          className="ed-display text-center text-[clamp(30px,4.6vw,66px)]"
        />

        <div className="mt-12 grid grid-cols-12 items-center gap-y-10 md:mt-6">
          <div className="col-span-8 md:col-span-3 md:mt-40">
            <CutImage src={imgOf(left, 1)} cut="bl" speed={9} className="aspect-[4/5] w-full" />
          </div>

          <Rise className="col-span-12 row-start-1 px-2 text-center md:col-span-4 md:col-start-5 md:row-start-auto md:px-0">
            <p className="ed-mono mx-auto max-w-[340px] text-[14px] leading-[1.8]">
              Our collections are built on quality, purpose, and timeless design. Created to remain relevant long
              after trends fade.
            </p>
            <Magnetic className="mt-8">
              <Link to="/products" className={ctaClass}>
                <Arrow className="h-8 w-8" />
                Shop now
              </Link>
            </Magnetic>
          </Rise>

          <div className="col-span-8 col-start-5 md:col-span-3 md:col-start-10 md:-mt-10">
            <CutImage src={imgOf(right)} cut="tr" speed={-9} className="aspect-[4/5] w-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
