// Branded page-change loader (same look as the first-load splash, shorter).
//
// On every route change (storefront only; the admin area and the very first load are skipped) a black
// curtain covers the screen with the animated ENDPOINT mark and an orange line. It stays until the new
// page's data requests have finished (RTK Query has nothing pending for ~0.2 s), for at least MIN_MS
// and at most MAX_MS. Then the curtain (slanted edge, orange trim) sweeps up and reveals the page.
// Reduced motion: no curtain at all.
//
// Mounted in main.jsx next to <SiteSplash />.

import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useStore } from "react-redux";
import { BrandSpinner } from "./BrandLoader.jsx";

const MIN_MS = 380;
const MAX_MS = 3500;
const POLL_MS = 90;
const IDLE_POLLS = 2; // nothing pending for this many polls in a row
const REVEAL_MS = 750; // orange layer: 0.008 s delay + 0.65 s sweep (see .ep-route-reveal in styles.css)

// Main menu pages: opening these shows no page-change loader.
const NO_LOADER_PATHS = ["/", "/collections", "/newarrivals", "/build-your-look"];

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const pendingQueries = (store) => {
  const queries = store.getState().api?.queries ?? {};
  return Object.values(queries).filter((query) => query?.status === "pending").length;
};

export default function RouteTransition() {
  const { pathname } = useLocation();
  const store = useStore();
  const previous = useRef(pathname); // the first path never triggers it: the splash covers that
  const [run, setRun] = useState(null); // { id, phase: "cover" | "reveal" }

  useEffect(() => {
    if (previous.current === pathname) return;
    const from = previous.current;
    previous.current = pathname;
    if (reducedMotion() || from.startsWith("/admin") || pathname.startsWith("/admin")) return;
    if (NO_LOADER_PATHS.includes(pathname.replace(/(.)\/+$/, "$1"))) return;
    setRun({ id: Date.now(), phase: "cover" });
  }, [pathname]);

  // Cover: wait until the page has its data.
  const id = run?.id;
  const phase = run?.phase;
  useEffect(() => {
    if (phase !== "cover") return undefined;

    const start = performance.now();
    let idle = 0;
    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      idle = pendingQueries(store) === 0 ? idle + 1 : 0;
      if ((elapsed >= MIN_MS && idle >= IDLE_POLLS) || elapsed >= MAX_MS) {
        clearInterval(timer);
        setRun((current) => (current && current.id === id ? { ...current, phase: "reveal" } : current));
      }
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [id, phase, store]);

  // Reveal: the curtain sweeps away, then remove the overlay.
  useEffect(() => {
    if (phase !== "reveal") return undefined;
    const timer = setTimeout(
      () => setRun((current) => (current && current.id === id ? null : current)),
      REVEAL_MS,
    );
    return () => clearTimeout(timer);
  }, [id, phase]);

  if (!run) return null;

  return (
    <div
      key={run.id}
      className={`ep-route${run.phase === "reveal" ? " ep-route-reveal" : ""}`}
      aria-hidden="true"
    >
      <div className="ep-route-curtain-lime" />
      <div className="ep-route-curtain" />
      <div className="ep-route-mark">
        <BrandSpinner size={46} />
        <span className="ep-route-line" />
      </div>
    </div>
  );
}
