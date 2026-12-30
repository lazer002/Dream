// Four big numbers that count up. They come from the live catalogue (styles, categories, bundles)
// plus the 7-day return rule.

import { motion } from "framer-motion";

import { CountUp } from "./Reveal";

export default function StatsBand({ styles, categories, bundles }) {
  const items = [
    { n: styles, label: "Styles in the shop" },
    { n: categories, label: "Categories" },
    { n: bundles, label: "Ready-made bundles" },
    { n: 7, label: "Day returns" },
  ].filter((i) => i.n > 0);

  if (!items.length) return null;

  return (
    <section className="bg-[#0B0B0B] py-20 text-white md:py-28">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-14 px-5 md:px-12 lg:grid-cols-4">
        {items.map((it, i) => (
          <motion.div
            key={it.label}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, delay: i * 0.1 }}
            className="border-t border-[#2E2E2E] pt-6"
          >
            <p className="font-display text-[clamp(44px,9vw,140px)] font-black leading-[0.9] tracking-[-0.05em]">
              <CountUp to={it.n} />
              <span className="text-[#A8A8A8]">{it.label === "Day returns" ? "" : "+"}</span>
            </p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#A8A8A8]">
              {it.label}
            </p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
