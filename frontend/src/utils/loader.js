// Loads a third-party script once. Concurrent callers share the same <script>
// tag instead of injecting duplicates.
const loadScript = (src, isReady, { defer = false } = {}) =>
  new Promise((resolve) => {
    if (isReady()) {
      resolve(true); // already loaded
      return;
    }

    let script = document.querySelector(`script[src="${src}"]`);

    if (!script) {
      script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.defer = defer;
      document.body.appendChild(script);
    }

    script.addEventListener("load", () => resolve(isReady()), { once: true });
    script.addEventListener(
      "error",
      () => {
        // Allow a retry later (e.g. after a network hiccup).
        script.remove();
        resolve(false);
      },
      { once: true }
    );
  });

export const loadRazorpay = () =>
  loadScript("https://checkout.razorpay.com/v1/checkout.js", () => Boolean(window.Razorpay));

export const loadGoogleScript = () =>
  loadScript("https://accounts.google.com/gsi/client", () => Boolean(window.google?.accounts), {
    defer: true,
  });
