// "You might also like": a row of real products (used by the cart and the wishlist).

import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import { SplitHeading } from "@/components/home/Reveal";

const EASE = [0.16, 1, 0.3, 1];

function Suggestions({ products, inline = false }) {
  if (!products.length) return null;

  return (
    <section className={inline ? "mt-24 border-t ed-hair pt-14 md:mt-32" : "mx-auto max-w-[1500px] px-5 pb-24 md:px-10"}>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="ed-eyebrow mb-3 text-[var(--ed-orange)]">[ Curated for you ]</p>
          <SplitHeading
            lines={["You might", "also like"]}
            className="ed-display text-[clamp(32px,4.4vw,64px)] text-[var(--ed-brown)]"
          />
        </div>
        <Link to="/products" className="ed-mono hidden border-b-2 border-[var(--ed-orange)] pb-1 text-[12px] font-bold uppercase transition-colors hover:text-[var(--ed-orange)] sm:block">
          View all
        </Link>
      </div>

      <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {products.map((p, i) => {
          const was = Number(p.oldPrice) > Number(p.price) ? Number(p.oldPrice) : 0;
          return (
            <motion.div
              key={p.publicId || p._id}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -8% 0px" }}
              transition={{ duration: 0.8, ease: EASE, delay: (i % 4) * 0.08 }}
              className="w-[52vw] shrink-0 snap-start sm:w-[34vw] md:w-auto"
            >
              <Link to={`/product/${p.publicId}`} className="group block">
                <div className="ed-cut-br aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
                  <img
                    src={p.images?.[0] || "/images/placeholder.png"}
                    alt={p.title}
                    loading="lazy"
                    className="ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
                  />
                </div>
                <p className="ed-display mt-3 line-clamp-1 text-[17px] text-[var(--ed-brown)] transition-colors duration-300 group-hover:text-[var(--ed-orange)]">{p.title}</p>
                <p className="ed-mono mt-1 text-[12px]">
                  <b>₹{Number(p.price).toLocaleString("en-IN")}</b>
                  {was > 0 && (
                    <span className="ed-muted ml-2 line-through">₹{was.toLocaleString("en-IN")}</span>
                  )}
                </p>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

export default Suggestions;
