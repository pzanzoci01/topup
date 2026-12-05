"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BellIcon,
  CheckIcon,
  HeadsetIcon,
  HouseIcon,
  ListBulletsIcon,
  MagnifyingGlassIcon,
  PackageIcon,
  PhoneIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  TelegramLogoIcon,
  TrashIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react";
import { BrandMark } from "@/components/BrandMark";
import { CustomerGuideSection } from "@/components/CustomerGuideSection";
import { FloatingWidgets } from "@/components/FloatingWidgets";
import { LatestCompletedOrders } from "@/components/LatestCompletedOrders";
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
import { TopUpShelfGrid } from "@/components/TopUpShelfGrid";
import { useStore } from "@/components/StoreProvider";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import { sortCategoriesForDisplay } from "@/lib/promotions";
import {
  formatNpr,
  formatRelativeTime,
} from "@/lib/storage";
import type { TopUpPackage } from "@/lib/types";

type AppTab = "home" | "products" | "track" | "support";

const IS_DEV = process.env.NODE_ENV === "development";

interface MobileAppHomeProps {
  onSelectPackage: (pkg: TopUpPackage) => void;
  onOpenGamePriceList: (categoryId: string) => void;
  trackedOrderId: string;
  onSelectOrderId: (orderId: string) => void;
  fullViewport?: boolean;
}

export function MobileAppHome({
  onSelectPackage,
  onOpenGamePriceList,
  trackedOrderId,
  onSelectOrderId,
  fullViewport = false,
}: MobileAppHomeProps) {
  const {
    nowMs,
    packages,
    categories,
    promotions,
    orders,
    myOrderIds,
    settings,
    notifications,
    unreadCount,
    markNotificationsRead,
    clearNotifications,
  } = useStore();

  const [tab, setTab] = useState<AppTab>("home");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [homeViewMode, setHomeViewMode] = useState<"games" | "shelves">(
    "games"
  );
  const [search, setSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  // Sync mobile tabs with browser/PWA History so phone Back navigates inside the app
  useEffect(() => {
    if (typeof window === "undefined") return;
    const cur = (window.history.state || {}) as {
      kmTab?: AppTab;
      kmHomeView?: "games" | "shelves";
    };
    if (!cur.kmTab) {
      window.history.replaceState(
        { ...cur, kmTab: "home", kmHomeView: "games" },
        ""
      );
    }

    const onPopState = (e: PopStateEvent) => {
      const st = (e.state || {}) as {
        kmTab?: AppTab;
        kmHomeView?: "games" | "shelves";
        kmModal?: boolean;
      };
      setNotifOpen(false);
      if (
        st.kmTab === "home" ||
        st.kmTab === "products" ||
        st.kmTab === "track" ||
        st.kmTab === "support"
      ) {
        setTab(st.kmTab);
        if (st.kmHomeView === "games" || st.kmHomeView === "shelves") {
          setHomeViewMode(st.kmHomeView);
        }
      } else {
        setTab("home");
        setHomeViewMode("games");
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigateTab = useCallback(
    (nextTab: AppTab) => {
      if (nextTab === tab) {
        if (nextTab === "home" && homeViewMode !== "games") {
          setHomeViewMode("games");
          setSelectedCategory("all");
        }
        return;
      }
      if (typeof window !== "undefined") {
        window.history.pushState(
          {
            ...(window.history.state || {}),
            kmTab: nextTab,
            kmHomeView: "games",
            kmModal: false,
          },
          ""
        );
      }
      setTab(nextTab);
    },
    [tab, homeViewMode]
  );

  const navigateHomeViewMode = useCallback(
    (mode: "games" | "shelves") => {
      if (mode === homeViewMode) return;
      if (typeof window !== "undefined") {
        window.history.pushState(
          {
            ...(window.history.state || {}),
            kmTab: "home",
            kmHomeView: mode,
            kmModal: false,
          },
          ""
        );
      }
      setHomeViewMode(mode);
    },
    [homeViewMode]
  );

  const availablePackages = useMemo(
    () => packages.filter((p) => p.inStock),
    [packages]
  );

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

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availablePackages.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const catLabel = (categoryMap.get(p.category) || "").toLowerCase();
      return p.name.toLowerCase().includes(q) || catLabel.includes(q);
    });
  }, [availablePackages, selectedCategory, search, categoryMap]);

  const myOrders = useMemo(
    () =>
      myOrderIds
        .map((id) => orders.find((o) => o.id === id))
        .filter((o): o is NonNullable<typeof o> => Boolean(o)),
    [myOrderIds, orders]
  );

  const myLatestOrder = myOrders[0];

  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, "");
  const phoneHref = `tel:${settings.phoneNumber.replace(/[^\d+]/g, "")}`;

  const containerMax = fullViewport ? "max-w-5xl" : "max-w-xl";

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] pb-20">
      {/* Compact Sticky App Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/95 backdrop-blur-md">
        <div
          className={`mx-auto flex h-14 ${containerMax} items-center justify-between gap-3 px-4`}
        >
          <button
            type="button"
            onClick={() => navigateTab("home")}
            className="flex items-center gap-2 text-left"
          >
            <BrandMark
              logoUrl={settings.logoUrl}
              brandName={settings.brandName}
            />
            <span className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              {settings.brandName}
            </span>
          </button>

          <div className="flex items-center gap-2">
            <PwaInstallButton
              variant="compact"
              brandName={settings.brandName}
            />
            {IS_DEV && (
              <Link
                href="/ad-min/control"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 font-mono text-[11px] text-[var(--text-secondary)]"
              >
                <ShieldCheckIcon size={13} className="text-[var(--accent)]" />
                Dev
              </Link>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next && unreadCount > 0) markNotificationsRead();
                }}
                aria-label="Order notifications"
                className="relative flex h-9 w-9 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
              >
                <BellIcon size={17} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded bg-[var(--accent)] px-1 font-mono text-[10px] font-medium text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-3.5 shadow-2xl shadow-black/50 z-50">
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Order updates
                    </span>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearNotifications}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"
                      >
                        <TrashIcon size={12} />
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                        <CheckIcon size={16} className="mx-auto mb-1" />
                        No updates yet
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onSelectOrderId(n.orderId);
                            navigateTab("track");
                          }}
                          className="w-full theme-inner border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-2.5 text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-[var(--accent-ink)]">
                              {n.orderId}
                            </span>
                            <StatusBadge status={n.status} compact />
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Floating Order Tracking Toast (top middle on mobile, bottom right on desktop; auto-hides after 10 mins) */}
      <OrderTrackingToast
        order={myLatestOrder}
        nowMs={nowMs}
        onTrack={(id) => {
          onSelectOrderId(id);
          navigateTab("track");
        }}
      />

      {/* Main App Viewport */}
      <main className={`mx-auto w-full flex-1 ${containerMax} px-4 pt-4 space-y-5`}>
        {/* ==================== TAB: HOME ==================== */}
        {tab === "home" && (
          <>
            {/* Dynamic Promotions or Nepal Placeholder Carousel */}
            <PromotionsShowcase
              promotions={promotions}
              nowMs={nowMs}
              brandName={settings.brandName}
              onSelectCategory={onOpenGamePriceList}
              compact
            />

            {/* Install KM TopUp App CTA (Android & iOS PWA) */}
            <PwaInstallButton brandName={settings.brandName} />

            {/* Horizontal Scrollable Quick Game Price List Chips */}
            {activeCategories.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    navigateHomeViewMode("games");
                  }}
                  className={`shrink-0 h-8 theme-control border px-3 text-xs font-medium ${
                    selectedCategory === "all" && homeViewMode === "games"
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                  }`}
                >
                  Games
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    navigateHomeViewMode("shelves");
                  }}
                  className={`shrink-0 h-8 theme-control border px-3 text-xs font-medium ${
                    selectedCategory === "all" && homeViewMode === "shelves"
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                  }`}
                >
                  All packs
                </button>
                {activeCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onOpenGamePriceList(cat.id)}
                    className="shrink-0 h-8 theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-secondary)] active:border-[var(--accent)]"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}

            {/* Clickable Game Cards (default) or Individual Shelves */}
            <TopUpShelfGrid
              packages={availablePackages}
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onSelectPackage={onSelectPackage}
              onOpenGamePriceList={onOpenGamePriceList}
              viewMode={
                selectedCategory !== "all" ? "shelves" : homeViewMode
              }
              onChangeViewMode={navigateHomeViewMode}
              compactMobile
            />

            {/* Your Orders (only shown for orders placed on this device) */}
            {myOrders.length > 0 && (
              <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] overflow-hidden">
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#4cc38a]" />
                    <h2 className="text-sm font-medium text-[var(--text-primary)]">
                      Your orders
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTab("track")}
                    className="text-xs text-[var(--accent-ink)]"
                  >
                    Track
                  </button>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {myOrders.slice(0, 4).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        onSelectOrderId(o.id);
                        navigateTab("track");
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {o.packageName}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)]">
                          {o.id} · {formatNpr(o.amountNpr)} ·{" "}
                          {formatRelativeTime(o.updatedAt, nowMs)}
                        </p>
                      </div>
                      <StatusBadge status={o.status} compact />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Privacy-Masked Latest Completed Orders */}
            <LatestCompletedOrders
              orders={orders}
              storefrontOrders={settings.storefrontLatestOrders}
              nowMs={nowMs}
              limit={6}
              compact
            />

            {/* Customer Guide & Important Info */}
            <CustomerGuideSection
              brandName={settings.brandName}
              supportHours={settings.supportHours}
              compact
            />

            {/* Follow Us Social Media Card */}
            {getActiveSocialLinks(settings, true).length > 0 && (
              <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                  Follow us
                </p>
                <SocialLinksBar settings={settings} />
              </div>
            )}
          </>
        )}

        {/* ==================== TAB: PRODUCTS ==================== */}
        {tab === "products" && (
          <div className="space-y-4">
            <div className="relative">
              <MagnifyingGlassIcon
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products or games"
                className="w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {activeCategories.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`shrink-0 h-8 theme-control border px-3 text-xs font-medium ${
                    selectedCategory === "all"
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
                    className={`shrink-0 h-8 theme-control border px-3 text-xs font-medium ${
                      selectedCategory === cat.id
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}

            {selectedCategory !== "all" && (
              <button
                type="button"
                onClick={() => onOpenGamePriceList(selectedCategory)}
                className="flex w-full items-center justify-center gap-2 theme-control border border-[var(--accent)]/40 bg-[var(--accent)]/10 py-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <ListBulletsIcon size={14} className="text-[var(--accent)]" />
                Open {categoryMap.get(selectedCategory) || "game"} price list
              </button>
            )}

            <div
              className={`grid gap-3 ${
                fullViewport
                  ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
                  : "grid-cols-2"
              }`}
            >
              {filteredPackages.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => onSelectPackage(pkg)}
                  className="flex flex-col theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 text-left active:scale-[0.98]"
                >
                  <div className="aspect-square w-full overflow-hidden theme-inner bg-[var(--bg-deep)] border border-[var(--border-hairline)]">
                    <img
                      src={resolveCmsMediaUrl(pkg.image)}
                      alt={pkg.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)] truncate">
                    {pkg.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {categoryMap.get(pkg.category) || pkg.deliveryTime}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-1 pt-2 border-t border-[var(--border-hairline)]">
                    <span className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
                      {formatNpr(pkg.priceNpr)}
                    </span>
                    <span className="rounded bg-[var(--accent)] px-2 py-0.5 text-[11px] font-medium text-white">
                      Buy
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB: TRACK ==================== */}
        {tab === "track" && (
          <div className="-mx-4">
            <OrderTracker
              externalOrderId={trackedOrderId}
              onSelectOrderId={onSelectOrderId}
            />
          </div>
        )}

        {/* ==================== TAB: SUPPORT ==================== */}
        {tab === "support" && (
          <div className="space-y-3 pt-2">
            <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
              <div className="space-y-2.5">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  We&apos;re Always Here to Help! 💚
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Need help with your top-up? Have questions before placing an
                  order?
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Don&apos;t worry! Our friendly support team is always ready to
                  assist you. Whether you need help with payments, orders, or
                  choosing the right package, we&apos;re just one message away.
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Your trust and satisfaction are our priority. Feel free to
                  contact us anytime during our support hours. We&apos;re happy
                  to help! 😊
                </p>
                <p className="text-xs font-semibold text-[var(--price-accent)]">
                  KM TopUp – Your Trusted Top-Up Partner.
                </p>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">
                  Support hours: {settings.supportHours}
                </p>
              </div>

              <div className="mt-4 space-y-2.5">
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 theme-inner bg-[#4cc38a] py-3 text-sm font-medium text-[#07080d]"
                >
                  <WhatsappLogoIcon size={18} weight="fill" />
                  Chat on WhatsApp
                </a>

                <a
                  href={phoneHref}
                  className="flex w-full items-center justify-between theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 py-3 text-sm"
                >
                  <span className="flex items-center gap-2.5 text-[var(--text-primary)]">
                    <PhoneIcon size={17} className="text-[var(--accent-ink)]" />
                    Call support
                  </span>
                  <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                    {settings.phoneNumber}
                  </span>
                </a>

                {settings.telegramHandle?.trim() && (
                  <a
                    href={normalizeTelegramHref(settings.telegramHandle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-between theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 py-3 text-sm"
                  >
                    <span className="flex items-center gap-2.5 text-[var(--text-primary)]">
                      <TelegramLogoIcon
                        size={17}
                        className="text-[var(--accent-ink)]"
                      />
                      Telegram
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {settings.telegramHandle}
                    </span>
                  </a>
                )}

                {getActiveSocialLinks(settings, false).length > 0 && (
                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      Follow us on social media
                    </p>
                    <SocialLinksBar settings={settings} includeTelegram={false} />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Contact Us Bubble (positioned cleanly above bottom nav) */}
      <FloatingWidgets aboveBottomNav />

      {/* Fixed Bottom App Navigation Bar */}
      <nav
        aria-label="App navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--bg-deep)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className={`mx-auto grid h-16 ${containerMax} grid-cols-4 items-center px-2`}
        >
          {(
            [
              { key: "home", label: "Home", icon: HouseIcon },
              { key: "products", label: "Browse", icon: PackageIcon },
              { key: "track", label: "My Orders", icon: ReceiptIcon },
              { key: "support", label: "Support", icon: HeadsetIcon },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTab(item.key)}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-[var(--accent)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon size={20} weight={active ? "fill" : "regular"} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
