// ENDPOINT site splash: plays once per page load (not on every route change).
//
// Scenes (all CSS, see "SITE SPLASH" in styles.css):
//   1  three huge bars fly in over a ghosted bar pattern, the middle one flashes orange
//   2  the mark zooms through the viewer, an orange scan line sweeps, the ENDPOINT lockup is wiped in
//   3  "WEAR YOUR STORY." tightens into place, corner labels + a 000-100 counter + progress line
//   exit  one black curtain with a slanted, orange-trimmed edge sweeps up; the header drops in and the
//         hero text rises
//
// It stays until the site is really ready (fonts, page load, and on "/" the hero photo + the home
// data) but never less than MIN_MS and never more than MAX_MS. Reduced motion: no movement, a short
// fade. Mounted in main.jsx AFTER <SmoothScroll>, so Lenis already exists when this locks scrolling.
// Home.jsx calls markHomeReady() once its categories / products / bundles have loaded.

import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { BARS, WORDMARK } from "./Logo.jsx";

const MIN_MS = 2800; // the scenes need this long to play
const MAX_MS = 6000;
const FILL_MS = 450; // counter runs to 100 before the exit starts
const EXIT_MS = 1300; // keep in sync with .ep-splash-exit in styles.css (orange sweep: 0.262s delay + 0.95s)
const HERO_IMAGE = "/images/banner_web.webp";

let playedThisLoad = false;

export function markHomeReady() {
  window.__epHomeReady = true;
  window.dispatchEvent(new Event("ep:home-ready"));
}

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const pageLoaded = () =>
  new Promise((resolve) => {
    if (document.readyState === "complete") resolve();
    else window.addEventListener("load", resolve, { once: true });
  });

const fontsLoaded = () => (document.fonts?.ready ? document.fonts.ready.then(() => {}) : Promise.resolve());

const heroLoaded = () =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = HERO_IMAGE;
  });

const homeDataLoaded = () =>
  new Promise((resolve) => {
    if (window.__epHomeReady) resolve();
    else window.addEventListener("ep:home-ready", resolve, { once: true });
  });

export default function SiteSplash() {
  const { pathname } = useLocation();
  // "show" -> "exit" -> "done". The admin area skips it.
  const [phase, setPhase] = useState(() =>
    playedThisLoad || pathname.startsWith("/admin") ? "done" : "show",
  );
  const [ready, setReady] = useState(false);
  const [pct, setPct] = useState(0);
  const readyRef = useRef(false);

  // Wait for the site, then flag "ready".
  useEffect(() => {
    if (phase !== "show") return undefined;

    const html = document.documentElement;
    html.classList.add("ep-splashing");
    html.style.overflow = "hidden";
    window.lenis?.stop?.();

    let cancelled = false;
    const onHome = pathname === "/";

    const loaded = Promise.all([
      wait(reducedMotion() ? 500 : MIN_MS),
      pageLoaded(),
      fontsLoaded(),
      onHome ? heroLoaded() : null,
      onHome ? homeDataLoaded() : null,
    ]);

    Promise.race([loaded, wait(MAX_MS)]).then(() => {
      if (cancelled) return;
      readyRef.current = true;
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [phase, pathname]);

  // Counter: eases towards 90 while loading, then runs to 100.
  useEffect(() => {
    if (phase !== "show") return undefined;
    const start = performance.now();
    const id = setInterval(() => {
      const target = readyRef.current ? 100 : Math.min(90, ((performance.now() - start) / MIN_MS) * 90);
      setPct((p) => p + (target - p) * 0.16);
    }, 33);
    return () => clearInterval(id);
  }, [phase]);

  // Ready -> let the counter finish -> exit.
  useEffect(() => {
    if (!ready || phase !== "show") return undefined;
    const timer = setTimeout(() => setPhase("exit"), reducedMotion() ? 0 : FILL_MS);
    return () => clearTimeout(timer);
  }, [ready, phase]);

  // Exit: the curtain sweeps away, the page is revealed, then everything is unlocked.
  useEffect(() => {
    if (phase !== "exit") return undefined;

    const html = document.documentElement;
    html.classList.remove("ep-splashing"); // the hero text starts rising now

    const timer = setTimeout(
      () => {
        html.style.overflow = "";
        window.lenis?.start?.();
        playedThisLoad = true;
        setPhase("done");
      },
      reducedMotion() ? 250 : EXIT_MS,
    );

    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === "done") return null;

  const shown = phase === "exit" ? 100 : Math.min(100, Math.round(pct));

  return (
    <div
      className={`ep-splash${phase === "exit" ? " ep-splash-exit" : ""}`}
      role="status"
      aria-label="Loading ENDPOINT"
    >
      {/* the dark background: one curtain with an orange trim layer behind it, swept up on exit */}
      <div className="ep-sp-curtain-lime" />
      <div className="ep-sp-curtain" />

      {/* ghost bars + grain + frame */}
      <svg className="ep-sp-ghost" viewBox="0 0 66 45" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {BARS.map((points) => (
          <polygon key={points} points={points} />
        ))}
      </svg>
      <div className="ep-sp-grain" aria-hidden="true" />
      <div className="ep-sp-frame" aria-hidden="true" />

      {/* scene 1: the huge mark */}
      <svg className="ep-sp-hero" viewBox="0 0 66 45" aria-hidden="true">
        {BARS.map((points, i) => (
          <polygon key={points} points={points} className={`ep-sp-hbar ep-sp-hbar-${i + 1}`} />
        ))}
      </svg>

      {/* scene 2 + 3: lockup + tagline */}
      <div className="ep-sp-stage">
        <svg className="ep-sp-lockup" viewBox="0 0 392.64 45" fill="currentColor" aria-hidden="true">
          {BARS.map((points) => (
            <polygon key={points} points={points} />
          ))}
          <path d={WORDMARK} className="ep-sp-word" />
        </svg>
        <p className="ep-sp-tag">
          Wear your story<span>.</span>
        </p>
      </div>

      <div className="ep-sp-scan" aria-hidden="true" />

      {/* HUD */}
      <div className="ep-sp-hud" aria-hidden="true">
        <span className="ep-sp-hud-tl">Endpoint — Streetwear</span>
        <span className="ep-sp-hud-tr">New season / 2026</span>
        <span className="ep-sp-hud-bl">
          <i className="ep-sp-dot" />
          Loading
        </span>
        <span className="ep-sp-hud-br">{String(shown).padStart(3, "0")}</span>
        <span className="ep-sp-hud-line" style={{ transform: `scaleX(${shown / 100})` }} />
      </div>
    </div>
  );
}
