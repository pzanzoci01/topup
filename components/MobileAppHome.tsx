"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "@heroui/react";
import {
  ArrowRightIcon,
  BellIcon,
  CheckIcon,
  CopyIcon,
  HeadsetIcon,
  HouseIcon,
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
import type { TopUpPackage } from "@/lib/types";

type AppTab = "home" | "products" | "track" | "support";

const IS_DEV = process.env.NODE_ENV === "development";

interface MobileAppHomeProps {
  onSelectPackage: (pkg: TopUpPackage) => void;
  trackedOrderId: string;
  onSelectOrderId: (orderId: string) => void;
  fullViewport?: boolean;
}

export function MobileAppHome({
  onSelectPackage,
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
  const [search, setSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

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

  const myLatestOrder = useMemo(() => {
    if (myOrderIds.length === 0) return undefined;
    return orders.find((o) => o.id === myOrderIds[0]);
  }, [myOrderIds, orders]);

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
            onClick={() => setTab("home")}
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
                            setTab("track");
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

      {/* Main App Viewport */}
      <main className={`mx-auto w-full flex-1 ${containerMax} px-4 pt-4 space-y-5`}>
        {/* Active Order Tracking Pill */}
        {myLatestOrder && tab !== "track" && (
          <div className="flex w-full items-center justify-between gap-2 theme-inner border border-[var(--border-strong)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs">
            <button
              type="button"
              onClick={() => {
                onSelectOrderId(myLatestOrder.id);
                setTab("track");
              }}
              className="min-w-0 flex flex-1 items-center gap-2 text-left"
            >
              <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                Track:
              </span>
              <span className="font-mono font-medium text-[var(--accent-ink)] truncate">
                {myLatestOrder.id}
              </span>
              <StatusBadge status={myLatestOrder.status} compact />
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(myLatestOrder.id);
                    toast.success("Tracking number copied", {
                      description: myLatestOrder.id,
                    });
                  } catch {
                    // ignore
                  }
                }}
                aria-label="Copy tracking number"
                className="flex h-7 w-7 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)]"
              >
                <CopyIcon size={13} />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectOrderId(myLatestOrder.id);
                  setTab("track");
                }}
                aria-label="View order status"
                className="flex h-7 w-7 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)]"
              >
                <ArrowRightIcon size={13} />
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB: HOME ==================== */}
        {tab === "home" && (
          <>
            {/* Compact App Hero Card */}
            <div className="relative overflow-hidden theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
              <img
                src="/images/hero-freefire.webp"
                alt="KM TOPUP gaming showcase"
                className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-right ${
                  settings.theme.mode === "light" ? "opacity-12" : "opacity-35"
                }`}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(90deg, var(--bg-card) 42%, color-mix(in srgb, var(--bg-card) 55%, transparent) 100%)",
                }}
              />
              <div className="relative z-10 max-w-sm">
                <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                  Fast game top-ups in NPR
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                  Pay via Fonepay QR and track delivery live by Order ID.
                </p>
                <div className="mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTab("products")}
                    className="inline-flex h-9 items-center gap-1.5 theme-control bg-[var(--btn-primary-bg)] px-4 text-xs font-medium text-[var(--btn-primary-text)]"
                  >
                    Shop all
                    <ArrowRightIcon size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("track")}
                    className="inline-flex h-9 items-center theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    Track order
                  </button>
                </div>
              </div>
            </div>

            {/* Dynamic Promotions (full-width, half-width, simple — auto-collapses if none) */}
            <PromotionsShowcase
              promotions={promotions}
              nowMs={nowMs}
              compact
            />

            {/* Horizontal Scrollable Category Chips */}
            {activeCategories.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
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

            {/* App Product Tiles */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-medium text-[var(--text-primary)]">
                  Popular top-ups
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("products")}
                  className="text-xs text-[var(--accent-ink)]"
                >
                  See all ({availablePackages.length})
                </button>
              </div>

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
                    className="flex flex-col theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 text-left transition-colors active:scale-[0.98] hover:border-[var(--border-strong)]"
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
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {pkg.deliveryTime}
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

            {/* Compact Recent Activity */}
            <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#4cc38a]" />
                  <h2 className="text-sm font-medium text-[var(--text-primary)]">
                    Recent orders
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("track")}
                  className="text-xs text-[var(--text-muted)]"
                >
                  Track
                </button>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {orders.slice(0, 4).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onSelectOrderId(o.id);
                      setTab("track");
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {maskCustomerName(o.customerName)} · {o.packageName}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {formatNpr(o.amountNpr)} ·{" "}
                        {formatRelativeTime(o.updatedAt, nowMs)}
                      </p>
                    </div>
                    <StatusBadge status={o.status} compact />
                  </button>
                ))}
              </div>
            </div>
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
              <h2 className="text-lg font-medium text-[var(--text-primary)]">
                Need help
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {settings.supportHours}
              </p>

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

                <a
                  href={`https://t.me/${settings.telegramHandle.replace(/^@/, "")}`}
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
              </div>
            </div>
          </div>
        )}
      </main>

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
              { key: "products", label: "Products", icon: PackageIcon },
              { key: "track", label: "Track", icon: ReceiptIcon },
              { key: "support", label: "Help", icon: HeadsetIcon },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-[var(--accent-ink)]"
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
