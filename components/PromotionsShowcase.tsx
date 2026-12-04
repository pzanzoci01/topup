"use client";

import {
  ArrowRightIcon,
  FireIcon,
  GiftIcon,
  LightningIcon,
  MegaphoneIcon,
  SparkleIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { PromoBannerCarousel } from "@/components/PromoBannerCarousel";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import { getActivePromotions } from "@/lib/promotions";
import type {
  Promotion,
  PromotionIcon,
  PromotionImagePosition,
} from "@/lib/types";

function objectPosClass(pos?: PromotionImagePosition): string {
  switch (pos) {
    case "top":
      return "object-top";
    case "bottom":
      return "object-bottom";
    case "left":
      return "object-left";
    case "right":
      return "object-right";
    default:
      return "object-center";
  }
}

export function PromoIconGlyph({
  icon,
  size = 14,
  className = "",
}: {
  icon?: PromotionIcon;
  size?: number;
  className?: string;
}) {
  switch (icon) {
    case "fire":
      return <FireIcon size={size} weight="bold" className={className} />;
    case "sparkle":
      return <SparkleIcon size={size} weight="bold" className={className} />;
    case "gift":
      return <GiftIcon size={size} weight="bold" className={className} />;
    case "lightning":
      return <LightningIcon size={size} weight="bold" className={className} />;
    case "megaphone":
      return <MegaphoneIcon size={size} weight="bold" className={className} />;
    case "tag":
      return <TagIcon size={size} weight="bold" className={className} />;
    default:
      return null;
  }
}

function isExternalUrl(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

export function FullWidthPromoBanner({
  promo,
  previewViewport,
  compact = false,
}: {
  promo: Promotion;
  previewViewport?: "desktop" | "mobile";
  compact?: boolean;
}) {
  const desktopSrc = promo.desktopImage
    ? resolveCmsMediaUrl(promo.desktopImage)
    : "";
  const mobileSrc = promo.mobileImage
    ? resolveCmsMediaUrl(promo.mobileImage)
    : desktopSrc;
  const posClass = objectPosClass(promo.imagePosition);
  const external = isExternalUrl(promo.ctaUrl);
  const hasCta = Boolean(promo.ctaLabel?.trim() && promo.ctaUrl?.trim());

  return (
    <div
      className={`relative overflow-hidden theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] ${
        compact ? "min-h-[180px]" : "min-h-[210px] sm:min-h-[248px]"
      } flex items-center`}
    >
      {previewViewport === "mobile" ? (
        mobileSrc && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={mobileSrc}
            alt={promo.title || "Promotion banner"}
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${posClass} opacity-45`}
          />
        )
      ) : previewViewport === "desktop" ? (
        desktopSrc && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={desktopSrc}
            alt={promo.title || "Promotion banner"}
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${posClass} opacity-45`}
          />
        )
      ) : (
        <>
          {desktopSrc && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={desktopSrc}
              alt={promo.title || "Promotion banner"}
              className={`pointer-events-none absolute inset-0 hidden sm:block h-full w-full object-cover ${posClass} opacity-45`}
            />
          )}
          {mobileSrc && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={mobileSrc}
              alt={promo.title || "Promotion banner"}
              className={`pointer-events-none absolute inset-0 block sm:hidden h-full w-full object-cover ${posClass} opacity-45`}
            />
          )}
        </>
      )}

      {/* High-contrast neutral directional scrim */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, var(--bg-card) 22%, color-mix(in srgb, var(--bg-card) 82%, transparent) 62%, color-mix(in srgb, var(--bg-card) 35%, transparent) 100%)",
        }}
      />

      <div
        className={`relative z-10 w-full ${
          compact ? "p-5" : "p-6 sm:p-8 lg:p-10"
        } flex flex-col sm:flex-row sm:items-end justify-between gap-5`}
      >
        <div className="max-w-xl">
          {promo.badgeLabel?.trim() && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-raised)]/90 px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--accent-ink)]">
              <PromoIconGlyph icon={promo.icon} size={12} />
              {promo.badgeLabel}
            </span>
          )}
          <h2
            className={`mt-2.5 font-medium tracking-[-0.02em] text-[var(--text-primary)] ${
              compact
                ? "text-xl sm:text-2xl"
                : "text-2xl sm:text-3xl lg:text-[34px] leading-[1.12]"
            }`}
          >
            {promo.title || "Untitled promotion"}
          </h2>
          {promo.description?.trim() && (
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)] max-w-lg">
              {promo.description}
            </p>
          )}
        </div>

        {hasCta && (
          <a
            href={promo.ctaUrl}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start sm:self-end whitespace-nowrap theme-control bg-[var(--btn-primary-bg)] px-4 text-sm font-medium text-[var(--btn-primary-text)] transition-opacity hover:opacity-90"
          >
            {promo.ctaLabel}
            <ArrowRightIcon size={14} />
          </a>
        )}
      </div>
    </div>
  );
}

export function HalfWidthPromoBanner({
  promo,
  compact = false,
}: {
  promo: Promotion;
  compact?: boolean;
}) {
  const imageSrc = promo.desktopImage
    ? resolveCmsMediaUrl(promo.desktopImage)
    : "";
  const posClass = objectPosClass(promo.imagePosition);
  const external = isExternalUrl(promo.ctaUrl);
  const hasCta = Boolean(promo.ctaLabel?.trim() && promo.ctaUrl?.trim());

  return (
    <div
      className={`relative overflow-hidden theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] transition-colors hover:border-[var(--border-strong)] ${
        compact ? "min-h-[144px]" : "min-h-[168px] sm:min-h-[184px]"
      } flex flex-col justify-between`}
    >
      {imageSrc && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={imageSrc}
          alt={promo.title || "Promotion"}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${posClass} opacity-30`}
        />
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, var(--bg-card) 34%, color-mix(in srgb, var(--bg-card) 74%, transparent) 78%, color-mix(in srgb, var(--bg-card) 48%, transparent) 100%)",
        }}
      />

      <div
        className={`relative z-10 flex flex-1 flex-col justify-between gap-4 ${
          compact ? "p-4" : "p-5 sm:p-6"
        }`}
      >
        <div className="max-w-md">
          {promo.badgeLabel?.trim() && (
            <span className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-raised)]/90 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--accent-ink)]">
              <PromoIconGlyph icon={promo.icon} size={11} />
              {promo.badgeLabel}
            </span>
          )}
          <h3 className="mt-2 text-base sm:text-lg font-medium tracking-[-0.015em] text-[var(--text-primary)]">
            {promo.title || "Untitled banner"}
          </h3>
          {promo.description?.trim() && (
            <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
              {promo.description}
            </p>
          )}
        </div>

        {hasCta && (
          <div>
            <a
              href={promo.ctaUrl}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-80"
            >
              {promo.ctaLabel}
              <ArrowRightIcon size={13} />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export function SimplePromotionsStrip({
  items,
}: {
  items: Promotion[];
}) {
  if (items.length === 0) return null;

  return (
    <div className="divide-y divide-[var(--border-hairline)] theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)]">
      {items.map((promo) => {
        const external = isExternalUrl(promo.ctaUrl);
        const hasCta = Boolean(promo.ctaLabel?.trim() && promo.ctaUrl?.trim());
        const showIcon = promo.icon && promo.icon !== "none";

        return (
          <div
            key={promo.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 text-xs sm:text-sm"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {showIcon && (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-raised)] text-[var(--accent-ink)]">
                  <PromoIconGlyph icon={promo.icon} size={13} />
                </span>
              )}
              {promo.badgeLabel?.trim() && (
                <span className="shrink-0 rounded border border-[var(--border-strong)] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--accent-ink)]">
                  {promo.badgeLabel}
                </span>
              )}
              <span className="font-medium text-[var(--text-primary)]">
                {promo.title}
              </span>
              {promo.description?.trim() && (
                <span className="text-[var(--text-secondary)]">
                  {promo.description}
                </span>
              )}
            </div>

            {hasCta && (
              <a
                href={promo.ctaUrl}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent-ink)] hover:underline"
              >
                {promo.ctaLabel}
                <ArrowRightIcon size={12} />
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface PromotionsShowcaseProps {
  promotions: Promotion[];
  nowMs: number | null;
  compact?: boolean;
  className?: string;
  brandName?: string;
  showPlaceholderBanner?: boolean;
  onSelectCategory?: (categoryId: string) => void;
}

export function PromotionsShowcase({
  promotions,
  nowMs,
  compact = false,
  className = "",
  brandName = "KM TOPUP",
  showPlaceholderBanner = true,
  onSelectCategory,
}: PromotionsShowcaseProps) {
  const { fullBanner, halfBanners, simplePromotions } = getActivePromotions(
    promotions,
    nowMs
  );

  const shouldRenderPlaceholder = !fullBanner && showPlaceholderBanner;

  const hasAny =
    Boolean(fullBanner) ||
    shouldRenderPlaceholder ||
    halfBanners.length > 0 ||
    simplePromotions.length > 0;

  if (!hasAny) return null;

  return (
    <section aria-label="Promotions" className={className}>
      <div className={compact ? "space-y-3" : "space-y-4"}>
        {/* 1. Custom Full-width banner OR Nepal Placeholder Carousel */}
        {fullBanner ? (
          <FullWidthPromoBanner promo={fullBanner} compact={compact} />
        ) : (
          shouldRenderPlaceholder && (
            <PromoBannerCarousel
              brandName={brandName}
              compact={compact}
              onSelectCategory={onSelectCategory}
            />
          )
        )}

        {/* 2. Two half-width banners side-by-side on desktop (auto-adapts if only 1) */}
        {halfBanners.length > 0 && (
          <div
            className={`grid grid-cols-1 ${
              halfBanners.length === 2 ? "md:grid-cols-2" : ""
            } ${compact ? "gap-3" : "gap-4"}`}
          >
            {halfBanners.map((promo) => (
              <HalfWidthPromoBanner
                key={promo.id}
                promo={promo}
                compact={compact}
              />
            ))}
          </div>
        )}

        {/* 3. Compact simple promotions */}
        {simplePromotions.length > 0 && (
          <SimplePromotionsStrip items={simplePromotions} />
        )}
      </div>
    </section>
  );
}
