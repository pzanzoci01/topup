"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { toast } from "@heroui/react";
import {
  ArrowRightIcon,
  CopyIcon,
  FacebookLogoIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
  TelegramLogoIcon,
  WhatsappLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import { BrandMark } from "@/components/BrandMark";
import { FloatingWidgets } from "@/components/FloatingWidgets";
import { MobileAppHome } from "@/components/MobileAppHome";
import { Navbar } from "@/components/Navbar";
import { OrderModal } from "@/components/OrderModal";
import { OrderTracker } from "@/components/OrderTracker";
import { PromotionsShowcase } from "@/components/PromotionsShowcase";
import { StatusBadge } from "@/components/StatusBadge";
import { useStore } from "@/components/StoreProvider";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import {
  formatNpr,
  formatRelativeTime,
  maskCustomerName,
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
  const [selectedPackage, setSelectedPackage] = useState<TopUpPackage | null>(
    null
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showcaseSearch, setShowcaseSearch] = useState("");
  const [trackedOrderId, setTrackedOrderId] = useState<string>("");

  const availablePackages = useMemo(
    () => packages.filter((p) => p.inStock),
    [packages]
  );

  const activeCategories = useMemo(
    () =>
      categories.filter((cat) =>
        availablePackages.some((p) => p.category === cat.id)
      ),
    [categories, availablePackages]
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
        .filter((o): o is Order => Boolean(o))
        .slice(0, 3),
    [myOrderIds, orders]
  );

  const myLatestOrder: Order | undefined = myOrders[0];

  const handleCopyTrackingId = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(orderId);
      toast.success("Tracking number copied", { description: orderId });
    } catch {
      // ignore
    }
  };

  const handleOrderCreated = (order: Order) => {
    setTrackedOrderId(order.id);
  };

  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, "");
  const phoneHref = `tel:${settings.phoneNumber.replace(/[^\d+]/g, "")}`;
  const isCompact = settings.theme.density === "compact";
  const layout = settings.theme.homepageLayout || "classic";
  const useMobileApp = settings.theme.mobileAppMode !== false;

  // Homepage 3 ("app"): Full App Interface across desktop & mobile
  if (layout === "app") {
    return (
      <>
        <MobileAppHome
          fullViewport
          onSelectPackage={setSelectedPackage}
          trackedOrderId={trackedOrderId}
          onSelectOrderId={setTrackedOrderId}
        />
        {selectedPackage && (
          <OrderModal
            key={selectedPackage.id}
            selectedPackage={selectedPackage}
            onClose={() => setSelectedPackage(null)}
            onOrderCreated={handleOrderCreated}
          />
        )}
      </>
    );
  }

  return (
    <>
      {/* Mobile App-Like Interface (< 768px) when mobileAppMode is enabled */}
      {useMobileApp && (
        <div className="md:hidden">
          <MobileAppHome
            onSelectPackage={setSelectedPackage}
            trackedOrderId={trackedOrderId}
            onSelectOrderId={setTrackedOrderId}
          />
        </div>
      )}

      {/* Desktop Homepage (Classic Split OR Game Store Showcase) */}
      <div
        className={`${
          useMobileApp ? "hidden md:flex" : "flex"
        } min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]`}
      >
        <Navbar onSelectOrderTrack={(id) => setTrackedOrderId(id)} />

        {myLatestOrder && (
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-card)]">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8 text-xs">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <span className="text-[var(--text-muted)]">
                  Your tracking number:
                </span>
                <span className="font-mono font-medium text-[var(--accent-ink)] tabular-nums">
                  {myLatestOrder.id}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyTrackingId(myLatestOrder.id)}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <CopyIcon size={11} />
                  Copy
                </button>
                <span className="hidden sm:inline text-[var(--text-secondary)] truncate">
                  · {myLatestOrder.packageName}
                </span>
                <StatusBadge status={myLatestOrder.status} compact />
                {myOrders.length > 1 && (
                  <div className="hidden lg:flex items-center gap-1.5 pl-1 border-l border-[var(--border-hairline)]">
                    {myOrders.slice(1).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setTrackedOrderId(o.id);
                          document
                            .getElementById("track")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="rounded border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      >
                        {o.id}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setTrackedOrderId(myLatestOrder.id);
                  document
                    .getElementById("track")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1 font-medium text-[var(--accent-ink)] hover:underline whitespace-nowrap"
              >
                Track order
                <ArrowRightIcon size={13} />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1">
          {/* ==================== HOMEPAGE 1: CLASSIC SPLIT ==================== */}
          {layout === "classic" && (
            <>
              <section className="relative overflow-hidden border-b border-[var(--border-hairline)]">
                <div className="pointer-events-none absolute inset-0">
                  <img
                    src="/images/hero-freefire.webp"
                    alt="Blue gaming diamonds on dark surface"
                    className={`h-full w-full object-cover object-right ${
                      settings.theme.mode === "light"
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
                        Game top-ups &amp; passes in NPR
                      </h1>

                      <p className="mt-5 max-w-md text-base sm:text-lg leading-relaxed text-[var(--text-secondary)]">
                        Direct game currency and subscriptions for Nepal. Pay
                        via Fonepay QR, upload your receipt, and track delivery
                        by Order ID.
                      </p>

                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        <a
                          href="#products"
                          className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap theme-control bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
                        >
                          Browse products
                          <ArrowRightIcon size={15} />
                        </a>
                        <a
                          href="#track"
                          className="inline-flex h-11 items-center justify-center whitespace-nowrap theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] active:scale-[0.98]"
                        >
                          Track order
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
                              onClick={() => setSelectedPackage(pkg)}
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
                className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:px-8"
              />

              {/* Products Grid */}
              <section id="products" className="scroll-mt-20 py-14">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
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
                        className={`h-9 theme-control border px-3.5 text-xs font-medium transition-colors ${
                          selectedCategory === "all"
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
                          className={`h-9 theme-control border px-3.5 text-xs font-medium transition-colors ${
                            selectedCategory === cat.id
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
                    className={`grid grid-cols-2 md:grid-cols-3 ${
                      isCompact ? "gap-3" : "gap-4 sm:gap-5"
                    }`}
                  >
                    {visiblePackages.map((pkg) => (
                      <div
                        key={pkg.id}
                        className={`group flex flex-col theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] transition-colors duration-150 hover:border-[var(--border-strong)] ${
                          isCompact ? "p-2.5 sm:p-3" : "p-3 sm:p-4"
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
                              onClick={() => setSelectedPackage(pkg)}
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

              {/* Recent Orders */}
              <section id="recent-orders" className="scroll-mt-20 pb-16">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                  <div className="overflow-hidden theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                    <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4 sm:px-6">
                      <div className="flex items-center gap-2.5">
                        <span className="h-2 w-2 rounded-full bg-[#4cc38a]" />
                        <h2 className="text-base font-medium text-[var(--text-primary)]">
                          Recent orders
                        </h2>
                      </div>
                      <span className="text-xs text-[var(--text-muted)]">
                        Select a row to track
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--border-hairline)]">
                      {orders.slice(0, 6).map((order) => (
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
                                {maskCustomerName(order.customerName)}
                              </span>
                              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                                {order.id}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                              {order.packageName} ·{" "}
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
                      src="/images/hero-freefire.webp"
                      alt="KM TOPUP storefront showcase"
                      className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-right ${
                        settings.theme.mode === "light"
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
                          {settings.brandName} Store
                        </h1>
                        <p className="mt-2 text-sm text-[var(--text-secondary)]">
                          Direct game currency, passes, and subscriptions in
                          NPR. Instant checkout with Fonepay QR.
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
                className="mx-auto max-w-6xl px-4 pb-4 sm:px-6 lg:px-8"
              />

              {/* Category Shelf + 4-Column Store Catalog Above the Fold */}
              <section id="products" className="scroll-mt-20 py-6">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6">
                  {activeCategories.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory("all")}
                        className={`h-9 theme-control border px-3.5 text-xs font-medium ${
                          selectedCategory === "all"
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
                            className={`h-9 theme-control border px-3.5 text-xs font-medium ${
                              selectedCategory === cat.id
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
                              onClick={() => setSelectedPackage(pkg)}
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

              {/* Side-by-Side Track Order + Live Recent Orders */}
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
                          Recent orders
                        </h2>
                      </div>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        Live
                      </span>
                    </div>
                    <div className="divide-y divide-[var(--border-hairline)]">
                      {orders.slice(0, 6).map((order) => (
                        <button
                          key={order.id}
                          type="button"
                          onClick={() => setTrackedOrderId(order.id)}
                          className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-[var(--bg-raised)]"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {maskCustomerName(order.customerName)} ·{" "}
                              {order.packageName}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--text-muted)]">
                              {formatNpr(order.amountNpr)} ·{" "}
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
            </>
          )}

          {/* SUPPORT CHANNELS (Shared across Classic & Showcase) */}
          <section id="support" className="scroll-mt-20 pb-20 pt-4">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-xl font-medium tracking-[-0.015em] text-[var(--text-primary)]">
                      Support
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      Reach our team for payment verification or order help.
                    </p>
                  </div>
                  <p className="font-mono text-xs text-[var(--text-muted)]">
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
                    href={`https://t.me/${settings.telegramHandle.replace(/^@/, "")}`}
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

                  <div className="flex items-center justify-between gap-2 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      Social
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={settings.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Facebook"
                        className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <FacebookLogoIcon size={16} />
                      </a>
                      <a
                        href={settings.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="YouTube"
                        className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <YoutubeLogoIcon size={16} />
                      </a>
                    </div>
                  </div>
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
              {settings.brandName}. Manual Fonepay verification.
            </p>
          </div>
        </footer>

        <FloatingWidgets />
      </div>

      {/* Checkout Modal shared across Mobile App & Desktop Homepages */}
      {selectedPackage && (
        <OrderModal
          key={selectedPackage.id}
          selectedPackage={selectedPackage}
          onClose={() => setSelectedPackage(null)}
          onOrderCreated={handleOrderCreated}
        />
      )}
    </>
  );
}
