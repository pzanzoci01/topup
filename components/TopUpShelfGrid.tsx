"use client";

import { useMemo } from "react";
import { CaretRightIcon, LightningIcon } from "@phosphor-icons/react";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import { sortCategoriesForDisplay } from "@/lib/promotions";
import { formatNpr } from "@/lib/storage";
import type { ProductCategory, TopUpPackage } from "@/lib/types";

interface TopUpShelfGridProps {
  packages: TopUpPackage[];
  categories: ProductCategory[];
  selectedCategory: string;
  onSelectCategory?: (categoryId: string) => void;
  onSelectPackage: (pkg: TopUpPackage) => void;
  compactMobile?: boolean;
  maxPerShelf?: number;
}

export function TopUpShelfGrid({
  packages,
  categories,
  selectedCategory,
  onSelectCategory,
  onSelectPackage,
  compactMobile = false,
  maxPerShelf,
}: TopUpShelfGridProps) {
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
          id: "other",
          name: "Other Products",
          items: uncategorized,
        });
      }
    }

    return grouped;
  }, [packages, categories, selectedCategory]);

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
                    ? "Show all"
                    : `All (${shelf.items.length})`}
                  <CaretRightIcon size={12} weight="bold" />
                </button>
              )}
            </div>

            {/* 3-col dense tile grid on mobile, 4-6 col store grid on desktop */}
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
