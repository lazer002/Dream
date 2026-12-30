// Thin progress line across the top on every page change (the pattern YouTube / GitHub use).
// It runs for a fixed, short time: it signals "navigating", it doesn't measure the load.

import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

export default function TopProgress() {
  const { pathname, search } = useLocation();
  const url = pathname + search;
  const [run, setRun] = useState(0);
  const previous = useRef(url); // the first URL never triggers the line (the boot loader covers it)

  useEffect(() => {
    if (previous.current === url) return;
    previous.current = url;
    setRun((n) => n + 1);
  }, [url]);

  if (!run) return null;

  return <div key={run} className="ep-progress" aria-hidden="true" />;
}
