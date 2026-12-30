// src/main.jsx
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";

import App from "./App.jsx";
import "./styles.css";

import { store } from "./store/store.js";
import { WishlistProvider } from "./state/WishlistContext.jsx";
import { AuthProvider } from "./state/AuthContext.jsx";
import SmoothScroll from "./components/SmoothScroll.jsx";
import ScrollManager from "./components/ScrollManager.jsx";
import Logo from "./components/Logo.jsx";
import SiteSplash from "./components/SiteSplash.jsx";
import RouteTransition from "./components/RouteTransition.jsx";

// "Coming soon" gate: the whole site (storefront, /login, /admin) is hidden
// unless this browser has localStorage "endpoint_access" set. localStorage can
// throw (blocked storage / some private modes), which must not crash the app.s
let hasAccess = false;
try {
  hasAccess = Boolean(window.localStorage.getItem("endpoint_access"));
} catch {
  hasAccess = false;
}

const ComingSoon = () => (
  <div
    style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#fff",
      color: "#111",
      fontFamily: "Arial, sans-serif",
      textAlign: "center",
      padding: "24px",
    }}
  >
    <div>
      <h1 style={{ margin: 0 }}>
        <Logo style={{ height: 44, width: "auto" }} />
      </h1>

      <p
        style={{
          marginTop: "16px",
          fontSize: "18px",
          color: "#777",
        }}
      >
        Coming Soon
      </p>
    </div>
  </div>
);

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {hasAccess ? (
      <Provider store={store}>
        <AuthProvider>
          <BrowserRouter>
            <WishlistProvider>
              <SmoothScroll>
                <ScrollManager />
                <App />
              </SmoothScroll>
              <SiteSplash />
              <RouteTransition />
            </WishlistProvider>
          </BrowserRouter>
        </AuthProvider>
      </Provider>
    ) : (
      <ComingSoon />
    )}
  </React.StrictMode>
);