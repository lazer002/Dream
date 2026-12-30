// A bar that slides up from the bottom once the main Add to bag button has scrolled out of view,
// so the buy button is always one tap away on a long page.

import { AnimatePresence, motion } from "framer-motion";
import { Check, ShoppingBag } from "lucide-react";

export default function StickyBuyBar({ show, image, title, price, size, onAdd, added, disabled, label }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          exit={{ y: "110%" }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-0 bottom-0 z-[9000] border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] bg-[var(--ed-brown)] text-[var(--ed-cream)] lg:hidden"
        >
          <div className="mx-auto flex max-w-[1500px] items-center gap-4 px-4 py-3 md:px-8">
            <span className="ed-cut-tr h-14 w-11 shrink-0 bg-[var(--ed-tan)]">
              <img src={image} alt="" className="ed-tint h-full w-full object-cover" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="ed-display truncate text-[17px] md:text-xl">{title}</p>
              <p className="ed-mono text-[11px] text-[color-mix(in_srgb,var(--ed-cream)_70%,transparent)] md:text-xs">
                <b className="text-[var(--ed-cream)]">{price}</b>
                {size ? <span className="ml-2">Size {size}</span> : <span className="ml-2">Select a size above</span>}
              </p>
            </div>

            <button
              type="button"
              onClick={onAdd}
              disabled={disabled}
              className="ed-btn !h-12 shrink-0 !gap-2 !px-5 md:!px-9 hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)]"
            >
              {added ? <Check size={16} /> : <ShoppingBag size={16} />}
              {label}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
