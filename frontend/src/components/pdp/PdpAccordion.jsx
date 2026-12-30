// Product information sections (description, details, care, delivery, returns, size & fit, payment).
// The text is the same as before; this is just a lighter, animated accordion.

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";

import { safeHtml } from "@/lib/safeHtml";

// Styles for HTML written in the admin panel.
const PROSE =
  "ed-mono text-[12px] leading-[1.8] [&_p]:mb-3 [&_p:last-child]:mb-0 [&_strong]:font-bold " +
  "[&_h1]:mt-5 [&_h1]:mb-2 [&_h1]:[font-family:Oswald,Archivo,sans-serif] [&_h1]:uppercase [&_h1]:text-2xl [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:[font-family:Oswald,Archivo,sans-serif] [&_h2]:uppercase [&_h2]:text-xl " +
  "[&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:font-bold [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_li]:mb-1.5 [&_a]:underline [&_a]:underline-offset-2 [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-none " +
  "[&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] [&_th]:bg-[var(--ed-sand)] [&_th]:p-2 [&_th]:text-left " +
  "[&_td]:border [&_td]:border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] [&_td]:p-2 [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--ed-orange)] [&_blockquote]:pl-4 [&_blockquote]:italic";

const List = ({ items }) => (
  <ul className="ed-mono list-disc space-y-2 pl-5 text-[12px] leading-[1.8]">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

export function buildSections(product) {
  const sections = [];

  if (product?.description) {
    sections.push({
      id: "description",
      title: "Description",
      body: <div className={PROSE} dangerouslySetInnerHTML={safeHtml(product.description)} />,
    });
  }

  if (product?.details) {
    sections.push({
      id: "details",
      title: "Product details",
      body: <div className={PROSE} dangerouslySetInnerHTML={safeHtml(product.details)} />,
    });
  }

  sections.push(
    {
      id: "care",
      title: "Wash care",
      body: (
        <List
          items={[
            "Machine wash with similar colors.",
            "Use cold or lukewarm water to help prevent fading and shrinking.",
            "Turn the garment inside out before washing.",
            "Use a mild detergent and avoid harsh chemicals.",
            "Do not bleach unless specifically mentioned.",
            "Do not tumble dry unless the care label allows it.",
            "Dry in shade and avoid prolonged direct sunlight.",
            "Iron on low or medium heat when required.",
          ]}
        />
      ),
    },
    {
      id: "delivery",
      title: "Delivery & shipping",
      body: (
        <div className="ed-mono space-y-3 text-[12px] leading-[1.8]">
          <p>We carefully pack every order to ensure your product reaches you safely.</p>
          <p>
            <strong>Metro cities:</strong> 2–4 business days
          </p>
          <p>
            <strong>Rest of India:</strong> 3–6 business days
          </p>
          <p>
            <strong>Remote areas:</strong> Delivery may take slightly longer depending on the
            courier service.
          </p>
          <p>Delivery timelines may vary during weekends, holidays, sales, and unexpected courier delays.</p>
        </div>
      ),
    },
    {
      id: "returns",
      title: "Returns & exchange",
      body: (
        <div className="ed-mono space-y-3 text-[12px] leading-[1.8]">
          <p>We want you to be completely satisfied with your purchase.</p>
          <List
            items={[
              "Exchange requests must be made within the applicable exchange period.",
              "Items must be unused and in original condition.",
              "Original tags and packaging should be retained.",
              "Defective or incorrect products can be reported to our support team.",
            ]}
          />
          <p>
            <strong>Exchange fee:</strong> ₹399
          </p>
          <p>
            For assistance, contact <strong>garrib@gmail.com</strong>.
          </p>
        </div>
      ),
    },
    {
      id: "fit",
      title: "Size & fit",
      body: (
        <div className="ed-mono space-y-3 text-[12px] leading-[1.8]">
          <p>Choose your regular size for the intended fit. For a more relaxed look, consider sizing up.</p>
          <div className="ed-panel p-4">
            <p>
              <strong>Fit:</strong> Regular fit
            </p>
            <p className="mt-2">
              <strong>Model:</strong> Model is wearing size M.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "payment",
      title: "Payment & security",
      body: (
        <div className="ed-mono space-y-3 text-[12px] leading-[1.8]">
          <p>Your payment information is securely processed through our payment provider.</p>
          <List
            items={[
              "Secure online payments",
              "UPI and cards supported",
              "Payment information is encrypted",
              "Your card details are never stored by us",
            ]}
          />
        </div>
      ),
    }
  );

  return sections;
}

export default function PdpAccordion({ sections }) {
  const [open, setOpen] = useState(() => new Set([sections[0]?.id]));

  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="divide-y divide-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] border-y ed-hair">
      {sections.map((s) => {
        const isOpen = open.has(s.id);
        return (
          <div key={s.id}>
            <button
              type="button"
              onClick={() => toggle(s.id)}
              aria-expanded={isOpen}
              className="group flex w-full items-center justify-between gap-4 py-5 text-left"
            >
              <span className="ed-mono text-[12px] font-bold uppercase tracking-[0.04em]">{s.title}</span>
              <motion.span
                animate={{ rotate: isOpen ? 45 : 0 }}
                transition={{ duration: 0.3 }}
                className="flex h-8 w-8 shrink-0 items-center justify-center border ed-hair transition group-hover:border-[var(--ed-orange)] group-hover:bg-[var(--ed-orange)] group-hover:text-white"
              >
                <Plus size={16} />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="pb-6">{s.body}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
