// Desktop "MEN" mega menu.
//   A wide row of tall category photo tiles. Hover one and it widens (the others become slim strips) and shows
//   its name, a Shop button and three real products from that category.
//   Right: big links (new arrivals, collections, create bundle, sale), the first-order offer and help links.
// Open / close, the page blur and Escape are handled by Header.jsx (this only draws the panel).

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import { useGetProductsQuery } from "@/store/api";

const EASE = [0.16, 1, 0.3, 1];

const BIG_LINKS = [
  ["New arrivals", "/newarrivals"],
  ["Collections", "/collections"],
  ["Create bundle", "/build-your-look"],
  ["Sale", "/products?onSale=true"],
];

const HELP_LINKS = [
  ["Track order", "/trackorder"],
  ["Returns & exchange", "/return"],
  ["Contact us", "/contact"],
];

// Photo tiles have one angled corner (a fixed 28px cut, so it looks the same on wide and slim tiles).
const CUT_TR = "polygon(0 0, calc(100% - 28px) 0, 100% 28px, 100% 100%, 0 100%)";
const CUT_BL = "polygon(0 0, 100% 0, 100% 100%, 28px 100%, 0 calc(100% - 28px))";
const CUT_TR_SM = "polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%)";

const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

const container = {
  hide: { transition: { staggerChildren: 0.02, staggerDirection: -1 } },
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
};

const item = {
  hide: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: EASE } },
};

export default function MegaMenu({ open, categories, hoverCat, setHoverCat, onEnter, onLeave }) {
  const active = categories.find((c) => c._id === hoverCat) || null;

  // The hovered category's own products (asked for only when hovered, then cached).
  const { data: catData } = useGetProductsQuery({ category: active?.slug, limit: 3 }, { skip: !active });
  const preview = (catData?.items || catData?.products || []).filter((p) => p.images?.[0]).slice(0, 3);

  return (
    <div
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className={`
        hidden xl:block
        fixed left-0 top-[96px]
        w-screen
        transition-all duration-300 ease-out
        z-[90]
        h-fit
        ${open ? "visible translate-y-0 opacity-100" : "invisible pointer-events-none -translate-y-2 opacity-0"}
      `}
    >
      <div className="border-t border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] bg-[var(--ed-cream)] text-[var(--ed-brown)] shadow-2xl">
        <motion.div
          variants={container}
          initial="hide"
          animate={open ? "show" : "hide"}
          className="mx-auto max-w-[1600px] px-10 pb-9 pt-8"
        >
          <div className="grid grid-cols-[minmax(0,1fr)_280px] gap-10">
            {/* CATEGORY TILES */}
            <motion.div variants={item} className="min-w-0">
              <div className="mb-4 flex items-end justify-between">
                <p className="ed-mono text-[11px] font-bold uppercase">[ Shop by category ]</p>
                <Link to="/products" className="group ed-mono flex items-center gap-3 text-[12px] font-bold uppercase">
                  View all
                  <span className="flex h-7 w-7 items-center justify-center bg-[var(--ed-orange)] text-white transition-transform duration-500 group-hover:rotate-45">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </div>

              <div className="flex h-[360px] gap-3" onMouseLeave={() => setHoverCat(null)}>
                {categories.map((category, i) => {
                  const isActive = hoverCat === category._id;

                  return (
                    <Link
                      key={category._id}
                      to={`/products?category=${category.slug}`}
                      onMouseEnter={() => setHoverCat(category._id)}
                      onFocus={() => setHoverCat(category._id)}
                      onBlur={() => setHoverCat(null)}
                      className="group relative min-w-0 overflow-hidden bg-[var(--ed-tan)]"
                      style={{
                        flexGrow: isActive ? 3.2 : 1,
                        flexBasis: 0,
                        transition: "flex-grow 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
                        clipPath: i % 2 === 0 ? CUT_TR : CUT_BL,
                      }}
                    >
                      {category.photo && (
                        <img
                          src={category.photo}
                          alt=""
                          loading="lazy"
                          className={`absolute inset-0 h-full w-full object-cover mix-blend-multiply [filter:sepia(0.14)_contrast(1.04)] transition-transform duration-[900ms] ease-out ${
                            isActive ? "scale-105" : "scale-100"
                          }`}
                        />
                      )}
                      <span
                        className="absolute inset-0 transition-opacity duration-500"
                        style={{
                          background:
                            "linear-gradient(to top, color-mix(in srgb, var(--ed-brown) 88%, transparent), color-mix(in srgb, var(--ed-brown) 8%, transparent) 55%, transparent)",
                          opacity: isActive ? 1 : 0.8,
                        }}
                      />

                      <span className="ed-mono absolute left-4 top-4 text-[11px] font-bold tabular-nums text-[var(--ed-cream)]">
                        {String(i + 1).padStart(2, "0")}
                      </span>

                      {/* slim strip: the name runs up the side */}
                      <span
                        className={`ed-display absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[22px] leading-none text-[var(--ed-cream)] transition-opacity duration-300 [writing-mode:vertical-rl] [transform:translateX(-50%)_rotate(180deg)] ${
                          isActive ? "opacity-0" : "opacity-100"
                        }`}
                      >
                        {category.name}
                      </span>

                      {/* widened tile: name, Shop button, three products */}
                      <span
                        className={`absolute inset-x-0 bottom-0 flex flex-col p-5 text-[var(--ed-cream)] transition-all duration-500 ${
                          isActive ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
                        }`}
                      >
                        <span className="ed-display text-[44px] leading-none">{category.name}</span>

                        {isActive && preview.length > 0 && (
                          <span className="mt-4 flex gap-2">
                            {preview.map((p) => (
                              <span key={p.publicId || p._id} className="block w-[72px]">
                                <span
                                  className="block aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]"
                                  style={{ clipPath: CUT_TR_SM }}
                                >
                                  <img
                                    src={p.images[0]}
                                    alt=""
                                    className="h-full w-full object-cover mix-blend-multiply"
                                  />
                                </span>
                                <span className="ed-mono mt-1 block text-[10px] font-bold">{inr(p.price)}</span>
                              </span>
                            ))}
                          </span>
                        )}

                        <span className="ed-mono mt-4 inline-flex w-fit items-center gap-2 bg-[var(--ed-orange)] px-5 py-2.5 text-[11px] font-bold uppercase text-white">
                          Shop {category.name}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </motion.div>

            {/* LINKS */}
            <motion.div variants={item} className="flex min-w-0 flex-col">
              <p className="ed-mono mb-2 border-b border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] pb-3 text-[11px] font-bold uppercase">
                [ Explore ]
              </p>

              <ul>
                {BIG_LINKS.map(([label, to], i) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="group flex items-center justify-between border-b border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] py-3.5"
                    >
                      <span className="flex items-baseline gap-3 transition-transform duration-300 group-hover:translate-x-1.5">
                        <span className="ed-mono text-[10px] font-bold text-[var(--ed-orange)]">0{i + 1}</span>
                        <span className="ed-display text-[26px] leading-none transition-colors duration-300 group-hover:text-[var(--ed-orange)]">
                          {label}
                        </span>
                      </span>
                      <ArrowUpRight className="h-5 w-5 -translate-x-2 text-[var(--ed-orange)] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                    </Link>
                  </li>
                ))}
              </ul>

              <Link
                to="/products"
                className="ed-cut-tr mt-5 block bg-[var(--ed-brown)] p-4 text-[var(--ed-cream)] transition-colors hover:bg-[var(--ed-orange)]"
              >
                <span className="ed-mono block text-[10px] font-bold uppercase opacity-70">[ Limited offer ]</span>
                <span className="ed-display mt-1 block text-[34px] leading-none">20% off</span>
                <span className="ed-mono mt-1.5 block text-[11px] leading-[1.6] opacity-80">
                  Your first order deserves something special.
                </span>
              </Link>

              <ul className="ed-mono mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-5 text-[11px]">
                {HELP_LINKS.map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="transition hover:text-[var(--ed-orange)] hover:underline hover:underline-offset-4">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
