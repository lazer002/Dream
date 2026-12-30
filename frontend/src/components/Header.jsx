"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  Clock, ChevronRight, Heart, Package, LogOut,
  ChevronDown, Truck, Headphones, ShieldCheck
} from "lucide-react";
import {
  Link,
  useLocation,
} from "react-router-dom";
import { toast } from "react-hot-toast";
import { useCart } from "../state/CartContext.jsx";
import { useAuth } from "../state/AuthContext.jsx";
import { useWishlist } from "../state/WishlistContext.jsx";
import Logo from "./Logo.jsx";
import QuickViewModal from "./QuickViewModal.jsx";
import MegaMenu from "./MegaMenu.jsx";

import {
  useGetCategoriesQuery,
  useGetProductsQuery,
  useOrdersQuery,
} from "@/store/api";

/** Nav label that rolls up on hover: the same text slides in from below (second copy in `alt` colour). */
function RollText({ children, alt = "text-[var(--ed-orange)]" }) {
  return (
    <span className="relative inline-block overflow-hidden align-middle">
      <span className="block transition-transform duration-300 ease-out group-hover/nav:-translate-y-full">
        {children}
      </span>
      <span
        aria-hidden="true"
        className={`absolute left-0 top-0 block translate-y-full transition-transform duration-300 ease-out group-hover/nav:translate-y-0 ${alt}`}
      >
        {children}
      </span>
    </span>
  );
}

const navItems = [
  {
    id: "home",
    title: "HOME",
    url: "/",
  },
  {
    id: "men",
    title: "MEN",
    url: "/products",
    megaMenu: true,
  },
  {
    id: "collections",
    title: "COLLECTIONS",
    url: "/collections",
  },
    {
    id: "new-arrivals",
    title: "NEW ARRIVALS",
    url: "/newarrivals",
  },
  {
    id: "create-bundle",
    title: "CREATE BUNDLE",
    url: "/build-your-look",
    badge: "NEW",
  },
  {
    id: "sale",
    title: "SALE",
    url: "/products?onSale=true",
    pill: true,
  },
];

// Strip above the header. Only claims the site really backs up (server charges no shipping;
// support hours match the "Why choose us" section).
const announcements = [
  { Icon: Truck, text: "Free Shipping on All Orders" },
  { Icon: Headphones, text: "Customer Support Mon–Fri, 10 am – 7 pm" },
  { Icon: ShieldCheck, text: "Secure & Smooth Payments" },
];



/** One row of the account popup: icon, label, hint, optional count badge. */
function AccountLink({ to, label, hint, Icon, count, onNavigate }) {
  return (
    <Link
      to={to}
      role="menuitem"
      onClick={onNavigate}
      className="group/item flex items-center gap-3 px-3 py-3 transition-colors hover:bg-[var(--ed-sand)]"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--ed-sand)] transition group-hover/item:bg-[var(--ed-cream)]">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="ed-mono block text-[12px] font-bold uppercase tracking-[0.02em]">{label}</span>
        <span className="ed-mono ed-muted mt-0.5 block text-[11px]">{hint}</span>
      </span>
      {count > 0 && (
        <span
          aria-label={`${count} ${label}`}
          className="mr-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ed-orange)] px-1.5 text-[10px] font-bold text-white"
        >
          {count}
        </span>
      )}
      <ChevronRight className="h-4 w-4 opacity-50 transition-transform group-hover/item:translate-x-0.5" />
    </Link>
  );
}

export default function Header() {
  const location = useLocation();

  const { user, logout } = useAuth();
  const { items: cartItems } = useCart();
  const { wishlist: wishlistItems } = useWishlist();
  const items = Array.isArray(cartItems) ? cartItems : [];
  const wishlist = Array.isArray(wishlistItems) ? wishlistItems : [];

  // Same cached request as the Orders page; only for signed-in customers.
  const { data: ordersData } = useOrdersQuery(undefined, { skip: !user });
  const orderCount = Array.isArray(ordersData?.orders) ? ordersData.orders.length : 0;

  /* =========================
     CATEGORIES
  ========================= */

  const {
    data: categoriesData,
    isLoading: categoriesLoading,
    isError: categoriesError,
  } = useGetCategoriesQuery();

  const categories = Array.isArray(
    categoriesData?.categories
  )
    ? categoriesData.categories
    : Array.isArray(categoriesData)
      ? categoriesData
      : [];

  /* =========================
     STATE
  ========================= */

  const [cartAnimate, setCartAnimate] =
    useState(false);

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [searchOpen, setSearchOpen] =
    useState(false);

  const [query, setQuery] =
    useState("");

  const [activeMenu, setActiveMenu] =
    useState(null);
  const [quickViewProduct, setQuickViewProduct] =
    useState(null);
const closeTimeoutRef = useRef(null);
const searchInputRef = useRef(null);

  /* =========================
     ACCOUNT POPUP
     Opens on hover (mouse) or tap (touch / keyboard). Closes when the pointer leaves, on scroll,
     on page change, on Escape and when clicking elsewhere. (It used to open with CSS :hover /
     :focus-within, so a clicked link kept it open on the next page.)
  ========================= */

  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const accountTimerRef = useRef(null);
  const pointerTypeRef = useRef("mouse");

  const openAccount = () => {
    clearTimeout(accountTimerRef.current);
    setAccountOpen(true);
  };

  const closeAccountSoon = () => {
    clearTimeout(accountTimerRef.current);
    accountTimerRef.current = setTimeout(() => setAccountOpen(false), 150);
  };

  const closeAccount = () => {
    clearTimeout(accountTimerRef.current);
    setAccountOpen(false);
  };

const [hoverCat, setHoverCat] = useState(null);

  /* =========================
     MENU
  ========================= */

  const openMenu = (menuId) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }

    setActiveMenu(menuId);
  };

  const closeMenu = () => {
    closeTimeoutRef.current =
      setTimeout(() => {
        setActiveMenu(null);
      }, 180);
  };
  useEffect(() => {
    setActiveMenu(null);
    setMobileOpen(false);
    setSearchOpen(false);
    setQuickViewProduct(null);
    setAccountOpen(false);
  }, [
    location.pathname,
    location.search,
  ]);

  useEffect(() => {
    if (!accountOpen) return;

    const close = () => setAccountOpen(false);
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    const onPointerDown = (event) => {
      if (!accountRef.current?.contains(event.target)) close();
    };

    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);

    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [accountOpen]);

  useEffect(() => () => clearTimeout(accountTimerRef.current), []);

  /* =========================
     ESCAPE CLOSES OVERLAYS
     (top-most first: quick view, search, drawer, mega menu)
  ========================= */

  useEffect(() => {
    if (
      !quickViewProduct &&
      !searchOpen &&
      !mobileOpen &&
      !activeMenu
    ) {
      return;
    }

    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;

      if (quickViewProduct) {
        setQuickViewProduct(null);
      } else if (searchOpen) {
        setSearchOpen(false);
      } else if (mobileOpen) {
        setMobileOpen(false);
      } else {
        setActiveMenu(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () =>
      window.removeEventListener("keydown", onKeyDown);
  }, [quickViewProduct, searchOpen, mobileOpen, activeMenu]);

  /* =========================
     FOCUS SEARCH WHEN OPENED
     (the input is always mounted, so autoFocus grabbed focus
     on every page load while the overlay was hidden)
  ========================= */

  useEffect(() => {
    if (!searchOpen) return;

    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);

    return () => clearTimeout(timer);
  }, [searchOpen]);

  /* =========================
     SEARCH
  ========================= */

  const trimmedQuery = query.trim();

  const {
    data: searchData,
    isFetching: searchLoading,
  } = useGetProductsQuery(
    {
      q: trimmedQuery,
      limit: 8,
      page: 1,
    },
    {
      skip: trimmedQuery.length < 2,
    }
  );

  const results =
    searchData?.items ||
    searchData?.products ||
    [];

  const loading =
    trimmedQuery.length >= 2 &&
    searchLoading;

  /* =========================
     CART ANIMATION
  ========================= */

  useEffect(() => {
    if (!items.length) return;

    setCartAnimate(true);

    const timer = setTimeout(() => {
      setCartAnimate(false);
    }, 600);

    return () => clearTimeout(timer);
  }, [items.length]);

  /* =========================
     CLEANUP MENU TIMER
  ========================= */

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  /* =========================
     SEARCH CLOSE
  ========================= */

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  /* =========================
     SEARCH RESULT CLICK
  ========================= */

  const handleSearchResult = () => {
    setSearchOpen(false);
    setQuery("");
  };

  /* =========================
     MOBILE ANNOUNCEMENT ROTATION
  ========================= */

  const [announceIdx, setAnnounceIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setAnnounceIdx((i) => (i + 1) % announcements.length);
    }, 3600);

    return () => clearInterval(timer);
  }, []);

  return (
    <header
      className="
        sticky top-0 z-[10000]
        ep-drop
        border-b border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)]
        bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] text-[var(--ed-brown)] backdrop-blur
      "
    >
      {/* ANNOUNCEMENT BAR */}
      <div className="bg-[var(--ed-brown)] text-[var(--ed-cream)]">
        {/* Desktop: all three, divided */}
        <ul className="mx-auto hidden h-9 max-w-[1500px] items-center justify-center md:flex">
          {announcements.map(({ Icon, text }, i) => (
            <li
              key={text}
              className={`ed-mono flex items-center gap-2 px-8 text-[11px] font-bold uppercase tracking-[0.02em] ${
                i > 0 ? "border-l border-[color-mix(in_srgb,var(--ed-cream)_25%,transparent)]" : ""
              }`}
            >
              <Icon className="h-4 w-4 shrink-0 text-[var(--ed-orange)]" strokeWidth={1.75} aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>

        {/* Mobile: one line, rotating */}
        <div className="relative flex h-8 items-center justify-center overflow-hidden md:hidden" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={announceIdx}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="ed-mono flex items-center gap-2 px-4 text-[11px] font-bold uppercase tracking-[0.02em]"
            >
              {(() => {
                const { Icon, text } = announcements[announceIdx];
                return (
                  <>
                    <Icon className="h-4 w-4 shrink-0 text-[var(--ed-orange)]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="truncate">{text}</span>
                  </>
                );
              })()}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      {/* NAVBAR */}
      <div
        className="
          relative
          h-[60px]
          px-5 xl:px-10
          flex items-center justify-between
        "
      >
        {/* LEFT */}
        <div
          className="
            flex items-center gap-10 2xl:gap-16
          "
        >
          {/* MOBILE MENU */}
          <button
            type="button"
            aria-label="Open menu"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-[var(--ed-sand)] xl:hidden"
            onClick={() =>
              setMobileOpen(true)
            }
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* LOGO */}
          <Link
            to="/"
            aria-label="ENDPOINT home"
            className="hidden xl:block"
          >
            <Logo className="h-[1.3rem] w-auto text-[var(--ed-brown)]" />
          </Link>

          {/* NAV */}
          <nav
            className="
    hidden xl:absolute xl:left-1/2 xl:flex xl:-translate-x-1/2
    items-center gap-1
  "
          >
            {navItems.map((item) => {
              const active = item.pill
                ? false
                : item.url === "/"
                  ? location.pathname === "/"
                  : location.pathname.startsWith(item.url);

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => {
                    if (item.megaMenu) {
                      openMenu(item.id);
                    }
                  }}
                  onMouseLeave={() => {
                    if (item.megaMenu) {
                      closeMenu();
                    }
                  }}
                >
                  <Link
                    to={item.url}
                    className={`group/nav ed-mono relative inline-flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.03em] transition-colors duration-200 ${
                      item.pill
                        ? "ed-cut-tr ml-2 bg-[var(--ed-orange)] px-5 py-2.5 text-white hover:bg-[var(--ed-brown)]"
                        : `px-4 py-3 text-[var(--ed-brown)] after:absolute after:bottom-1.5 after:left-4 after:right-4 after:h-[2px] after:origin-left after:bg-[var(--ed-orange)] after:transition-transform after:duration-300 ${
                            active
                              ? "after:scale-x-100"
                              : "after:scale-x-0 hover:after:scale-x-100"
                          }`
                    }`}
                  >
                    <RollText alt={item.pill ? "text-white" : "text-[var(--ed-orange)]"}>{item.title}</RollText>
                    {item.megaMenu && (
                      <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                    )}
                  </Link>
                </div>
              );
            })}
          </nav>
        </div>

        {/* MOBILE LOGO */}
        <div
          className="
            absolute left-[44%] max-[380px]:left-[40%]

            -translate-x-1/2
            xl:hidden
          "
        >
          <Link
            to="/"
            aria-label="ENDPOINT home"
            className="block"
          >
            <Logo className="h-4 w-auto text-[var(--ed-brown)] max-[380px]:h-[13px]" />
          </Link>
        </div>

        {/* RIGHT */}
        <div
          className="
            flex items-center gap-0.5
          "
        >
          {user && user.role == "admin" && (
            <Link to="/admin" className="mr-2 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wider">
              {user.role}
            </Link>
          )}

          {/* SEARCH */}
          <button
            type="button"
            aria-label="Search"
            className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-[var(--ed-sand)] max-[380px]:h-9 max-[380px]:w-9"
            onClick={() =>
              setSearchOpen(true)
            }
          >
            <Search className="h-5 w-5" />
          </button>

          {/* WISHLIST */}
          <Link
            to="/wishlist"
            aria-label={`Wishlist${wishlist.length ? `, ${wishlist.length} saved` : ""}`}
            className="relative hidden h-10 w-10 items-center justify-center rounded-full transition hover:bg-[var(--ed-sand)] md:flex"
          >
            <Heart className="h-5 w-5" />
            {wishlist.length > 0 && (
              <span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--ed-orange)] px-1 text-[10px] font-bold text-white ring-2 ring-[var(--ed-cream)]">
                {wishlist.length}
              </span>
            )}
          </Link>

          {/* PROFILE */}
          <div
            ref={accountRef}
            className="relative"
            onPointerEnter={(e) => {
              pointerTypeRef.current = e.pointerType;
              if (e.pointerType === "mouse") openAccount();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") closeAccountSoon();
            }}
          >
            <button
              type="button"
              aria-label="Account"
              aria-haspopup="menu"
              aria-expanded={accountOpen}
              onPointerDown={(e) => {
                pointerTypeRef.current = e.pointerType;
              }}
              onClick={(e) => {
                // A mouse already opened it by hovering; touch and keyboard toggle it.
                const toggles = pointerTypeRef.current !== "mouse" || e.detail === 0;

                if (toggles && accountOpen) closeAccount();
                else openAccount();
              }}
              className="
                relative flex h-10 w-10 items-center justify-center rounded-full
                transition-colors hover:bg-[var(--ed-sand)] max-[380px]:h-9 max-[380px]:w-9
              "
            >
              <User className="h-5 w-5" />
              {wishlist.length > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-2.5 w-2.5 items-center justify-center md:hidden">
                  <span className="absolute h-2.5 w-2.5 animate-ping rounded-full bg-[color-mix(in_srgb,var(--ed-orange)_40%,transparent)]" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-[var(--ed-orange)] ring-1 ring-[var(--ed-cream)]" />
                </span>
              )}
            </button>

            <div
              role="menu"
              className={`
                fixed inset-x-3 top-[96px]
                sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-3 sm:w-[340px]
                z-50 overflow-hidden
                border border-[var(--ed-brown)] bg-[var(--ed-cream)] text-[var(--ed-brown)]
                shadow-[0_24px_60px_rgba(58,26,11,0.18)]
                transition-all duration-300
                ${accountOpen ? "visible translate-y-0 opacity-100" : "pointer-events-none invisible translate-y-2 opacity-0"}
              `}
            >
              {user ? (
                <>
                  {/* ACCOUNT HEADER */}
                  <div className="ed-hair border-b px-5 py-5">
                    <div className="flex items-center gap-3">
                      <div className="ed-display flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-brown)] text-xl text-[var(--ed-cream)]">
                        {(user?.name?.charAt(0) || user?.email?.charAt(0) || "U").toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <p className="ed-eyebrow text-[var(--ed-orange)]">[ My account ]</p>
                        <p className="ed-display mt-1 truncate text-xl">
                          {user?.name || "Welcome back"}
                        </p>
                        {user?.email && (
                          <p className="ed-mono ed-muted mt-0.5 truncate text-[11px]">{user.email}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* MENU */}
                  <div className="p-2">
                    {[
                      { to: "/profile", label: "My Account", hint: "Profile, addresses & settings", Icon: User },
                      { to: "/orders", label: "My Orders", hint: "View and track your orders", Icon: Package, count: orderCount },
                      { to: "/wishlist", label: "Wishlist", hint: "Your saved items", Icon: Heart, count: wishlist.length },
                      { to: "/trackorder", label: "Track Order", hint: "Check your order status", Icon: Clock },
                    ].map(({ to, label, hint, Icon, count }) => (
                      <AccountLink key={to} to={to} label={label} hint={hint} Icon={Icon} count={count} onNavigate={closeAccount} />
                    ))}
                  </div>

                  {/* LOGOUT */}
                  <div className="ed-hair border-t p-3">
                    <button
                      type="button"
                      onClick={() => {
                        closeAccount();
                        logout();
                      }}
                      className="ed-btn-line w-full"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* GUEST HEADER */}
                  <div className="ed-hair border-b px-5 py-5">
                    <p className="ed-eyebrow text-[var(--ed-orange)]">[ Account ]</p>
                    <h3 className="ed-display mt-2 text-2xl">Welcome to ENDPOINT</h3>
                    <p className="ed-mono ed-muted mt-2 text-[12px] leading-5">
                      Sign in to access your account and a better shopping experience.
                    </p>
                  </div>

                  {/* GUEST MENU */}
                  <div className="p-2">
                    {[
                      { to: "/trackorder", label: "Track Order", hint: "Check your order status", Icon: Clock },
                      { to: "/wishlist", label: "Wishlist", hint: "Your saved items", Icon: Heart, count: wishlist.length },
                    ].map(({ to, label, hint, Icon, count }) => (
                      <AccountLink key={to} to={to} label={label} hint={hint} Icon={Icon} count={count} onNavigate={closeAccount} />
                    ))}
                  </div>

                  {/* LOGIN */}
                  <div className="ed-hair border-t p-3">
                    <Link to="/login" onClick={closeAccount} className="ed-btn w-full">
                      Sign in / Create account
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* CART */}
          <Link
            to="/cart"
            aria-label={`Bag${items.length ? `, ${items.length} items` : ""}`}
            className={`
              relative flex h-10 w-10 items-center justify-center rounded-full
              transition hover:bg-[var(--ed-sand)] max-[380px]:h-9 max-[380px]:w-9
              ${cartAnimate ? "animate-cartShake" : ""}
            `}
          >
            <ShoppingBag className="h-5 w-5" />

            {items.length > 0 && (
              <span
                className={`
                  absolute right-0 top-0
                  flex h-[18px] min-w-[18px] items-center justify-center
                  rounded-full bg-[var(--ed-orange)] px-1
                  text-[10px] font-bold text-white
                  ring-2 ring-[var(--ed-cream)]
                  transition-all duration-500
                  ${cartAnimate ? "animate-cartShake" : ""}
                `}
              >
                {items.length}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Blurs the page behind the open mega menu (header stays sharp) */}
      <div
        aria-hidden="true"
        className={`
          pointer-events-none fixed inset-x-0 top-[96px] z-[89] h-[calc(100vh-96px)]
          bg-[color-mix(in_srgb,var(--ed-brown)_14%,transparent)] backdrop-blur-[3px]
          transition-opacity duration-300 ease-out
          ${activeMenu === "men" ? "opacity-100" : "opacity-0"}
        `}
      />

      {/* GLOBAL MEGA MENU */}
      <MegaMenu
        open={activeMenu === "men"}
        categories={categories}
        hoverCat={hoverCat}
        setHoverCat={setHoverCat}
        onEnter={() => openMenu("men")}
        onLeave={closeMenu}
      />

      {/* MOBILE MENU */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 xl:hidden">
            {/* Backdrop */}
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            />

            {/* Drawer */}
            <motion.aside
              key="drawer"
              aria-label="Menu"
              data-lenis-prevent
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
              className="absolute left-0 top-0 flex h-[100dvh] w-[90vw] max-w-[440px] flex-col bg-[var(--ed-cream)] text-[var(--ed-brown)] shadow-2xl"
            >
              {/* Top bar */}
              <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
                <Link to="/" onClick={() => setMobileOpen(false)} aria-label="ENDPOINT home" className="block">
                  <Logo className="h-5 w-auto text-black" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 transition hover:border-black hover:bg-black hover:text-white active:scale-95"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <motion.div
                className="flex-1 space-y-7 overflow-y-auto px-5 py-6"
                initial="hide"
                animate="show"
                variants={{ hide: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.25 } } }}
              >
                {/* Greeting / account */}
                <motion.div variants={drawerItem}>
                  {user ? (
                    <Link
                      to="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 rounded-3xl bg-[#F4F2EE] p-3 transition hover:bg-[#ECE9E3]"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black text-lg font-black uppercase text-white">
                        {user.avatar ? (
                          <img src={user.avatar} alt="" className="h-full w-full object-cover" />
                        ) : (
                          (user.name || user.email || "?").charAt(0)
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                          Welcome back
                        </span>
                        <span className="block truncate text-base font-bold">{user.name || user.email}</span>
                      </span>
                      <ChevronRight className="h-5 w-5 text-neutral-500" />
                    </Link>
                  ) : (
                    <div className="rounded-3xl bg-[#F4F2EE] p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                        Welcome to ENDPOINT
                      </p>
                      <p className="mt-1 text-sm text-neutral-700">Sign in for orders, wishlist and faster checkout.</p>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Link
                          to="/login"
                          onClick={() => setMobileOpen(false)}
                          className="flex h-12 items-center justify-center rounded-full bg-black text-xs font-bold uppercase tracking-[0.15em] text-white transition hover:bg-neutral-700"
                        >
                          Log in
                        </Link>
                        <Link
                          to="/register"
                          onClick={() => setMobileOpen(false)}
                          className="flex h-12 items-center justify-center rounded-full border border-black text-xs font-bold uppercase tracking-[0.15em] transition hover:bg-black hover:text-white"
                        >
                          Sign up
                        </Link>
                      </div>
                    </div>
                  )}
                </motion.div>

                {/* Main navigation (big type) */}
                <motion.nav variants={drawerItem}>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-neutral-500">Shop</p>
                  <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
                    {navItems
                      .filter((item) => item.id !== "create-bundle")
                      .map((item, index) => {
                        const active =
                          item.url === "/"
                            ? location.pathname === "/"
                            : location.pathname.startsWith(item.url);

                        return (
                          <li key={item.id}>
                            <Link
                              to={item.url || "#"}
                              onClick={() => setMobileOpen(false)}
                              className="group flex items-center gap-4 py-3.5"
                            >
                              <span className="w-6 text-[11px] font-bold tabular-nums text-neutral-400">
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span
                                className={`font-display min-w-0 flex-1 text-[24px] font-black uppercase leading-none tracking-[-0.03em] min-[380px]:text-[30px] transition-transform duration-300 group-hover:translate-x-1 ${
                                  active ? "text-black" : "text-neutral-700"
                                }`}
                              >
                                {item.title}
                              </span>
                              {active ? (
                                <span className="h-2 w-2 rounded-full bg-black" />
                              ) : (
                                <ArrowRight className="h-5 w-5 text-neutral-300 transition group-hover:text-black" />
                              )}
                            </Link>
                          </li>
                        );
                      })}
                  </ul>
                </motion.nav>

                {/* Create bundle promo */}
                <motion.div variants={drawerItem}>
                  <Link
                    to="/build-your-look"
                    onClick={() => setMobileOpen(false)}
                    className="group relative block overflow-hidden rounded-3xl bg-black p-5 text-white"
                  >
                    <span className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125" />
                    <span className="absolute -bottom-10 right-10 h-24 w-24 rounded-full bg-white/5" />
                    <span className="relative inline-flex rounded-full bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-black">
                      New
                    </span>
                    <span className="font-display relative mt-3 block text-3xl font-black uppercase leading-none tracking-tight">
                      Create bundle
                    </span>
                    <span className="relative mt-2 flex items-center justify-between text-sm text-white/70">
                      Pick 2. Save 10%.
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition-transform group-hover:translate-x-1">
                        <ChevronRight className="h-5 w-5" />
                      </span>
                    </span>
                  </Link>
                </motion.div>

                {/* Categories */}
                {categories.length > 0 && (
                  <motion.div variants={drawerItem}>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-neutral-500">
                      Shop by category
                    </p>
                    <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 scrollbar-hide">
                      {categories.map((category) => (
                        <Link
                          key={category._id}
                          to={`/products?category=${category.slug}`}
                          onClick={() => setMobileOpen(false)}
                          className="relative h-32 w-[104px] shrink-0 overflow-hidden rounded-2xl bg-neutral-200"
                        >
                          {category.photo && (
                            <img
                              src={category.photo}
                              alt=""
                              loading="lazy"
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                          )}
                          <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                          <span className="absolute inset-x-2.5 bottom-2.5 line-clamp-2 text-[12px] font-bold uppercase leading-tight tracking-wide text-white">
                            {category.name}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Quick links */}
                <motion.div variants={drawerItem} className="grid grid-cols-2 gap-2">
                  {[
                    { to: "/wishlist", label: "Wishlist", Icon: Heart, count: wishlist.length },
                    { to: "/orders", label: "My Orders", Icon: Package },
                    { to: "/trackorder", label: "Track Order", Icon: Clock },
                    { to: user ? "/profile" : "/login", label: "Profile", Icon: User },
                  ].map(({ to, label, Icon, count }) => (
                    <Link
                      key={label}
                      to={to}
                      onClick={() => setMobileOpen(false)}
                      className="relative flex flex-col gap-3 rounded-3xl border border-neutral-200 p-4 transition hover:border-black"
                    >
                      <Icon className="h-5 w-5" />
                      <span className="text-xs font-bold uppercase tracking-[0.12em]">{label}</span>
                      {count > 0 && (
                        <span className="absolute right-3 top-3 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-black px-1 text-[10px] font-bold text-white">
                          {count}
                        </span>
                      )}
                    </Link>
                  ))}
                </motion.div>
              </motion.div>

              {/* Footer */}
              <div className="border-t border-neutral-200 px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-4">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-600">
                  <div className="flex gap-5">
                    <Link to="/contact" onClick={() => setMobileOpen(false)} className="hover:text-black">
                      Help
                    </Link>
                    <Link to="/about" onClick={() => setMobileOpen(false)} className="hover:text-black">
                      About
                    </Link>
                  </div>
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        logout();
                      }}
                      className="flex items-center gap-1.5 text-neutral-600 hover:text-black"
                    >
                      <LogOut className="h-4 w-4" />
                      Log out
                    </button>
                  )}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* SEARCH OVERLAY */}
      <div
        className={`
          absolute left-0 top-full z-[999] w-full
          overflow-hidden border-t border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] bg-[var(--ed-cream)] text-[var(--ed-brown)]
          transition-all duration-500 ease-out
          ${searchOpen
            ? "h-[calc(100dvh-92px)] opacity-100 md:h-[calc(100dvh-96px)]"
            : "pointer-events-none h-0 opacity-0"
          }
        `}
        data-lenis-prevent
      >
        {/* SEARCH BAR */}
        <div className="mx-auto flex h-[84px] max-w-[1500px] items-center gap-3 border-b border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] px-5 md:h-[104px] md:gap-5 md:px-10">
          <Search className="h-6 w-6 shrink-0 text-[var(--ed-orange)] md:h-7 md:w-7" />

          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            tabIndex={searchOpen ? 0 : -1}
            aria-label="Search products"
            placeholder="Search products, categories..."
            className="ed-display h-full min-w-0 flex-1 border-0 bg-transparent shadow-none text-[clamp(22px,3.8vw,52px)] text-[var(--ed-brown)] placeholder:text-[color-mix(in_srgb,var(--ed-brown)_30%,transparent)] focus:border-transparent focus:outline-none"
          />

          {/* RESET BUTTON */}
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
              className="ed-mono shrink-0 border border-[var(--ed-brown)] px-4 py-2 text-[11px] font-bold uppercase transition hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
            >
              Clear
            </button>
          )}

          {/* CLOSE SEARCH */}
          <button
            type="button"
            aria-label="Close search"
            tabIndex={searchOpen ? 0 : -1}
            onClick={closeSearch}
            className="flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white transition duration-300 hover:rotate-90 hover:bg-[var(--ed-brown)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="search-scroll h-[calc(100%-84px)] overflow-y-auto md:h-[calc(100%-104px)]">
          <div className="mx-auto max-w-[1500px] px-5 pb-32 pt-8 md:px-10 md:pt-10">
            {trimmedQuery.length < 2 && (
              <div>
                <p className="ed-eyebrow mb-4">
                  [ {categories.length ? "Popular categories" : "Start typing to search"} ]
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {categories.map((category) => (
                    <Link
                      key={category._id}
                      to={`/products?category=${category.slug}`}
                      onClick={handleSearchResult}
                      className="ed-mono inline-flex h-12 items-center border border-[var(--ed-brown)] px-6 text-[12px] font-bold uppercase transition hover:bg-[var(--ed-brown)] hover:text-[var(--ed-cream)]"
                    >
                      {category.name}
                    </Link>
                  ))}
                  <Link
                    to="/products?onSale=true"
                    onClick={handleSearchResult}
                    className="ed-mono ed-cut-tr inline-flex h-12 items-center bg-[var(--ed-orange)] px-7 text-[12px] font-bold uppercase text-white transition hover:bg-[var(--ed-brown)]"
                  >
                    Sale
                  </Link>
                </div>
              </div>
            )}

            {loading && results.length === 0 && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="ed-cut-tr aspect-[3/4] bg-[var(--ed-sand)]" />
                    <div className="mt-4 h-3.5 w-3/4 bg-[var(--ed-sand)]" />
                    <div className="mt-2 h-3.5 w-1/3 bg-[var(--ed-sand)]" />
                  </div>
                ))}
              </div>
            )}

            {trimmedQuery.length >= 2 && !loading && results.length === 0 && (
              <div className="py-10 text-center md:py-16">
                <p className="ed-display text-[clamp(36px,6vw,84px)]">
                  No results
                </p>
                <p className="ed-mono ed-muted mx-auto mt-4 max-w-md text-[12px] leading-[1.8]">
                  Nothing matched “{trimmedQuery}”. Try another word or browse a category.
                </p>
                <Link
                  to="/products"
                  onClick={handleSearchResult}
                  className="ed-btn mt-7"
                >
                  Browse all products
                </Link>
              </div>
            )}

            {/* RESULTS */}
            {results.length > 0 && (
              <div>
                <div className="mb-8 flex items-end justify-between gap-4">
                  <h3 className="ed-display text-[clamp(30px,4vw,60px)]">
                    Products
                  </h3>

                  <Link
                    to={`/search?q=${encodeURIComponent(query)}`}
                    onClick={() => setSearchOpen(false)}
                    className="group ed-mono flex items-center gap-3 text-[12px] font-bold uppercase"
                  >
                    View all
                    <span className="flex h-7 w-7 items-center justify-center bg-[var(--ed-orange)] text-white transition-transform duration-500 group-hover:rotate-45">
                      <ArrowRight className="h-3.5 w-3.5 -rotate-45" />
                    </span>
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-5">
                  {results.map((p) => (
                    <SearchCard
                      key={p.publicId || p._id}
                      p={p}
                      onNavigate={() => setSearchOpen(false)}
                      onQuickView={() => setQuickViewProduct(p)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Portal: the header's backdrop-blur makes it the containing block for position:fixed children, which
            would squash and clip the modal inside the header box. */}
        {quickViewProduct &&
          createPortal(
            <QuickViewModal
              product={quickViewProduct}
              onClose={() =>
                setQuickViewProduct(null)
              }
            />,
            document.body
          )}
      </div>
    </header>
  );
}

const drawerItem = {
  hide: { opacity: 0, x: -24 },
  show: { opacity: 1, x: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } },
};

// One search result. The stock maths is the same as before.
function SearchCard({ p, onNavigate, onQuickView }) {
  const inventory = p.inventory || {};

  const stockEntries = Object.entries(inventory.stock || inventory);

  const totalStock = stockEntries.reduce(
    (total, [, qty]) => total + Math.max(0, Number(qty) || 0),
    0
  );

  const isTracked = true;

  const reserved = Number(inventory.reserved || 0);

  const availableStock = Math.max(0, totalStock - reserved);

  const isOutOfStock = isTracked && availableStock <= 0;

  const isLowStock = isTracked && availableStock > 0 && availableStock <= 3;

  const salePrice = Number(p.price) || 0;
  // Real compare-at price only (no made-up "30% off").
  const originalPrice = Number(p.oldPrice) > salePrice ? Number(p.oldPrice) : null;
  const percentOff = originalPrice
    ? Math.round(((originalPrice - salePrice) / originalPrice) * 100)
    : 0;

  return (
    <Link
      to={`/product/${p.publicId}`}
      onClick={onNavigate}
      className="group relative flex flex-col"
    >
      {/* IMAGE */}
      <div className="ed-cut-tr relative isolate aspect-[3/4] overflow-hidden bg-[var(--ed-tan)]">
        <img
          src={p.images?.[0] || p.mainImage || "/placeholder.png"}
          alt={p.title || "Product"}
          loading="lazy"
          className={`ed-tint h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05] ${
            isOutOfStock ? "opacity-60 grayscale-[20%]" : ""
          }`}
          onError={(e) => {
            e.currentTarget.src = "/placeholder.png";
          }}
        />

        {/* SALE */}
        {p.onSale && !isOutOfStock && (
          <span className="ed-mono absolute left-3 top-3 bg-[var(--ed-orange)] px-2.5 py-1 text-[10px] font-bold uppercase text-white">
            Sale
          </span>
        )}

        {/* OUT OF STOCK */}
        {isOutOfStock && (
          <div className="absolute inset-x-0 bottom-0 bg-[var(--ed-brown)] px-3 py-3 text-center">
            <span className="ed-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ed-cream)]">Out of stock</span>
          </div>
        )}

        {/* QUICK VIEW */}
        {!isOutOfStock && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 transition-all duration-500 [@media(hover:hover)]:translate-y-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView();
              }}
              className="ed-btn-dark h-10 whitespace-nowrap px-5 text-[11px]"
            >
              Quick view
            </button>
          </div>
        )}
      </div>

      {/* INFO */}
      <div className="mt-4 space-y-1.5">
        <h4 className="ed-display line-clamp-1 text-[clamp(16px,1.4vw,20px)] leading-[1.05] transition-colors duration-300 group-hover:text-[var(--ed-orange)]">{p.title}</h4>

        {p.category?.name && (
          <p className="ed-eyebrow ed-muted text-[10px]">
            {p.category.name}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="ed-mono text-[13px] font-bold">₹ {salePrice.toLocaleString("en-IN")}</span>

          {originalPrice && (
            <span className="ed-mono ed-muted text-[11px] line-through">
              ₹ {originalPrice.toLocaleString("en-IN")}
            </span>
          )}

          {percentOff > 0 && (
            <span className="ed-mono bg-[var(--ed-orange)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{percentOff}% off</span>
          )}
        </div>

        {/* INVENTORY */}
        {!isOutOfStock && isTracked && (
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 rounded-full ${isLowStock ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-brown)]"}`} />
            <span
              className={`ed-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                isLowStock ? "text-[var(--ed-orange)]" : "ed-muted"
              }`}
            >
              {isLowStock ? `Only ${availableStock} available` : "In stock"}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
