// Order progress track used by Order details and Track order.
//   lg and up: steps in a row, the orange line fills up to the current step.
//   Smaller:   steps stacked, the line fills downwards.
// steps: [{ key, title, text?, meta?, icon? }]   current: index of the current step (0-based)

import { motion } from "framer-motion";
import { Check } from "lucide-react";

const EASE = [0.16, 1, 0.3, 1];

function Dot({ done, active, Icon, index }) {
  return (
    <motion.span
      initial={{ scale: 0.5, opacity: 0 }}
      whileInView={{ scale: 1, opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, ease: EASE, delay: 0.15 + index * 0.12 }}
      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center border-4 border-[var(--ed-cream)] ${
        done ? "bg-[var(--ed-orange)] text-white" : "bg-[var(--ed-sand)] text-[color-mix(in_srgb,var(--ed-brown)_45%,transparent)]"
      }`}
    >
      {active && <span className="absolute inset-[-6px] animate-ping border border-[var(--ed-orange)]" />}
      {Icon ? <Icon className="h-4 w-4" /> : done ? <Check className="h-4 w-4" /> : null}
    </motion.span>
  );
}

export default function Stepper({ steps, current }) {
  const n = steps.length;
  const clamped = Math.max(0, Math.min(current, n - 1));
  const fill = n > 1 ? clamped / (n - 1) : 0;

  return (
    <div>
      {/* ROW (desktop) */}
      <div className="relative hidden lg:block">
        <span className="absolute top-5 h-[2px] bg-[var(--ed-tan)]" style={{ left: `${50 / n}%`, right: `${50 / n}%` }} />
        <motion.span
          className="absolute top-5 h-[2px] origin-left bg-[var(--ed-orange)]"
          style={{ left: `${50 / n}%`, right: `${50 / n}%` }}
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: fill }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.3 }}
        />

        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {steps.map((step, i) => (
            <div key={step.key} className="flex min-w-0 flex-col items-center px-2 text-center">
              <Dot done={i <= current} active={i === current} Icon={step.icon} index={i} />
              <p className={`ed-display mt-4 text-[15px] ${i <= current ? "text-[var(--ed-brown)]" : "text-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)]"}`}>
                {step.title}
              </p>
              {step.text && <p className="ed-mono ed-muted mt-1.5 max-w-[190px] text-[11px] leading-[1.7]">{step.text}</p>}
              {step.meta && <p className="ed-eyebrow ed-muted mt-2">{step.meta}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* STACK (phone / tablet) */}
      <div className="relative lg:hidden">
        <span className="absolute bottom-5 left-5 top-5 w-[2px] bg-[var(--ed-tan)]" />
        <motion.span
          className="absolute bottom-5 left-5 top-5 w-[2px] origin-top bg-[var(--ed-orange)]"
          initial={{ scaleY: 0 }}
          whileInView={{ scaleY: fill }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.3 }}
        />

        <div className="relative space-y-6">
          {steps.map((step, i) => (
            <div key={step.key} className="flex gap-4">
              <Dot done={i <= current} active={i === current} Icon={step.icon} index={i} />
              <div className="min-w-0 pt-1.5">
                <p className={`ed-display text-[15px] ${i <= current ? "text-[var(--ed-brown)]" : "text-[color-mix(in_srgb,var(--ed-brown)_40%,transparent)]"}`}>
                  {step.title}
                </p>
                {step.text && <p className="ed-mono ed-muted mt-1 text-[11px] leading-[1.7]">{step.text}</p>}
                {step.meta && <p className="ed-eyebrow ed-muted mt-1.5">{step.meta}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
