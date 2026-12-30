import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Plus } from "lucide-react";

import { SplitHeading } from "@/components/home/Reveal";

const EASE = [0.16, 1, 0.3, 1];

const FAQ = () => {
  const [open, setOpen] = useState(0);

  const faqs = [
    {
      question: "How long do orders usually take to ship?",
      answer: (
        <>
          Orders typically ship within 5-7 working days from the purchase date. For more details, visit the Accounts page or email{" "}
          <a href="mailto:info@mypepr.com" className="underline underline-offset-2 text-[var(--ed-orange)] hover:opacity-70">
            info@mypepr.com
          </a>.
        </>
      ),
    },
    {
      question: "What if the size I am looking for is not available?",
      answer: "Contact our support for restocking updates and alternative recommendations.",
    },
    {
      question: "How do I determine the right size for me?",
      answer: "Use our size guide and measurement tips, or chat with our experts for personalized sizing advice.",
    },
    {
      question: "How do I care for and wash the product?",
      answer: "Follow the care label instructions for washing. Typically, gentle machine wash with similar colors is recommended.",
    },
  ];

  return (
    <section className="px-0 py-20 text-[var(--ed-brown)] md:py-32">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-5 md:px-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div>
          <p className="ed-mono mb-5 text-[11px]">[ WE ARE HERE TO HELP ]</p>
          <SplitHeading
            lines={["Frequently", "asked", "questions"]}
            className="ed-display text-[clamp(34px,4.6vw,72px)]"
          />

          <Link
            to="/contact"
            className="group ed-mono mt-10 inline-flex h-12 items-center gap-3 bg-[var(--ed-orange)] px-8 text-[12px] font-bold uppercase text-white transition-colors hover:bg-[var(--ed-brown)]"
          >
            Still need help?
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        <div className="divide-y divide-[var(--ed-brown)]/20 border-y border-[var(--ed-brown)]/20">
          {faqs.map((faq, index) => {
            const isOpen = open === index;

            return (
              <div key={faq.question}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? -1 : index)}
                  aria-expanded={isOpen}
                  className="group flex w-full items-center gap-5 py-6 text-left"
                >
                  <span className="ed-mono w-7 shrink-0 text-[12px] font-bold tabular-nums text-[var(--ed-orange)]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="ed-display flex-1 text-lg leading-snug md:text-2xl">
                    {faq.question}
                  </span>
                  <motion.span
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--ed-brown)]/30 transition group-hover:border-[var(--ed-orange)] group-hover:text-[var(--ed-orange)]"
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
                      transition={{ duration: 0.4, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p className="ed-mono max-w-[640px] pb-7 pl-12 text-[12px] leading-[1.8]">
                        {faq.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FAQ;
