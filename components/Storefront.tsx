"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRightIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
  TelegramLogoIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react";
import { BrandMark } from "@/components/BrandMark";
import { CustomerGuideSection } from "@/components/CustomerGuideSection";
import { FloatingWidgets } from "@/components/FloatingWidgets";
import { LatestCompletedOrders } from "@/components/LatestCompletedOrders";
import { MobileAppHome } from "@/components/MobileAppHome";
import { Navbar } from "@/components/Navbar";
import { NotFoundView } from "@/components/NotFoundView";
import { OrderModal } from "@/components/OrderModal";
import { OrderTracker } from "@/components/OrderTracker";
import { OrderTrackingToast } from "@/components/OrderTrackingToast";
import { PromotionsShowcase } from "@/components/PromotionsShowcase";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import {
  getActiveSocialLinks,
  normalizeTelegramHref,
  SocialLinksBar,
} from "@/components/SocialLinksBar";
import { StatusBadge } from "@/components/StatusBadge";
import { GameCardsStrip, TopUpShelfGrid } from "@/components/TopUpShelfGrid";
import { useStore } from "@/components/StoreProvider";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import { sortCategoriesForDisplay } from "@/lib/promotions";
import {
  formatNpr,
  formatRelativeTime,
} from "@/lib/storage";
import type { Order, TopUpPackage } from "@/lib/types";

export function Storefront() {
  const {
    nowMs,
    packages,
    categories,
    promotions,
    orders,
    myOrderIds,
    settings,
  } = useStore();
  const [checkoutState, setCheckoutState] = useState<{
    pkg: TopUpPackage;
    openPriceList: boolean;
  } | null>(null);
  const modalHistoryActiveRef = useRef(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [topupViewMode, setTopupViewMode] = useState<"games" | "shelves">(
    "games"
  );
  const [showcaseSearch, setShowcaseSearch] = useState("");
  const [trackedOrderId, setTrackedOrderId] = useState<string>("");

  const availablePackages = useMemo(
    () => packages.filter((p) => p.inStock),
    [packages]
  );

  // Close OrderModal cleanly on Android / PWA hardware Back button
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as { kmModal?: boolean } | null;
      if (modalHistoryActiveRef.current && !state?.kmModal) {
        modalHistoryActiveRef.current = false;
        setCheckoutState(null);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openCheckoutModal = useCallback(
    (next: { pkg: TopUpPackage; openPriceList: boolean }) => {
      if (typeof window !== "undefined" && !modalHistoryActiveRef.current) {
        window.history.pushState(
          { ...(window.history.state || {}), kmModal: true },
          ""
        );
        modalHistoryActiveRef.current = true;
      }
      setCheckoutState(next);
    },
    []
  );

  const closeCheckoutModal = useCallback(() => {
    setCheckoutState(null);
    if (typeof window !== "undefined" && modalHistoryActiveRef.current) {
      modalHistoryActiveRef.current = false;
      window.history.back();
    }
  }, []);

  const openProductCheckout = (pkg: TopUpPackage) => {
    openCheckoutModal({ pkg, openPriceList: false });
  };

  const openGamePriceList = (categoryId: string) => {
    const firstInCat =
      availablePackages.find((p) => p.category === categoryId) ||
      availablePackages[0];
    if (firstInCat) {
      openCheckoutModal({ pkg: firstInCat, openPriceList: true });
    }
  };

  const orderedCategories = useMemo(
    () => sortCategoriesForDisplay(categories),
    [categories]
  );

  const activeCategories = useMemo(
    () =>
      orderedCategories.filter((cat) =>
        availablePackages.some((p) => p.category === cat.id)
      ),
    [orderedCategories, availablePackages]
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const visiblePackages = useMemo(() => {
    const q = showcaseSearch.trim().toLowerCase();
    return availablePackages.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const catName = (categoryMap.get(p.category) || "").toLowerCase();
      return p.name.toLowerCase().includes(q) || catName.includes(q);
    });
  }, [availablePackages, selectedCategory, showcaseSearch, categoryMap]);

  const quickPackages = useMemo(
    () => availablePackages.slice(0, 4),
    [availablePackages]
  );

  const myOrders: Order[] = useMemo(
    () =>
      myOrderIds
        .map((id) => orders.find((o) => o.id === id))
        .filter((o): o is Order => Boolean(o)),
    [myOrderIds, orders]
  );

  const myLatestOrder: Order | undefined = myOrders[0];

  const handleOrderCreated = (order: Order) => {
    setTrackedOrderId(order.id);
  };

  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, "");
  const phoneHref = `tel:${settings.phoneNumber.replace(/[^\d+]/g, "")}`;
  const isCompact = settings.theme.density === "compact";
  const layout = settings.theme.homepageLayout || "topup-grid";
  const useMobileApp = settings.theme.mobileAppMode !== false;

  const heroTitle = settings.heroTitle?.trim() || settings.brandName;
  const heroSubtitle =
    settings.heroSubtitle?.trim() ||
    "Direct game currency, passes, and digital subscriptions in NPR with Fonepay QR verification.";
  const heroPrimaryCta = settings.heroPrimaryCta?.trim() || "Browse products";
  const heroSecondaryCta = settings.heroSecondaryCta?.trim() || "Track order";
  const heroImageSrc = resolveCmsMediaUrl(
    settings.heroImageUrl?.trim() || "/images/hero-freefire.webp"
  );
  const footerTagline =
    settings.footerTagline?.trim() || "Manual Fonepay verification.";

  const activeSocialUrls = useMemo(
    () => getActiveSocialLinks(settings, true).map((item) => item.href),
    [settings]
  );

  const jsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "Store",
      name: settings.brandName,
      description: heroSubtitle,
      logo: "/api/cms/icon?size=512",
      image: "/api/cms/og",
      priceRange: "NPR",
      areaServed: "NP",
      ...(activeSocialUrls.length > 0 ? { sameAs: activeSocialUrls } : {}),
    }),
    [settings.brandName, heroSubtitle, activeSocialUrls]
  );

  if (settings.siteKillSwitch) {
    return <NotFoundView isKillSwitch />;
  }

  // Homepage 3 ("app"): Full App Interface across desktop & mobile
  if (layout === "app") {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <MobileAppHome
          fullViewport
          onSelectPackage={openProductCheckout}
          onOpenGamePriceList={openGamePriceList}
          trackedOrderId={trackedOrderId}
          onSelectOrderId={setTrackedOrderId}
        />
        {checkoutState && (
          <OrderModal
            key={`${checkoutState.pkg.id}-${checkoutState.openPriceList ? "pl" : "direct"}`}
            selectedPackage={checkoutState.pkg}
            initialShowPriceList={checkoutState.openPriceList}
            onClose={closeCheckoutModal}
            onOrderCreated={handleOrderCreated}
          />
        )}
      </>
    );
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Mobile App-Like Interface (< 768px) when mobileAppMode is enabled */}
      {useMobileApp && (
        <div className="md:hidden">
          <MobileAppHome
            onSelectPackage={openProductCheckout}
            onOpenGamePriceList={openGamePriceList}
            trackedOrderId={trackedOrderId}
            onSelectOrderId={setTrackedOrderId}
          />
        </div>
      )}

      {/* Desktop Homepage (Classic Split OR Game Store Showcase) */}
      <div
        className={`${useMobileApp ? "hidden md:flex" : "flex"
          } min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]`}
      >
        <Navbar onSelectOrderTrack={(id) => setTrackedOrderId(id)} />

        {/* Floating Order Tracking Toast (bottom-right on desktop, top-middle on mobile; auto-hides after 10 mins) */}
        <OrderTrackingToast
          order={myLatestOrder}
          nowMs={nowMs}
          onTrack={(id) => {
            setTrackedOrderId(id);
            document
              .getElementById("track")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
        />

        <main className="flex-1">
          {/* ==================== HOMEPAGE 0: TOP-UP GRID (REFERENCE STOREFRONT) ==================== */}
          {layout === "topup-grid" && (
            <>
              <PromotionsShowcase
                promotions={promotions}
                nowMs={nowMs}
                brandName={settings.brandName}
                onSelectCategory={openGamePriceList}
                className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8"
              />

              <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:px-8">
                <PwaInstallButton brandName={settings.brandName} />
              </div>

              <section id="products" className="scroll-mt-20 py-8">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6">
                  {/* Compact Store Search, View Mode & Category Filter Row */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory("all");
                          setTopupViewMode("games");
                        }}
                        className={`h-9 theme-control border px-3.5 text-xs font-medium transition-colors ${
                          selectedCategory === "all" &&
                          topupViewMode === "games" &&
                          !showcaseSearch.trim()
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        All Games ({activeCategories.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory("all");
                          setTopupViewMode("shelves");
                        }}
                        className={`h-9 theme-control border px-3.5 text-xs font-medium transition-colors ${
                          selectedCategory === "all" &&
                          topupViewMode === "shelves"
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        All Packages ({availablePackages.length})
                      </button>
                      {activeCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => openGamePriceList(cat.id)}
                          className="h-9 theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/60 hover:text-[var(--text-primary)]"
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full lg:w-64 shrink-0">
                      <MagnifyingGlassIcon
                        size={15}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                      />
                      <input
                        type="text"
                        value={showcaseSearch}
                        onChange={(e) => setShowcaseSearch(e.target.value)}
                        placeholder="Search games or packages"
                        className="w-full h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] pl-9 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Clickable Game Cards (default) or Individual Package Shelves (when searching / browsing all) */}
                  <TopUpShelfGrid
                    packages={visiblePackages}
                    categories={categories}
                    selectedCategory={selectedCategory}
                    onSelectCategory={setSelectedCategory}
                    onSelectPackage={openProductCheckout}
                    onOpenGamePriceList={openGamePriceList}
                    viewMode={
                      showcaseSearch.trim() || selectedCategory !== "all"
                        ? "shelves"
                        : topupViewMode
                    }
                    onChangeViewMode={setTopupViewMode}
                  />
                </div>
              </section>

              <OrderTracker
                externalOrderId={trackedOrderId}
                onSelectOrderId={setTrackedOrderId}
              />

              {/* Your Recent Orders (only shown for orders placed on this device) */}
              {myOrders.length > 0 && (
                <section id="recent-orders" className="scroll-mt-20 pb-12">
                  <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                    <div className="overflow-hidden theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                      <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="h-4 w-1 rounded-full bg-[var(--accent)]" />
                          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                            Your Orders
                          </h2>
                        </div>
                        <span className="text-xs text-[var(--text-muted)]">
                          Saved on this device
                        </span>
                      </div>
                      <div className="divide-y divide-[var(--border-hairline)]">
                        {myOrders.slice(0, 5).map((order) => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => {
                              setTrackedOrderId(order.id);
                              document
                                .getElementById("track")
                                ?.scrollIntoView({ behavior: "smooth" });
                            }}
                            className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left transition-colors hover:bg-[var(--bg-raised)]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                                  {order.packageName}
                                </span>
                                <span className="font-mono text-xs text-[var(--accent-ink)] tabular-nums">
                                  {order.id}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                                <span className="font-mono font-medium text-[var(--price-accent)] tabular-nums">
                                  {formatNpr(order.amountNpr)}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="hidden sm:inline font-mono text-xs text-[var(--text-muted)]">
                                {formatRelativeTime(order.updatedAt, nowMs)}
                              </span>
                              <StatusBadge status={order.status} compact />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}

          {/* ==================== HOMEPAGE 1: CLASSIC SPLIT ==================== */}
          {layout === "classic" && (
            <>
              <section className="relative overflow-hidden border-b border-[var(--border-hairline)]">
                <div className="pointer-events-none absolute inset-0">
                  <img
                    src={heroImageSrc}
                    alt={`${settings.brandName} banner`}
                    className={`h-full w-full object-cover object-right ${settings.theme.mode === "light"
                        ? "opacity-10"
                        : "opacity-35"
                      }`}
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, var(--bg-page) 30%, color-mix(in srgb, var(--bg-page) 84%, transparent) 65%, color-mix(in srgb, var(--bg-page) 45%, transparent) 100%)",
                    }}
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(180deg, transparent 50%, var(--bg-page) 100%)",
                    }}
                  />
                </div>

                <div className="relative z-10 mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center"
                  >
                    <div className="lg:col-span-7">
                      <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-[-0.025em] leading-[1.06] text-[var(--text-primary)] max-w-xl">
                        {heroTitle}
                      </h1>

                      <p className="mt-5 max-w-md text-base sm:text-lg leading-relaxed text-[var(--text-secondary)]">
                        {heroSubtitle}
                      </p>

                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        <a
                          href="#products"
                          className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap theme-control bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
                        >
                          {heroPrimaryCta}
                          <ArrowRightIcon size={15} />
                        </a>
                        <a
                          href="#track"
                          className="inline-flex h-11 items-center justify-center whitespace-nowrap theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] active:scale-[0.98]"
                        >
                          {heroSecondaryCta}
                        </a>
                      </div>
                    </div>

                    <div className="lg:col-span-5">
                      <div className="theme-card border border-[var(--border-strong)] bg-[var(--bg-card)]/95 p-4 backdrop-blur-sm">
                        <div className="flex items-center justify-between px-2 pb-3 border-b border-[var(--border-hairline)]">
                          <span className="text-sm font-medium text-[var(--text-primary)]">
                            Quick top-up
                          </span>
                          <span className="font-mono text-xs text-[var(--text-muted)]">
                            UID only
                          </span>
                        </div>

                        <div className="mt-2 divide-y divide-[var(--border-hairline)]">
                          {quickPackages.map((pkg) => (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => openProductCheckout(pkg)}
                              className="group flex w-full items-center justify-between gap-3 theme-control px-2 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--bg-raised)]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={resolveCmsMediaUrl(pkg.image)}
                                  alt={pkg.name}
                                  width={40}
                                  height={40}
                                  className="h-10 w-10 shrink-0 theme-control object-cover border border-[var(--border-hairline)]"
                                />
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                    {pkg.name}
                                  </p>
                                  <p className="text-xs text-[var(--text-muted)]">
                                    {pkg.deliveryTime}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
                                  {formatNpr(pkg.priceNpr)}
                                </span>
                                <ArrowRightIcon
                                  size={14}
                                  className="text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)]"
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </div>
              </section>

              {/* Dynamic Homepage Promotions (renders only when active promotions exist) */}
              <PromotionsShowcase
                promotions={promotions}
                nowMs={nowMs}
                brandName={settings.brandName}
                onSelectCategory={openGamePriceList}
                className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:px-8"
              />

              {/* Products Grid */}
              <section id="products" className="scroll-mt-20 py-14">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
                  <GameCardsStrip
                    packages={availablePackages}
                    categories={categories}
                    onOpenGamePriceList={openGamePriceList}
                  />

                  <div>
                  <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
                    <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                      Products
                    </h2>
                    <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {visiblePackages.length} items · NPR
                    </span>
                  </div>

                  {activeCategories.length > 1 && (
                    <div className="mb-6 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory("all")}
                        className={`h-9 theme-control border px-3.5 text-xs font-medium transition-colors ${selectedCategory === "all"
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                      >
                        All
                      </button>
                      {activeCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategory(cat.id)}
                          className={`h-9 theme-control border px-3.5 text-xs font-medium transition-colors ${selectedCategory === cat.id
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-2 md:grid-cols-3 ${isCompact ? "gap-3" : "gap-4 sm:gap-5"
                      }`}
                  >
                    {visiblePackages.map((pkg) => (
                      <div
                        key={pkg.id}
                        className={`group flex flex-col theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] transition-colors duration-150 hover:border-[var(--border-strong)] ${isCompact ? "p-2.5 sm:p-3" : "p-3 sm:p-4"
                          }`}
                      >
                        <div className="relative overflow-hidden theme-inner bg-[var(--bg-deep)] aspect-square flex items-center justify-center border border-[var(--border-hairline)]">
                          <img
                            src={resolveCmsMediaUrl(pkg.image)}
                            alt={pkg.name}
                            width={180}
                            height={175}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="mt-4 flex flex-1 flex-col justify-between px-1">
                          <div>
                            <h3 className="text-base font-medium text-[var(--text-primary)]">
                              {pkg.name}
                            </h3>
                            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                              {pkg.deliveryTime}
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                            <span className="font-mono text-base sm:text-lg font-medium text-[var(--text-primary)] tabular-nums">
                              {formatNpr(pkg.priceNpr)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openProductCheckout(pkg)}
                              className="inline-flex h-9 items-center justify-center theme-control bg-[var(--accent)] px-3.5 text-xs sm:text-sm font-medium text-white transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
                            >
                              Buy
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  </div>
                </div>
              </section>

              {/* How It Works */}
              <section className="border-y border-[var(--border-hairline)] bg-[var(--bg-deep)] py-14">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                  <h2 className="text-xl font-medium tracking-[-0.015em] text-[var(--text-primary)]">
                    How it works
                  </h2>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                    {[
                      {
                        num: "01",
                        title: "Choose a product",
                        body: "Pick your game top-up or subscription and enter your Player ID, name, and WhatsApp number.",
                      },
                      {
                        num: "02",
                        title: "Pay via Fonepay QR",
                        body: "Scan the QR using eSewa, Khalti, or mobile banking and copy your transaction reference.",
                      },
                      {
                        num: "03",
                        title: "Submit receipt and track",
                        body: "Attach your payment screenshot to get an Order ID and follow status from pending to completed.",
                      },
                    ].map((step) => (
                      <div
                        key={step.num}
                        className="border-t border-[var(--border-hairline)] pt-4"
                      >
                        <span className="font-mono text-xs text-[var(--accent-ink)] tabular-nums">
                          {step.num}
                        </span>
                        <h3 className="mt-2 text-base font-medium text-[var(--text-primary)]">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                          {step.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <OrderTracker
                externalOrderId={trackedOrderId}
                onSelectOrderId={setTrackedOrderId}
              />

              {/* Your Orders (this device only) */}
              {myOrders.length > 0 && (
                <section id="recent-orders" className="scroll-mt-20 pb-16">
                  <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                    <div className="overflow-hidden theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                      <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4 sm:px-6">
                        <div className="flex items-center gap-2.5">
                          <span className="h-2 w-2 rounded-full bg-[#4cc38a]" />
                          <h2 className="text-base font-medium text-[var(--text-primary)]">
                            Your orders
                          </h2>
                        </div>
                        <span className="text-xs text-[var(--text-muted)]">
                          Saved on this device
                        </span>
                      </div>

                      <div className="divide-y divide-[var(--border-hairline)]">
                        {myOrders.slice(0, 6).map((order) => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => {
                              setTrackedOrderId(order.id);
                              document
                                .getElementById("track")
                                ?.scrollIntoView({ behavior: "smooth" });
                            }}
                            className="flex w-full items-center justify-between gap-4 px-5 py-3.5 sm:px-6 text-left transition-colors duration-150 hover:bg-[var(--bg-raised)]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                                  {order.packageName}
                                </span>
                                <span className="font-mono text-xs text-[var(--accent-ink)] tabular-nums">
                                  {order.id}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                                <span className="font-mono tabular-nums">
                                  {formatNpr(order.amountNpr)}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className="hidden sm:inline font-mono text-xs text-[var(--text-muted)]">
                                {formatRelativeTime(order.updatedAt, nowMs)}
                              </span>
                              <StatusBadge status={order.status} compact />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}

          {/* ==================== HOMEPAGE 2: GAME STORE SHOWCASE ==================== */}
          {layout === "showcase" && (
            <>
              {/* Compact Storefront Banner + Search */}
              <section className="pt-8 pb-6">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                  <div className="relative overflow-hidden theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 lg:p-8">
                    <img
                      src={heroImageSrc}
                      alt={`${settings.brandName} storefront showcase`}
                      className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-right ${settings.theme.mode === "light"
                          ? "opacity-10"
                          : "opacity-35"
                        }`}
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(90deg, var(--bg-card) 35%, color-mix(in srgb, var(--bg-card) 72%, transparent) 100%)",
                      }}
                    />

                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                      <div className="max-w-xl">
                        <h1 className="text-3xl lg:text-4xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                          {heroTitle}
                        </h1>
                        <p className="mt-2 text-sm text-[var(--text-secondary)]">
                          {heroSubtitle}
                        </p>
                      </div>

                      <div className="relative w-full lg:w-80 shrink-0">
                        <MagnifyingGlassIcon
                          size={16}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                        />
                        <input
                          type="text"
                          value={showcaseSearch}
                          onChange={(e) => setShowcaseSearch(e.target.value)}
                          placeholder="Search products or games"
                          className="w-full h-11 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)]/90 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Dynamic Homepage Promotions */}
              <PromotionsShowcase
                promotions={promotions}
                nowMs={nowMs}
                brandName={settings.brandName}
                onSelectCategory={openGamePriceList}
                className="mx-auto max-w-6xl px-4 pb-4 sm:px-6 lg:px-8"
              />

              {/* Category Shelf + 4-Column Store Catalog Above the Fold */}
              <section id="products" className="scroll-mt-20 py-6">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6">
                  {!showcaseSearch.trim() && (
                    <GameCardsStrip
                      packages={availablePackages}
                      categories={categories}
                      onOpenGamePriceList={openGamePriceList}
                    />
                  )}

                  {activeCategories.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory("all")}
                        className={`h-9 theme-control border px-3.5 text-xs font-medium ${selectedCategory === "all"
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                          }`}
                      >
                        All ({availablePackages.length})
                      </button>
                      {activeCategories.map((cat) => {
                        const count = availablePackages.filter(
                          (p) => p.category === cat.id
                        ).length;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`h-9 theme-control border px-3.5 text-xs font-medium ${selectedCategory === cat.id
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                                : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                              }`}
                          >
                            {cat.name} ({count})
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {visiblePackages.map((pkg) => (
                      <div
                        key={pkg.id}
                        className="flex flex-col theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 transition-colors hover:border-[var(--border-strong)]"
                      >
                        <div className="aspect-square overflow-hidden theme-inner bg-[var(--bg-deep)] border border-[var(--border-hairline)]">
                          <img
                            src={resolveCmsMediaUrl(pkg.image)}
                            alt={pkg.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="mt-3 flex flex-1 flex-col justify-between">
                          <div>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {categoryMap.get(pkg.category) || "Top-up"}
                            </p>
                            <h3 className="mt-0.5 text-sm font-medium text-[var(--text-primary)] truncate">
                              {pkg.name}
                            </h3>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                            <span className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
                              {formatNpr(pkg.priceNpr)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openProductCheckout(pkg)}
                              className="inline-flex h-8 items-center theme-control bg-[var(--accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                            >
                              Buy
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Track Order (+ Your Orders side panel only if this device placed orders) */}
              {myOrders.length > 0 ? (
                <section className="py-10">
                  <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-7 -my-16">
                      <OrderTracker
                        externalOrderId={trackedOrderId}
                        onSelectOrderId={setTrackedOrderId}
                      />
                    </div>

                    <div
                      id="recent-orders"
                      className="lg:col-span-5 scroll-mt-20 overflow-hidden theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)]"
                    >
                      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#4cc38a]" />
                          <h2 className="text-sm font-medium text-[var(--text-primary)]">
                            Your orders
                          </h2>
                        </div>
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          This device
                        </span>
                      </div>
                      <div className="divide-y divide-[var(--border-hairline)]">
                        {myOrders.slice(0, 6).map((order) => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => setTrackedOrderId(order.id)}
                            className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-[var(--bg-raised)]"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {order.packageName}
                              </p>
                              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                                {order.id} · {formatNpr(order.amountNpr)} ·{" "}
                                {formatRelativeTime(order.updatedAt, nowMs)}
                              </p>
                            </div>
                            <StatusBadge status={order.status} compact />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              ) : (
                <OrderTracker
                  externalOrderId={trackedOrderId}
                  onSelectOrderId={setTrackedOrderId}
                />
              )}
            </>
          )}

          {/* ==================== HOMEPAGE 3: CATALOG FIRST ==================== */}
          {layout === "catalog" && (
            <>
              <PromotionsShowcase
                promotions={promotions}
                nowMs={nowMs}
                brandName={settings.brandName}
                onSelectCategory={openGamePriceList}
                className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8"
              />

              <section id="products" className="scroll-mt-20 py-8">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                        {heroTitle}
                      </h1>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {heroSubtitle}
                      </p>
                    </div>
                    <div className="relative w-full sm:w-72">
                      <MagnifyingGlassIcon
                        size={15}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                      />
                      <input
                        type="text"
                        value={showcaseSearch}
                        onChange={(e) => setShowcaseSearch(e.target.value)}
                        placeholder="Search games or subscriptions"
                        className="w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-6">
                    <GameCardsStrip
                      packages={availablePackages}
                      categories={categories}
                      onOpenGamePriceList={openGamePriceList}
                    />
                  </div>

                  <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Category Sidebar */}
                    <aside className="lg:col-span-3 theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 space-y-1">
                      <p className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                        Categories
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory("all")}
                        className={`flex w-full items-center justify-between theme-control px-3 py-2 text-xs font-medium transition-colors ${selectedCategory === "all"
                            ? "bg-[var(--accent)]/15 text-[var(--text-primary)] border border-[var(--accent)]/40"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                          }`}
                      >
                        <span>All products</span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          {availablePackages.length}
                        </span>
                      </button>
                      {activeCategories.map((cat) => {
                        const count = availablePackages.filter(
                          (p) => p.category === cat.id
                        ).length;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`flex w-full items-center justify-between theme-control px-3 py-2 text-xs font-medium transition-colors ${selectedCategory === cat.id
                                ? "bg-[var(--accent)]/15 text-[var(--text-primary)] border border-[var(--accent)]/40"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                              }`}
                          >
                            <span className="truncate">{cat.name}</span>
                            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </aside>

                    {/* Right Product Grid */}
                    <div className="lg:col-span-9">
                      <div
                        className={`grid grid-cols-2 sm:grid-cols-3 ${isCompact ? "gap-3" : "gap-4"
                          }`}
                      >
                        {visiblePackages.map((pkg) => (
                          <div
                            key={pkg.id}
                            className="flex flex-col theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 transition-colors hover:border-[var(--border-strong)]"
                          >
                            <div className="aspect-square overflow-hidden theme-inner border border-[var(--border-hairline)] bg-[var(--bg-deep)]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={resolveCmsMediaUrl(pkg.image)}
                                alt={pkg.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="mt-3 flex flex-1 flex-col justify-between">
                              <div>
                                <p className="text-[11px] text-[var(--text-muted)] truncate">
                                  {categoryMap.get(pkg.category) || "Top-up"}
                                </p>
                                <h3 className="mt-0.5 text-sm font-medium text-[var(--text-primary)] truncate">
                                  {pkg.name}
                                </h3>
                              </div>
                              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                                <span className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
                                  {formatNpr(pkg.priceNpr)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openProductCheckout(pkg)}
                                  className="inline-flex h-8 items-center theme-control bg-[var(--accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                                >
                                  Buy
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <OrderTracker
                externalOrderId={trackedOrderId}
                onSelectOrderId={setTrackedOrderId}
              />
            </>
          )}

          {/* ==================== HOMEPAGE 4: MINIMAL BENTO ==================== */}
          {layout === "minimal" && (
            <>
              <section className="border-b border-[var(--border-hairline)] py-12">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                  <div className="mx-auto max-w-2xl text-center">
                    <h1 className="text-3xl sm:text-5xl font-medium tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]">
                      {heroTitle}
                    </h1>
                    <p className="mt-3 text-sm sm:text-base text-[var(--text-secondary)]">
                      {heroSubtitle}
                    </p>
                    <div className="mt-6 flex items-center justify-center gap-3">
                      <a
                        href="#products"
                        className="inline-flex h-10 items-center gap-2 theme-control bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] hover:opacity-90"
                      >
                        {heroPrimaryCta}
                        <ArrowRightIcon size={14} />
                      </a>
                      <a
                        href="#track"
                        className="inline-flex h-10 items-center theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-5 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        {heroSecondaryCta}
                      </a>
                    </div>
                  </div>

                  {/* Clean 3-column bento overview */}
                  <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                      <p className="text-xs text-[var(--text-muted)]">
                        Catalog
                      </p>
                      <p className="mt-1.5 font-mono text-2xl font-medium text-[var(--text-primary)] tabular-nums">
                        {availablePackages.length} items
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        Across {activeCategories.length} categories in NPR
                      </p>
                    </div>
                    <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                      <p className="text-xs text-[var(--text-muted)]">
                        Payment
                      </p>
                      <p className="mt-1.5 text-2xl font-medium text-[var(--text-primary)]">
                        Fonepay QR
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        eSewa, Khalti, ConnectIPS &amp; mobile banking
                      </p>
                    </div>
                    <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                      <p className="text-xs text-[var(--text-muted)]">
                        Support hours
                      </p>
                      <p className="mt-1.5 text-2xl font-medium text-[var(--text-primary)]">
                        5–10 mins
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {settings.supportHours}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <PromotionsShowcase
                promotions={promotions}
                nowMs={nowMs}
                brandName={settings.brandName}
                onSelectCategory={openGamePriceList}
                className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:px-8"
              />

              <section id="products" className="scroll-mt-20 py-12">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
                  <GameCardsStrip
                    packages={availablePackages}
                    categories={categories}
                    onOpenGamePriceList={openGamePriceList}
                  />

                  <div>
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <h2 className="text-xl font-medium text-[var(--text-primary)]">
                      Store items
                    </h2>
                    {activeCategories.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCategory("all")}
                          className={`h-8 theme-control border px-3 text-xs font-medium ${selectedCategory === "all"
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                            }`}
                        >
                          All
                        </button>
                        {activeCategories.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`h-8 theme-control border px-3 text-xs font-medium ${selectedCategory === cat.id
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                                : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                              }`}
                          >
                            {cat.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {visiblePackages.map((pkg) => (
                      <div
                        key={pkg.id}
                        className="flex items-center justify-between gap-3.5 theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5 transition-colors hover:border-[var(--border-strong)]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={resolveCmsMediaUrl(pkg.image)}
                            alt={pkg.name}
                            loading="lazy"
                            className="h-14 w-14 shrink-0 theme-inner object-cover border border-[var(--border-hairline)] bg-[var(--bg-deep)]"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {categoryMap.get(pkg.category) || "Top-up"}
                            </p>
                            <h3 className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {pkg.name}
                            </h3>
                            <p className="mt-0.5 font-mono text-xs text-[var(--accent-ink)] tabular-nums">
                              {formatNpr(pkg.priceNpr)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openProductCheckout(pkg)}
                          className="inline-flex h-9 shrink-0 items-center theme-control bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:opacity-90"
                        >
                          Buy
                        </button>
                      </div>
                    ))}
                  </div>
                  </div>
                </div>
              </section>

              <OrderTracker
                externalOrderId={trackedOrderId}
                onSelectOrderId={setTrackedOrderId}
              />
            </>
          )}

          {/* PWA INSTALL CTA (for non-topup-grid desktop layouts) */}
          {layout !== "topup-grid" && (
            <div className="mx-auto max-w-6xl px-4 pb-4 sm:px-6 lg:px-8">
              <PwaInstallButton brandName={settings.brandName} />
            </div>
          )}

          {/* LATEST COMPLETED ORDERS (Privacy-masked, admin-rearrangeable) */}
          <LatestCompletedOrders
            orders={orders}
            storefrontOrders={settings.storefrontLatestOrders}
            nowMs={nowMs}
          />

          {/* CUSTOMER GUIDE & STORE DESCRIPTION */}
          <CustomerGuideSection
            brandName={settings.brandName}
            supportHours={settings.supportHours}
          />

          {/* SUPPORT CHANNELS (Shared across all desktop layouts) */}
          <section id="support" className="scroll-mt-20 pb-20 pt-4">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
                  <div className="max-w-2xl space-y-2.5">
                    <h2 className="text-xl font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                      We&apos;re Always Here to Help! 💚
                    </h2>
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      Need help with your top-up? Have questions before placing
                      an order? Don&apos;t worry! Our friendly support team is
                      always ready to assist you. Whether you need help with
                      payments, orders, or choosing the right package, we&apos;re
                      just one message away.
                    </p>
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      Your trust and satisfaction are our priority. Feel free to
                      contact us anytime during our support hours. We&apos;re
                      happy to help! 😊
                    </p>
                    <p className="text-xs font-semibold text-[var(--price-accent)]">
                      KM TopUp – Your Trusted Top-Up Partner.
                    </p>
                  </div>
                  <p className="font-mono text-xs text-[var(--text-muted)] shrink-0">
                    {settings.supportHours}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <a
                    href={`https://wa.me/${whatsappClean}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 transition-colors duration-150 hover:border-[var(--border-strong)]"
                  >
                    <WhatsappLogoIcon
                      size={18}
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        WhatsApp
                      </p>
                      <p className="font-mono text-xs text-[var(--text-muted)] truncate tabular-nums">
                        {settings.whatsappNumber}
                      </p>
                    </div>
                  </a>

                  <a
                    href={phoneHref}
                    className="flex items-center gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 transition-colors duration-150 hover:border-[var(--border-strong)]"
                  >
                    <PhoneIcon
                      size={18}
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Phone
                      </p>
                      <p className="font-mono text-xs text-[var(--text-muted)] truncate tabular-nums">
                        {settings.phoneNumber}
                      </p>
                    </div>
                  </a>

                  <a
                    href={normalizeTelegramHref(settings.telegramHandle) || "https://t.me"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 transition-colors duration-150 hover:border-[var(--border-strong)]"
                  >
                    <TelegramLogoIcon
                      size={18}
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Telegram
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {settings.telegramHandle}
                      </p>
                    </div>
                  </a>

                  {getActiveSocialLinks(settings, false).length > 0 && (
                    <div className="flex flex-col justify-between gap-2.5 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        Follow us
                      </span>
                      <SocialLinksBar
                        settings={settings}
                        includeTelegram={false}
                        compact
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* FOOTER */}
        <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-deep)] py-8">
          <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <BrandMark
                logoUrl={settings.logoUrl}
                brandName={settings.brandName}
                size="sm"
              />
              <span className="font-medium text-[var(--text-primary)]">
                {settings.brandName}
              </span>
              <span>·</span>
              <span>{settings.supportHours}</span>
            </div>
            <p>
              © {nowMs ? new Date(nowMs).getFullYear() : 2026}{" "}
              {settings.brandName}. {footerTagline}
            </p>
          </div>
        </footer>

        <FloatingWidgets />
      </div>

      {/* Checkout Modal shared across Mobile App & Desktop Homepages */}
      {checkoutState && (
        <OrderModal
          key={`${checkoutState.pkg.id}-${checkoutState.openPriceList ? "pl" : "direct"}`}
          selectedPackage={checkoutState.pkg}
          initialShowPriceList={checkoutState.openPriceList}
          onClose={closeCheckoutModal}
          onOrderCreated={handleOrderCreated}
        />
      )}
    </>
  );
}
