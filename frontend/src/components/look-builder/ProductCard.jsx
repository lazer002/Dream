import { motion } from "framer-motion";

export default function ProductCard({
  product,
  selected,
  onToggle,
}) {
  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25 }}
      className="group"
    >
      {/* IMAGE */}
      <div className="ed-cut-tr relative overflow-hidden bg-[var(--ed-tan)]">
        <img
          src={
            product.images?.[0] ||
            "/images/placeholder.png"
          }
          alt={product.title}
          className="
            ed-tint
            w-full
            h-[480px]
            md:h-[560px]
            object-cover
            transition-transform
            duration-700
            group-hover:scale-105
          "
        />

        {/* Category Badge */}
        <div className="ed-mono absolute top-4 left-4 bg-[var(--ed-cream)] px-3 py-1.5 text-[10px] font-bold uppercase">
          {product.category?.name || "Product"}
        </div>

        {/* Status */}
        {selected && (
          <div className="ed-mono absolute bottom-4 left-4 bg-[var(--ed-orange)] px-3 py-1.5 text-[10px] font-bold uppercase text-white">
            Added
          </div>
        )}
      </div>

      {/* Details */}
      <div className="pt-4">
        <p className="ed-eyebrow ed-muted mb-1">
          [ BUILD YOUR LOOK ]
        </p>

        <h3 className="ed-display text-[clamp(18px,1.6vw,24px)]">
          {product.title}
        </h3>

        <p className="ed-mono mt-2 text-[14px] font-bold">
          ₹
          {Number(
            product.price || 0
          ).toLocaleString()}
        </p>

        <button
          onClick={onToggle}
          className={`mt-4 w-full ${
            selected ? "ed-btn-line" : "ed-btn"
          }`}
        >
          {selected
            ? "REMOVE FROM LOOK"
            : "ADD TO LOOK"}
        </button>
      </div>
    </motion.div>
  );
}
