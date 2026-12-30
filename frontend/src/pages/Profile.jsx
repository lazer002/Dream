// src/pages/Profile.jsx
//
// Customer account page. Editorial look: big condensed name, a sticky side rail (tabs on phones) with an orange
// sliding marker, animated tab switching. The four tabs live in src/components/profile/; their data loading and actions are unchanged.

import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Heart, LogOut, Mail, MapPin, Package, Phone, ShieldCheck, User, X } from "lucide-react";

import { useAuth } from "../state/AuthContext.jsx";
import { SplitHeading } from "@/components/home/Reveal";
import OrdersTab from "@/components/profile/OrdersTab";
import WishlistTab from "@/components/profile/WishlistTab";
import AddressesTab from "@/components/profile/AddressesTab";
import AccountTab from "@/components/profile/AccountTab";
import { EASE, Modal, closeBtnClass, formatShortDate, getAvatar, rise, useIsDesktop } from "@/components/profile/shared";

const TABS = [
  { id: "orders", label: "Orders & Returns", icon: Package },
  { id: "wishlist", label: "My Wishlist", icon: Heart },
  { id: "addresses", label: "Saved Addresses", icon: MapPin },
  { id: "account", label: "Account Settings", icon: User },
];

export default function Profile() {
  const { user, logout, setUser, loading, authStatus } = useAuth();

  const [activeTab, setActiveTab] = useState("orders");

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const isDesktop = useIsDesktop();

  // On phones the tab bar scrolls sideways: keep the active tab in view.
  const tabBar = useRef(null);
  useEffect(() => {
    tabBar.current?.querySelector('[aria-current="page"]')?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeTab, isDesktop]);

  if (loading || authStatus === "loading") {
    return (
      <div className="min-h-screen">
        <div className="mx-auto max-w-[1500px] px-5 py-10 md:px-10">
          <div className="animate-pulse">
            <div className="mb-4 h-3 w-24 bg-[var(--ed-sand)]" />
            <div className="mb-10 h-16 w-72 bg-[var(--ed-sand)]" />
            <div className="grid gap-10 lg:grid-cols-[280px_minmax(0,1fr)]">
              <div className="h-64 bg-[var(--ed-sand)]" />
              <div className="h-[420px] bg-[var(--ed-sand)]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (authStatus === "unauthenticated" || !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="ed-mono min-h-screen text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1500px] px-5 pb-24 pt-8 md:px-10 md:pt-12">
        {/* =================================================
            PROFILE HEADER
        ================================================= */}

        <header className="ed-hair mb-8 flex flex-col gap-6 border-b pb-8 md:mb-12 md:pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-center">
            <motion.div {...rise(0)} className="relative shrink-0 self-start sm:self-auto">
              <img
                src={getAvatar(user)}
                alt={user.name || "User"}
                onError={(event) => {
                  // Only fall back once (avoids an error loop if the fallback fails too).
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    user?.name || "User"
                  )}&background=3a1a0b&color=f6f2ea&size=256`;
                }}
                className="ed-cut-br h-24 w-24 bg-[var(--ed-tan)] object-cover sm:h-28 sm:w-28"
              />

              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ed-orange)] text-white">
                <Check size={13} />
              </span>
            </motion.div>

            <div className="min-w-0">
              <motion.p {...rise(1)} className="ed-eyebrow mb-3 text-[var(--ed-orange)]">
                [ ACCOUNT ]
              </motion.p>

              <SplitHeading
                as="h1"
                lines={[user.name || "My Account"]}
                className="ed-display text-[clamp(40px,7vw,110px)] text-[var(--ed-brown)]"
              />

              <motion.div
                {...rise(3)}
                className="ed-muted mt-4 flex flex-col gap-2 text-[12px] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5"
              >
                <span className="flex min-w-0 items-center gap-2 break-all">
                  <Mail size={14} className="shrink-0" />
                  {user.email}
                </span>

                {user.phone && (
                  <span className="flex items-center gap-2">
                    <Phone size={14} />
                    {user.phone}
                  </span>
                )}

                {user.isVerified && (
                  <span className="inline-flex items-center gap-1 bg-[var(--ed-brown)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.04em] text-[var(--ed-cream)]">
                    <ShieldCheck size={12} />
                    Verified
                  </span>
                )}

                <span className="text-[11px] uppercase">Member since {formatShortDate(user.createdAt)}</span>
              </motion.div>
            </div>
          </div>

          <motion.button
            {...rise(4)}
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="ed-btn-line h-11 shrink-0 gap-2 self-start px-6 hover:!border-[#C42A1F] hover:!bg-transparent hover:!text-[#C42A1F] lg:self-auto"
          >
            <LogOut size={16} />
            Sign out
          </motion.button>
        </header>

        {/* =================================================
            NAV + CONTENT
            (the side-rail cell must stretch to the full height of the content, otherwise it has no room to stay pinned)
        ================================================= */}

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <aside className="min-w-0 lg:self-stretch">
            {isDesktop ? (
              <nav
                aria-label="Account sections"
                className="ed-hair border-y lg:sticky lg:top-[112px] lg:max-h-[calc(100svh-132px)] lg:overflow-y-auto"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;

                  return (
                    <button
                      type="button"
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      aria-current={active ? "page" : undefined}
                      className={`ed-hair relative flex h-14 w-full items-center gap-3 border-b px-5 text-left text-[12px] font-bold uppercase tracking-[0.02em] transition-colors last:border-b-0 ${
                        active ? "text-[var(--ed-brown)]" : "ed-muted hover:text-[var(--ed-orange)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="profile-tab-rail"
                          className="absolute inset-0 bg-[var(--ed-sand)]"
                          transition={{ duration: 0.4, ease: EASE }}
                        />
                      )}

                      {active && (
                        <motion.span
                          layoutId="profile-tab-rail-mark"
                          className="absolute inset-y-0 left-0 w-1 bg-[var(--ed-orange)]"
                          transition={{ duration: 0.4, ease: EASE }}
                        />
                      )}

                      <Icon size={16} className="relative shrink-0" />
                      <span className="relative">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            ) : (
              <nav
                aria-label="Account sections"
                className="ed-hair sticky top-[92px] z-20 -mx-5 border-b bg-[color-mix(in_srgb,var(--ed-cream)_95%,transparent)] px-5 backdrop-blur md:-mx-10 md:px-10"
              >
                <div ref={tabBar} className="flex gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;

                    return (
                      <button
                        type="button"
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex h-12 shrink-0 items-center gap-2 text-[11px] font-bold uppercase tracking-[0.02em] transition-colors ${
                          active ? "text-[var(--ed-brown)]" : "ed-muted"
                        }`}
                      >
                        <Icon size={14} className="shrink-0" />
                        <span className="whitespace-nowrap">{tab.label}</span>

                        {active && (
                          <motion.span
                            layoutId="profile-tab-bar"
                            className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--ed-orange)]"
                            transition={{ duration: 0.4, ease: EASE }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}
          </aside>

          <section className="min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                {activeTab === "orders" && <OrdersTab />}

                {activeTab === "wishlist" && <WishlistTab />}

                {activeTab === "addresses" && <AddressesTab />}

                {activeTab === "account" && <AccountTab user={user} setUser={setUser} />}
              </motion.div>
            </AnimatePresence>
          </section>
        </div>
      </div>

      {/* =================================================
          LOGOUT MODAL
      ================================================= */}

      {showLogoutConfirm && (
        <Modal onClose={() => setShowLogoutConfirm(false)} className="max-w-md">
          <div className="p-7 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-12 w-12 items-center justify-center bg-[var(--ed-brown)] text-[var(--ed-cream)]">
                <LogOut size={20} />
              </div>

              <button type="button" onClick={() => setShowLogoutConfirm(false)} aria-label="Close" className={closeBtnClass}>
                <X size={16} />
              </button>
            </div>

            <h3 className="ed-display mt-5 text-[clamp(32px,4vw,44px)]">Sign out?</h3>

            <p className="ed-muted mt-3 text-[12px] leading-[1.7]">
              You will be signed out of this device. Your account data and orders will remain safe.
            </p>

            <div className="mt-7 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setShowLogoutConfirm(false)} className="ed-btn-line px-4">
                Cancel
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logout();
                }}
                className="ed-btn-dark px-4"
              >
                Sign out
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
