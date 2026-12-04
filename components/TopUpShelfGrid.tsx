"use client";

import { useMemo } from "react";
import {
  CaretRightIcon,
  LightningIcon,
  ListBulletsIcon,
} from "@phosphor-icons/react";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import {
  isOtherGamesCategory,
  isPassesMembershipCategory,
  isSubscriptionsCategory,
  resolveCategoryCoverImage,
  sortCategoriesForDisplay,
} from "@/lib/promotions";
import { formatNpr } from "@/lib/storage";
import type { ProductCategory, TopUpPackage } from "@/lib/types";

export interface GameCardItem {
  id: string;
  name: string;
  coverImage: string;
  minPrice: number;
  count: number;
  deliveryTime: string;
  featured: boolean;
  isOther: boolean;
  isSubscription: boolean;
  isPassMembership: boolean;
  items: TopUpPackage[];
}

export function buildGameCards(
  packages: TopUpPackage[],
  categories: ProductCategory[]
): GameCardItem[] {
  const orderedCategories = sortCategoriesForDisplay(categories);
  const cards: GameCardItem[] = [];
  const seenIds = new Set<string>();

  for (const cat of orderedCategories) {
    const items = packages.filter((p) => p.category === cat.id);
    if (items.length === 0) continue;
    const isOther = isOtherGamesCategory(cat);
    const isSubscription = !isOther && isSubscriptionsCategory(cat);
    const isPassMembership =
      !isOther && !isSubscription && isPassesMembershipCategory(cat);
    const minPrice = items.reduce(
      (min, p) => (p.priceNpr < min ? p.priceNpr : min),
      items[0].priceNpr
    );
    cards.push({
      id: cat.id,
      name: cat.name,
      coverImage: resolveCategoryCoverImage(cat, items),
      minPrice,
      count: items.length,
      deliveryTime: items[0].deliveryTime,
      featured: Boolean(cat.featured && !isOther),
      isOther,
      isSubscription,
      isPassMembership,
      items,
    });
    seenIds.add(cat.id);
  }

  const uncategorized = packages.filter((p) => !seenIds.has(p.category));
  if (uncategorized.length > 0) {
    const existingOther = cards.find((c) => c.isOther);
    if (existingOther) {
      existingOther.items = [...existingOther.items, ...uncategorized];
      existingOther.count = existingOther.items.length;
      existingOther.minPrice = existingOther.items.reduce(
        (min, p) => (p.priceNpr < min ? p.priceNpr : min),
        existingOther.items[0].priceNpr
      );
    } else {
      const minPrice = uncategorized.reduce(
        (min, p) => (p.priceNpr < min ? p.priceNpr : min),
        uncategorized[0].priceNpr
      );
      cards.push({
        id: "other-games",
        name: "Other Games",
        coverImage: resolveCategoryCoverImage(undefined, uncategorized),
        minPrice,
        count: uncategorized.length,
        deliveryTime: uncategorized[0].deliveryTime,
        featured: false,
        isOther: true,
        isSubscription: false,
        isPassMembership: false,
        items: uncategorized,
      });
    }
  }

  return cards;
}

interface GameCardsStripProps {
  packages: TopUpPackage[];
  categories: ProductCategory[];
  onOpenGamePriceList: (categoryId: string) => void;
  title?: string;
}

/**
 * Compact clickable game directory strip for alternate homepage layouts
 * (classic, showcase, catalog, minimal) so visitors can always tap a game
 * to inspect its full price list.
 */
export function GameCardsStrip({
  packages,
  categories,
  onOpenGamePriceList,
  title = "Games & Price Lists",
}: GameCardsStripProps) {
  const gameCards = useMemo(
    () => buildGameCards(packages, categories),
    [packages, categories]
  );

  if (gameCards.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-4 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[var(--text-primary)] truncate">
            {title}
          </h2>
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          Click a game to check prices
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3">
        {gameCards.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => onOpenGamePriceList(game.id)}
            className="group flex flex-col overflow-hidden theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] text-left transition-all duration-150 hover:border-[var(--accent)]/60 hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div className="relative aspect-square w-full overflow-hidden bg-[var(--bg-deep)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveCmsMediaUrl(game.coverImage)}
                alt={game.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              />
              <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-medium text-white backdrop-blur-xs">
                <LightningIcon
                  size={9}
                  weight="fill"
                  className="text-[var(--price-accent)]"
                />
                {game.deliveryTime.replace(/\s*mins?/i, "m")}
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-between p-2">
              <h3 className="text-xs font-semibold leading-snug text-[var(--text-primary)] line-clamp-2">
                {game.name}
              </h3>
              <div className="mt-1.5">
                <p className="font-mono text-[11px] font-semibold text-[var(--price-accent)] tabular-nums">
                  From {formatNpr(game.minPrice)}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] text-[var(--text-muted)] group-hover:text-[var(--accent-ink)]">
                  <span>
                    {game.count} {game.count === 1 ? "pack" : "packs"} · Prices
                  </span>
                  <CaretRightIcon size={10} weight="bold" />
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

interface TopUpShelfGridProps {
  packages: TopUpPackage[];
  categories: ProductCategory[];
  selectedCategory: string;
  onSelectCategory?: (categoryId: string) => void;
  onSelectPackage: (pkg: TopUpPackage) => void;
  onOpenGamePriceList?: (categoryId: string) => void;
  viewMode?: "games" | "shelves";
  onChangeViewMode?: (mode: "games" | "shelves") => void;
  compactMobile?: boolean;
  maxPerShelf?: number;
}

export function TopUpShelfGrid({
  packages,
  categories,
  selectedCategory,
  onSelectCategory,
  onSelectPackage,
  onOpenGamePriceList,
  viewMode = "shelves",
  onChangeViewMode,
  compactMobile = false,
  maxPerShelf,
}: TopUpShelfGridProps) {
  const gameCards = useMemo(
    () => buildGameCards(packages, categories),
    [packages, categories]
  );

  const shelves = useMemo(() => {
    const grouped: Array<{
      id: string;
      name: string;
      items: TopUpPackage[];
    }> = [];

    const orderedCategories = sortCategoriesForDisplay(categories);
    const seenIds = new Set<string>();
    for (const cat of orderedCategories) {
      if (selectedCategory !== "all" && cat.id !== selectedCategory) continue;
      const items = packages.filter((p) => p.category === cat.id);
      if (items.length > 0) {
        grouped.push({ id: cat.id, name: cat.name, items });
        seenIds.add(cat.id);
      }
    }

    if (selectedCategory === "all") {
      const uncategorized = packages.filter((p) => !seenIds.has(p.category));
      if (uncategorized.length > 0) {
        grouped.push({
          id: "other-games",
          name: "Other Games",
          items: uncategorized,
        });
      }
    }

    return grouped;
  }, [packages, categories, selectedCategory]);

  // ==================== CLICKABLE GAME CARDS + DIRECT SUBSCRIPTIONS & OTHER GAMES ====================
  if (viewMode === "games" && onOpenGamePriceList && selectedCategory === "all") {
    if (gameCards.length === 0) {
      return (
        <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            No matching games
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Try a different search term.
          </p>
        </div>
      );
    }

    const pinnedTopUpGames = gameCards.filter(
      (g) =>
        g.featured && !g.isSubscription && !g.isPassMembership && !g.isOther
    );
    const regularTopUpGames = gameCards.filter(
      (g) =>
        !g.featured && !g.isSubscription && !g.isPassMembership && !g.isOther
    );
    const passMembershipShelves = gameCards.filter((g) => g.isPassMembership);
    const pinnedSubscriptionShelves = gameCards.filter(
      (g) => g.isSubscription && g.featured
    );
    const regularSubscriptionShelves = gameCards.filter(
      (g) => g.isSubscription && !g.featured
    );
    const otherGameShelves = gameCards.filter((g) => g.isOther);

    const gameSections: Array<{
      key: string;
      title: string;
      items: GameCardItem[];
      showAllPackagesLink?: boolean;
    }> = [];

    if (pinnedTopUpGames.length > 0) {
      gameSections.push({
        key: "featured",
        title: "Featured Top Up",
        items: pinnedTopUpGames,
      });
    }
    if (regularTopUpGames.length > 0) {
      gameSections.push({
        key: "games",
        title:
          pinnedTopUpGames.length > 0 ? "More Games Top Up" : "Games Top Up",
        items: regularTopUpGames,
        showAllPackagesLink: true,
      });
    } else if (gameSections.length > 0) {
      gameSections[0].showAllPackagesLink = true;
    }

    const tileGridClass = compactMobile
      ? "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3"
      : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-3.5";

    const renderDirectProductShelf = (shelf: GameCardItem) => (
      <div key={`shelf-${shelf.id}`} className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-4 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[var(--text-primary)] truncate">
              {shelf.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onOpenGamePriceList(shelf.id)}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--price-accent)] transition-opacity hover:opacity-80"
          >
            Price list ({shelf.items.length})
            <CaretRightIcon size={12} weight="bold" />
          </button>
        </div>

        <div className={tileGridClass}>
          {shelf.items.map((pkg) => (
            <button
              key={pkg.id}
              type="button"
              onClick={() => onSelectPackage(pkg)}
              className="group flex flex-col overflow-hidden theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] text-left transition-all duration-150 hover:border-[var(--accent)]/60 hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-[var(--bg-deep)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveCmsMediaUrl(pkg.image)}
                  alt={pkg.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-medium text-white backdrop-blur-xs">
                  <LightningIcon
                    size={9}
                    weight="fill"
                    className="text-[var(--price-accent)]"
                  />
                  {pkg.deliveryTime.replace(/\s*mins?/i, "m")}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-2 sm:p-2.5">
                <h3 className="text-[11px] sm:text-[13px] font-semibold leading-snug text-[var(--text-primary)] line-clamp-2">
                  {pkg.name}
                </h3>
                <div className="mt-1.5">
                  <p className="font-mono text-[11px] sm:text-xs font-semibold text-[var(--price-accent)] tabular-nums">
                    {formatNpr(pkg.priceNpr)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--text-muted)] truncate">
                    {pkg.deliveryTime}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );

    return (
      <div className={compactMobile ? "space-y-6" : "space-y-8"}>
        {/* Pinned Subscriptions (only if admin pinned Subscriptions to top) */}
        {pinnedSubscriptionShelves.map(renderDirectProductShelf)}

        {/* Passes & Memberships shown directly on homepage for instant access */}
        {passMembershipShelves.map(renderDirectProductShelf)}

        {/* Clickable Game Cards (click a game to inspect its full price list) */}
        {gameSections.map((section) => (
          <div key={section.key} className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-4 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[var(--text-primary)] truncate">
                  {section.title}
                </h2>
              </div>

              {section.showAllPackagesLink && onChangeViewMode && (
                <button
                  type="button"
                  onClick={() => onChangeViewMode("shelves")}
                  className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[var(--price-accent)] transition-opacity hover:opacity-80"
                >
                  All packages ({packages.length})
                  <CaretRightIcon size={12} weight="bold" />
                </button>
              )}
            </div>

            <div className={tileGridClass}>
              {section.items.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onOpenGamePriceList(game.id)}
                  className="group flex flex-col overflow-hidden theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] text-left transition-all duration-150 hover:border-[var(--accent)]/60 hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-[var(--bg-deep)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveCmsMediaUrl(game.coverImage)}
                      alt={game.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-medium text-white backdrop-blur-xs tabular-nums">
                      {game.count} {game.count === 1 ? "pack" : "packs"}
                    </span>
                    <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-medium text-white backdrop-blur-xs">
                      <LightningIcon
                        size={9}
                        weight="fill"
                        className="text-[var(--price-accent)]"
                      />
                      {game.deliveryTime.replace(/\s*mins?/i, "m")}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-2 sm:p-2.5">
                    <h3 className="text-[11px] sm:text-[13px] font-semibold leading-snug text-[var(--text-primary)] line-clamp-2">
                      {game.name}
                    </h3>
                    <div className="mt-1.5">
                      <p className="font-mono text-[11px] sm:text-xs font-semibold text-[var(--price-accent)] tabular-nums">
                        From {formatNpr(game.minPrice)}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-ink)]">
                        <span className="truncate">View price list</span>
                        <CaretRightIcon size={10} weight="bold" className="shrink-0" />
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* Subscriptions shown directly on the homepage */}
        {regularSubscriptionShelves.map(renderDirectProductShelf)}

        {/* Other Games ALWAYS shown last directly on the homepage */}
        {otherGameShelves.map(renderDirectProductShelf)}
      </div>
    );
  }

  // ==================== INDIVIDUAL PACKAGE SHELVES MODE ====================
  if (shelves.length === 0) {
    return (
      <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-12 text-center">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          No matching products
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Try a different category or search term.
        </p>
      </div>
    );
  }

  return (
    <div className={compactMobile ? "space-y-6" : "space-y-8"}>
      {shelves.map((shelf) => {
        const showingAll = selectedCategory === shelf.id || !maxPerShelf;
        const visibleItems = showingAll
          ? shelf.items
          : shelf.items.slice(0, maxPerShelf);

        return (
          <div key={shelf.id} className="space-y-3">
            {/* Reference-style Section Header with Vertical Amber/Accent Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-4 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[var(--text-primary)] truncate">
                  {shelf.name}
                </h2>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {onOpenGamePriceList && (
                  <button
                    type="button"
                    onClick={() => onOpenGamePriceList(shelf.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                  >
                    <ListBulletsIcon size={12} />
                    Price list
                  </button>
                )}

                {onSelectCategory && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectCategory(
                        selectedCategory === shelf.id ? "all" : shelf.id
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[var(--price-accent)] transition-opacity hover:opacity-80"
                  >
                    {selectedCategory === shelf.id
                      ? "All games"
                      : `All (${shelf.items.length})`}
                    <CaretRightIcon size={12} weight="bold" />
                  </button>
                )}
              </div>
            </div>

            {/* 3-col dense tile grid on mobile, 4-5 col store grid on desktop */}
            <div
              className={
                compactMobile
                  ? "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3"
                  : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-3.5"
              }
            >
              {visibleItems.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => onSelectPackage(pkg)}
                  className="group flex flex-col overflow-hidden theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] text-left transition-all duration-150 hover:border-[var(--accent)]/60 hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-[var(--bg-deep)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveCmsMediaUrl(pkg.image)}
                      alt={pkg.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-medium text-white backdrop-blur-xs">
                      <LightningIcon
                        size={9}
                        weight="fill"
                        className="text-[var(--price-accent)]"
                      />
                      {pkg.deliveryTime.replace(/\s*mins?/i, "m")}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-2 sm:p-2.5">
                    <h3 className="text-[11px] sm:text-[13px] font-semibold leading-snug text-[var(--text-primary)] line-clamp-2">
                      {pkg.name}
                    </h3>
                    <div className="mt-1.5">
                      <p className="font-mono text-[11px] sm:text-xs font-semibold text-[var(--price-accent)] tabular-nums">
                        {formatNpr(pkg.priceNpr)}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--text-muted)] truncate">
                        {pkg.deliveryTime}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
