// Bundles ("Complete the set") + the Build-your-look card.
//   Framer Motion: scroll-in, hover lift, thumbnails fan out on hover.
// "Add bundle" opens the bundle size modal owned by Home.jsx; clicking the card opens the bundle page.

import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import { money } from "./gsap";

const EASE = [0.16, 1, 0.3, 1];

function BundleCard({ bundle, index, onAdd }) {
  const navigate = useNavigate();

  const price = Number(bundle.price) || 0;
  const was = Number(bundle.oldPrice) > price ? Number(bundle.oldPrice) : null;
  const image =
    bundle.heroImage ||
    bundle.mainImages?.[0] ||
    bundle.products?.[0]?.images?.[0] ||
    "/images/placeholder.png";

  return (
    <motion.article
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay: index * 0.1 }}
      whileHover={{ y: -8 }}
      onClick={() => navigate(`/collections/${bundle.publicId}`)}
      className="group relative flex min-h-[520px] cursor-pointer flex-col justify-between overflow-hidden rounded-[28px] bg-[#0B0B0B] p-7 text-white md:min-h-[680px] md:p-10"
    >
      <img
        src={image}
        alt=""
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover opacity-70 transition-transform duration-[1200ms] ease-out group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />

      <div className="relative">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A8A8A8]">
          Bundle
        </p>
        <h3 className="font-display mt-4 text-[clamp(30px,3.6vw,56px)] font-black uppercase leading-[0.95] tracking-[-0.03em]">
          {bundle.title}
        </h3>
      </div>

      <div className="relative">
        <div className="mb-6 flex -space-x-3">
          {(bundle.products || []).slice(0, 4).map((p, i) => (
            <img
              key={p._id || i}
              src={p.images?.[0]}
              alt={p.title || "Product"}
              loading="lazy"
              className="h-14 w-14 rounded-full border-2 border-[#0B0B0B] object-cover transition-transform duration-500 group-hover:translate-x-2"
              style={{ transitionDelay: `${i * 60}ms` }}
            />
          ))}
        </div>

        <div className="flex items-end justify-between gap-4">
          <div>
            {bundle.discount > 0 && (
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#A8A8A8]">
                Save {Math.round(bundle.discount)}%
              </p>
            )}
            <p className="text-[28px] font-bold tracking-tight">
              {money(Math.round(price))}
              {was && (
                <span className="ml-2 text-[15px] font-medium text-[#A8A8A8] line-through">
                  {money(Math.round(was))}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAdd(bundle);
            }}
            className="flex h-[52px] shrink-0 items-center rounded-full bg-white px-7 text-[13px] font-bold uppercase tracking-[0.12em] text-black transition hover:bg-neutral-200"
          >
            Add bundle
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export default function BundlesShowcase({ bundles, onAdd }) {
  // Skip test bundles that may exist in the database.
  const list = (bundles || []).filter((b) => !/^test\b/i.test(b.title || "")).slice(0, 2);

  return (
    <section className="bg-white pb-24 md:pb-40">
      <div className="mx-auto max-w-[1440px] px-5 md:px-12">
        <div className="grid grid-cols-1 gap-5 md:gap-6 lg:grid-cols-3">
          {list.map((b, i) => (
            <BundleCard key={b._id || b.publicId} bundle={b} index={i} onAdd={onAdd} />
          ))}

          {/* Build your look */}
          <motion.div
            initial={{ opacity: 0, y: 60 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "0px 0px -10% 0px" }}
            transition={{ duration: 0.9, ease: EASE, delay: list.length * 0.1 }}
            whileHover={{ y: -8 }}
            className={list.length ? "" : "lg:col-span-3"}
          >
            <Link
              to="/build-your-look"
              className="flex h-full min-h-[520px] flex-col justify-between rounded-[28px] bg-[#F4F2EE] p-7 md:min-h-[680px] md:p-10"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
                  Your own
                </p>
                <h3 className="font-display mt-4 text-[clamp(30px,3.6vw,56px)] font-black uppercase leading-[0.95] tracking-[-0.03em]">
                  Build
                  <br />
                  your look
                </h3>
                <p className="mt-5 max-w-[320px] text-base leading-relaxed text-neutral-600">
                  Pick any top and any bottom. We take 10% off the pair.
                </p>
              </div>
              <span className="flex h-[52px] w-fit items-center rounded-full bg-black px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-neutral-700">
                Start building
              </span>
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
