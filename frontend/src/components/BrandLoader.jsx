// ENDPOINT loader: the three logo bars sweep in one after another and out again, on a loop.
//
//   <BrandLoader />                       centred block for a section / page body
//   <BrandLoader fullScreen label="..." />  whole-screen loading page
//   <BrandSpinner size={20} />            just the mark, inline (buttons, overlays)
//
// Colour follows the text colour (currentColor). The animation lives in styles.css (.ep-bar);
// it is switched off for people who asked their system for reduced motion.

const BARS = [
  "30,0 66,0 56,11 20,11",
  "20,17 56,17 46,28 10,28",
  "10,34 46,34 36,45 0,45",
];

export function BrandSpinner({ size = 24, className = "" }) {
  return (
    <svg
      viewBox="0 0 66 45"
      width={size}
      height={(size * 45) / 66}
      fill="currentColor"
      aria-hidden="true"
      className={className}
      style={{ overflow: "visible" }}
    >
      {BARS.map((points, i) => (
        <polygon key={points} points={points} className={`ep-bar ep-bar-${i + 1}`} />
      ))}
    </svg>
  );
}

export default function BrandLoader({
  label = "Loading",
  showLabel = true,
  fullScreen = false,
  size = 56,
  className = "",
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`ep-loader flex flex-col items-center justify-center gap-5 text-[var(--ed-brown)] ${
        fullScreen ? "min-h-screen" : "min-h-[50vh]"
      } ${className}`}
    >
      <BrandSpinner size={size} />
      {showLabel ? (
        <p className="ed-mono ed-muted text-[11px] uppercase tracking-[0.2em]">
          {label}
        </p>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
}
