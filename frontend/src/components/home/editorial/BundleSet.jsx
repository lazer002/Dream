// Bundles in the editorial style ("Made to be worn together") + the Build-your-look card.
//   Framer Motion: panel rise, photos fan out of a stack, price / buttons stagger in
//   GSAP (CutImage): photo wipe + parallax
// "Add bundle" opens the bundle size modal owned by Home.jsx; "View set" opens the bundle page.

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";

import { SplitHeading, Magnetic } from "../Reveal";
import { money } from "../gsap";
import { Arrow, CutImage, EASE, imgOf, Rise } from "./shared";

const TILT = [-5, 0, 5];
const SLOT = ["left-0 top-[10%]", "left-[27%] top-0", "left-[54%] top-[14%]"];
const CUTS = ["br", "tr", "bl"];

function BundlePanel({ bundle, index, onAdd }) {
  const flip = index % 2 === 1;
  const price = Math.round(Number(bundle.price) || 0);
  const was = Number(bundle.oldPrice) > price ? Math.round(Number(bundle.oldPrice)) : null;
  const fallback = bundle.heroImage || bundle.mainImages?.[0];
  const pieces = (bundle.products || []).slice(0, 3);
  const shots = [0, 1, 2].map((i) => (pieces[i] ? imgOf(pieces[i]) : fallback || imgOf(pieces[0])));

  return (
    <motion.article
      initial={{ opacity: 0, y: 70 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 1, ease: EASE }}
      className="ed-cut-tr relative grid grid-cols-1 gap-10 bg-gradient-to-br from-[var(--ed-sand)] to-[var(--ed-tan)] p-6 pt-10 md:grid-cols-12 md:gap-6 md:p-14"
    >
      {/* fanned photos */}
      <div className={`relative md:col-span-7 ${flip ? "md:order-2" : ""}`}>
        <div className="relative mx-auto aspect-[6/5] w-full max-w-[640px]">
          {shots.map((src, i) => (
            <motion.div
              key={i}
              className={`absolute w-[44%] ${SLOT[i]} ${i === 1 ? "z-10" : "z-0"}`}
              initial={{ opacity: 0, x: (1 - i) * 90, rotate: 0 }}
              whileInView={{ opacity: 1, x: 0, rotate: TILT[i] }}
              whileHover={{ y: -12, rotate: 0, zIndex: 20 }}
              viewport={{ once: true, margin: "0px 0px -10% 0px" }}
              transition={{ duration: 1.1, ease: EASE, delay: 0.15 + i * 0.12 }}
            >
              <CutImage src={src} cut={CUTS[i]} speed={5} className="aspect-[3/4] w-full" />
            </motion.div>
          ))}
        </div>
      </div>

      {/* copy */}
      <div className="flex flex-col justify-center md:col-span-5">
        <p className="ed-mono text-[11px]">
          [ BUNDLE · {(bundle.products || []).length} PIECES ]
        </p>
        <h3 className="ed-display mt-3 text-[clamp(32px,4vw,60px)]">{bundle.title}</h3>

        <ul className="ed-mono mt-6 space-y-1.5 text-[12px]">
          {(bundle.products || []).slice(0, 4).map((p, i) => (
            <li key={p._id || i} className="flex gap-3">
              <span className="text-[var(--ed-orange)]">0{i + 1}</span>
              <span className="truncate">{p.title}</span>
            </li>
          ))}
        </ul>

        <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="ed-display text-[clamp(28px,2.6vw,38px)]">{money(price)}</p>
          {was && <p className="ed-mono text-[13px] line-through opacity-60">{money(was)}</p>}
          {bundle.discount > 0 && (
            <span className="ed-mono bg-[var(--ed-orange)] px-2 py-1 text-[11px] font-bold text-white">
              SAVE {Math.round(bundle.discount)}%
            </span>
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
          <Magnetic>
            <button
              type="button"
              onClick={() => onAdd(bundle)}
              className="ed-mono h-12 bg-[var(--ed-orange)] px-8 text-[12px] font-bold uppercase text-white transition-colors duration-300 hover:bg-[var(--ed-brown)]"
            >
              Add bundle
            </button>
          </Magnetic>
          <Link
            to={`/collections/${bundle.publicId}`}
            className="group ed-mono flex items-center gap-3 text-[12px] font-bold uppercase"
          >
            View set
            <Arrow className="h-8 w-8" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

function BuildYourLook({ products }) {
  const top = products[0];
  const bottom = products[1] || products[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 70 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 1, ease: EASE }}
    >
      <Link
        to="/build-your-look"
        className="ed-cut-bl group relative grid grid-cols-1 items-center gap-10 bg-[var(--ed-brown)] p-6 pb-10 text-[var(--ed-cream)] md:grid-cols-12 md:p-14"
      >
        <div className="md:col-span-6">
          <p className="ed-mono text-[11px] opacity-70">[ YOUR OWN SET ]</p>
          <h3 className="ed-display mt-3 text-[clamp(34px,4.4vw,68px)]">
            Build
            <br />
            your look
          </h3>
          <p className="ed-mono mt-5 max-w-[360px] text-[12px] leading-[1.8] opacity-80">
            Pick any top and any bottom. We take 10% off the pair.
          </p>
          <span className="ed-mono mt-8 inline-flex h-12 items-center bg-[var(--ed-orange)] px-8 text-[12px] font-bold uppercase text-white transition-transform duration-500 group-hover:translate-x-2">
            Start building
          </span>
        </div>

        <div className="relative flex items-center justify-center gap-3 md:col-span-6">
          <div className="w-[40%] max-w-[220px] transition-transform duration-700 group-hover:-translate-y-3 group-hover:-rotate-2">
            <CutImage src={imgOf(top)} cut="br" speed={5} className="aspect-[3/4] w-full" />
          </div>
          <span className="z-10 -mx-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white transition-transform duration-700 group-hover:rotate-90">
            <Plus size={20} />
          </span>
          <div className="mt-10 w-[40%] max-w-[220px] transition-transform duration-700 group-hover:translate-y-3 group-hover:rotate-2">
            <CutImage src={imgOf(bottom, 1)} cut="tl" speed={-5} className="aspect-[3/4] w-full" />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function BundleSet({ bundles, products, onAdd }) {
  // Skip test bundles that may exist in the database.
  const list = (bundles || []).filter((b) => !/^test\b/i.test(b.title || "")).slice(0, 2);

  return (
    <section className="px-5 py-20 md:px-12 md:py-32">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <Rise>
              <p className="ed-mono mb-4 text-[11px]">[ BUNDLES ]</p>
            </Rise>
            <SplitHeading
              lines={["Made to be", "worn together"]}
              className="ed-display text-[clamp(34px,5vw,76px)]"
            />
          </div>
          <Rise className="flex items-end gap-8">
            <p className="ed-mono max-w-[300px] text-[11px] leading-[1.7]">
              Complete sets, styled for you and priced below the pieces on their own.
            </p>
            <Link to="/collections" className="group ed-mono hidden items-center gap-3 text-[12px] font-bold uppercase md:flex">
              All sets
              <Arrow className="h-8 w-8" />
            </Link>
          </Rise>
        </div>

        <div className="mt-12 space-y-8 md:mt-16 md:space-y-10">
          {list.map((b, i) => (
            <BundlePanel key={b._id || b.publicId} bundle={b} index={i} onAdd={onAdd} />
          ))}
          <BuildYourLook products={products} />
        </div>
      </div>
    </section>
  );
}
