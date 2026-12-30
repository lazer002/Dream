// Small building blocks shared by Login, Register and Contact.
//
// IMPORTANT: styles.css resets every storefront text input / textarea with !important (no border,
// transparent background, fixed padding), so the visible box is drawn by a wrapper div and the
// field inside stays borderless.

import { useId, useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";

export const EASE = [0.16, 1, 0.3, 1];

/** Staggered fade-up used by the form blocks. */
export const rise = (i = 0) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay: 0.15 + i * 0.07 },
});

const BOX =
  "ed-field flex items-center pl-4 hover:border-[var(--ed-brown)]";

export function AuthLabel({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="ed-mono mb-2 block text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ed-brown)]">
      {children}
    </label>
  );
}

/** Label + bordered box + (for passwords) a show/hide button. Passes every other prop to the input. */
export function AuthField({ label, hint, type = "text", disabled, ...inputProps }) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <AuthLabel htmlFor={id}>{label}</AuthLabel>

      <div className={`${BOX} h-14 ${isPassword ? "pr-2" : "pr-3"} ${disabled ? "opacity-60" : ""}`}>
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          disabled={disabled}
          className="ed-mono h-full w-full min-w-0 text-[13px] text-[var(--ed-brown)] outline-none"
          {...inputProps}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="ed-muted flex h-10 w-10 shrink-0 items-center justify-center transition hover:bg-[var(--ed-sand)] hover:text-[var(--ed-brown)]"
          >
            {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
          </button>
        )}
      </div>

      {hint && <p className="ed-mono ed-muted mt-2 text-[11px] leading-[1.7]">{hint}</p>}
    </div>
  );
}

/** Multi-line version (Contact). */
export function AuthTextArea({ label, ...props }) {
  const id = useId();

  return (
    <div>
      <AuthLabel htmlFor={id}>{label}</AuthLabel>
      <div className={`${BOX} pr-3`}>
        <textarea
          id={id}
          className="ed-mono min-h-[150px] w-full min-w-0 resize-none py-3 text-[13px] text-[var(--ed-brown)] outline-none"
          {...props}
        />
      </div>
    </div>
  );
}

export function AuthError({ children }) {
  if (!children) return null;

  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="ed-mono mb-6 border border-[#C42A1F] bg-[color-mix(in_srgb,#C42A1F_8%,var(--ed-cream))] px-4 py-3 text-[12px] font-bold leading-[1.7] text-[#C42A1F]"
    >
      {children}
    </motion.div>
  );
}

export function AuthDivider() {
  return (
    <div className="my-7 flex items-center gap-4">
      <div className="h-px flex-1 bg-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)]" />
      <span className="ed-eyebrow ed-muted">Or</span>
      <div className="h-px flex-1 bg-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)]" />
    </div>
  );
}

/**
 * Google button. The real Google button is rendered (invisible) inside via `btnRef`; this one just
 * clicks it, so the page keeps its own look. `onClick` is the page's existing click handler.
 */
export function GoogleButton({ btnRef, onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="ed-btn-line relative h-14 w-full overflow-hidden"
    >
      <img src="/images/icons8-google-logo-100.png" alt="" className="h-5 w-5" />
      <span>{label}</span>
      <div ref={btnRef} className="pointer-events-none absolute inset-0 opacity-0" />
    </button>
  );
}
