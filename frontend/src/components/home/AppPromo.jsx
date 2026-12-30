// App promo panel. Copy and (placeholder) store links are the same as before.

import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, Heart, Home, Search, ShoppingBag, User } from "lucide-react";

import Logo from "@/components/Logo.jsx";

const EASE = [0.16, 1, 0.3, 1];

const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

export default function AppPromo({ products = [] }) {
  // Real products for the two phone screens.
  const { hero, tiles, product } = useMemo(() => {
    const withPhoto = products.filter((p) => p.images?.[0]);
    const pick = withPhoto[3] || withPhoto[0];
    const price = Number(pick?.price) || 0;
    const was = Number(pick?.oldPrice) > price ? Number(pick.oldPrice) : null;

    return {
      hero: withPhoto[0]?.images?.[1] || withPhoto[0]?.images?.[0],
      tiles: withPhoto.slice(1, 3).map((p) => ({ img: p.images[0], title: p.title, price: inr(p.price) })),
      product: pick && {
        img: pick.images[0],
        title: pick.title,
        price: inr(price),
        old: was ? inr(was) : null,
        off: was ? Math.round(((was - price) / was) * 100) : 0,
      },
    };
  }, [products]);

  return (
    <section id="app" className="bg-white py-16 md:py-24">
      <div className="mx-auto max-w-[1440px] px-5 md:px-12">
        <div className="relative grid grid-cols-1 items-center gap-10 overflow-hidden rounded-[32px] bg-[#0B0B0B] px-7 py-12 text-white md:px-16 lg:min-h-[480px] lg:grid-cols-[minmax(0,1fr)_380px] lg:py-0">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A8A8A8]">
              The app
            </p>
            <h2 className="font-display mt-4 text-[clamp(34px,5.2vw,72px)] font-black uppercase leading-[0.95] tracking-[-0.03em]">
              Get 10% extra
              <br />
              on our app
            </h2>
            <p className="mt-5 max-w-[460px] text-base leading-relaxed text-[#C9C9C9]">
              Download our app for exclusive offers, faster checkout, personalized recommendations,
              and early access to new drops.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="#"
                className="flex h-[52px] items-center justify-center rounded-full bg-white px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-black transition hover:bg-neutral-200"
              >
                Download on iOS
              </Link>
              <Link
                to="#"
                className="flex h-[52px] items-center justify-center rounded-full border border-white/45 px-8 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition hover:bg-white hover:text-black"
              >
                Download on Android
              </Link>
            </div>
          </div>

          {/* phones: app screens drawn in CSS with real product photos */}
          <div className="relative hidden h-[480px] lg:block" aria-hidden="true">
            {/* phone 1: home screen */}
            <motion.div
              initial={{ opacity: 0, y: 80, rotate: -12 }}
              whileInView={{ opacity: 1, y: 0, rotate: -6 }}
              viewport={{ once: true }}
              transition={{ duration: 1.1, ease: EASE }}
              className="absolute left-0 top-5 flex h-[440px] w-[220px] flex-col overflow-hidden rounded-[36px] border-[6px] border-[#2A2A2A] bg-[#0B0B0B]"
            >
              <div className="flex items-center justify-between px-4 pt-3 text-[8px] font-semibold text-white/70">
                <span>9:41</span>
                <span className="h-1.5 w-8 rounded-full bg-white/30" />
              </div>

              <div className="flex items-center justify-between px-3.5 pt-2.5">
                <Logo className="h-[11px] w-auto text-white" />
                <ShoppingBag className="h-3.5 w-3.5 text-white" />
              </div>

              <div className="relative mx-3 mt-3 h-[135px] overflow-hidden rounded-2xl bg-[#1E1E1E]">
                {hero && <img src={hero} alt="" className="h-full w-full object-cover" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                <p className="font-display absolute bottom-2.5 left-3 text-[17px] font-black uppercase leading-[0.9] tracking-[-0.03em] text-white">
                  Wear
                  <br />
                  your story
                </p>
                <span className="absolute right-2.5 top-2.5 rounded-full bg-white px-2 py-1 text-[7px] font-bold uppercase tracking-wider text-black">
                  New drop
                </span>
              </div>

              <div className="mt-3 flex gap-1.5 px-3">
                {["All", "Hoodie", "Jeans"].map((c, i) => (
                  <span
                    key={c}
                    className={`rounded-full px-2.5 py-1 text-[8px] font-semibold ${
                      i === 0 ? "bg-white text-black" : "border border-white/25 text-white/80"
                    }`}
                  >
                    {c}
                  </span>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 px-3">
                {[tiles[0], tiles[1]].map((t, i) => (
                  <div key={i}>
                    <div className="aspect-[3/4] overflow-hidden rounded-lg bg-[#1E1E1E]">
                      {t?.img && <img src={t.img} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <p className="mt-1.5 truncate text-[8px] font-medium text-white">{t?.title}</p>
                    <p className="text-[8px] font-bold text-white/70">{t?.price}</p>
                  </div>
                ))}
              </div>

              <div className="mt-auto flex items-center justify-around border-t border-white/10 py-2.5 text-white/60">
                <Home className="h-3.5 w-3.5 text-white" />
                <Search className="h-3.5 w-3.5" />
                <Heart className="h-3.5 w-3.5" />
                <User className="h-3.5 w-3.5" />
              </div>
            </motion.div>

            {/* phone 2: product screen */}
            <motion.div
              initial={{ opacity: 0, y: 100, rotate: 10 }}
              whileInView={{ opacity: 1, y: 0, rotate: 5 }}
              viewport={{ once: true }}
              transition={{ duration: 1.1, ease: EASE, delay: 0.15 }}
              className="absolute left-[165px] top-9 flex h-[440px] w-[220px] flex-col overflow-hidden rounded-[36px] border-[6px] border-[#2A2A2A] bg-white text-black"
            >
              <div className="flex items-center justify-between px-4 pt-3 text-[8px] font-semibold text-black/60">
                <span>9:41</span>
                <span className="h-1.5 w-8 rounded-full bg-black/15" />
              </div>

              <div className="relative mx-3 mt-2.5 h-[196px] overflow-hidden rounded-2xl bg-[#F1EFEA]">
                {product && <img src={product.img} alt="" className="h-full w-full object-cover" />}
                <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white">
                  <ChevronLeft className="h-3.5 w-3.5" />
                </span>
                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white">
                  <Heart className="h-3 w-3" />
                </span>
                {product?.off && (
                  <span className="absolute bottom-2 left-2 rounded-full bg-black px-2 py-1 text-[7px] font-bold uppercase tracking-wider text-white">
                    {product.off}% off
                  </span>
                )}
              </div>

              <div className="px-3.5 pt-3">
                <p className="truncate text-[10px] font-semibold">{product?.title}</p>
                <p className="mt-1 text-[11px] font-bold">
                  {product?.price}
                  {product?.old && (
                    <span className="ml-1.5 text-[8px] font-medium text-neutral-500 line-through">
                      {product.old}
                    </span>
                  )}
                </p>
              </div>

              <div className="mt-3 flex gap-1.5 px-3.5">
                {["S", "M", "L", "XL"].map((sz, i) => (
                  <span
                    key={sz}
                    className={`flex h-6 w-8 items-center justify-center rounded-md border text-[8px] font-semibold ${
                      i === 1 ? "border-black bg-black text-white" : "border-neutral-300 text-neutral-700"
                    }`}
                  >
                    {sz}
                  </span>
                ))}
              </div>

              <div className="mt-auto px-3.5 pb-3.5">
                <span className="flex h-9 items-center justify-center gap-1.5 rounded-full bg-black text-[9px] font-bold uppercase tracking-wider text-white">
                  <ShoppingBag className="h-3 w-3" />
                  Add to bag
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
