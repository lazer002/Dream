// "Crafted for modern living": real counts around a centre photo. Numbers count up when scrolled into view.

import { Link } from "react-router-dom";

import { CountUp, SplitHeading } from "../Reveal";
import { Arrow, CutImage, imgOf, Rise } from "./shared";

function Stat({ value, label, className = "" }) {
  return (
    <Rise className={className}>
      <p className="ed-display text-[clamp(34px,3.6vw,52px)]">
        <CountUp to={value} />+
      </p>
      <p className="ed-mono mt-1 text-[11px]">{label}</p>
    </Rise>
  );
}

export default function LivingStats({ products, styles, categories, bundles }) {
  const hero = products[5] || products[0];

  return (
    <section className="px-5 py-16 md:px-12 md:py-28">
      <div className="mx-auto max-w-[1440px]">
        <SplitHeading
          lines={["Crafted for modern living"]}
          className="ed-display text-center text-[clamp(28px,4.2vw,60px)]"
        />

        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:mt-16 md:grid-cols-12 md:items-center md:gap-y-0">
          <Stat value={styles} label="Styles to choose from" className="md:col-span-2 md:self-start" />

          <div className="relative order-first col-span-2 md:order-none md:col-span-6 md:col-start-4">
            <CutImage
              src={imgOf(hero, 1)}
              alt={hero?.title || ""}
              cut="tr"
              className="aspect-[5/4] w-full"
              position="object-center"
            />
            <Link to="/products" aria-label="Shop all" className="group absolute right-[3%] top-[3%]">
              <Arrow className="h-10 w-10" />
            </Link>
          </div>

          <Stat value={categories} label="Categories" className="md:col-span-2 md:col-start-11 md:self-start md:mt-6" />

          <Rise className="col-span-2 md:col-span-3 md:col-start-1 md:row-start-2 md:mt-16">
            <p className="ed-mono max-w-[240px] text-[11px] leading-[1.7]">
              Designed for how you actually live. Every piece is made to be worn on repeat, in comfort, with
              confidence.
            </p>
          </Rise>

          <Stat value={bundles} label="Bundles" className="md:col-span-2 md:col-start-11 md:row-start-2 md:mt-16" />
        </div>
      </div>
    </section>
  );
}
