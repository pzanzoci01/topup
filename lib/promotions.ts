import type {
  CheckoutFormPreset,
  ProductCategory,
  Promotion,
  PromotionEffectiveStatus,
  TopUpPackage,
} from "./types";

const DEFAULT_FALLBACK_IMAGE = "/images/default.jpg";

/**
 * Picks the best cover artwork for a game/category card:
 * 1. Explicit category cover image uploaded in Admin
 * 2. First product in that category with a custom (non-default) image
 * 3. First product's image in that category
 * 4. Default placeholder image
 */
export function resolveCategoryCoverImage(
  cat: Pick<ProductCategory, "image"> | undefined,
  items: Pick<TopUpPackage, "image">[]
): string {
  const explicit = cat?.image?.trim();
  if (explicit) return explicit;
  const customProductImg = items.find(
    (item) =>
      item.image &&
      item.image.trim() !== "" &&
      item.image.trim() !== DEFAULT_FALLBACK_IMAGE
  );
  if (customProductImg) return customProductImg.image;
  return items[0]?.image || DEFAULT_FALLBACK_IMAGE;
}

/**
 * Identifies the catch-all "Other Games" category so it always renders last.
 */
export function isOtherGamesCategory(
  cat: Pick<ProductCategory, "id" | "name">
): boolean {
  const id = cat.id.trim().toLowerCase();
  const name = cat.name.trim().toLowerCase();
  return (
    id === "other-games" ||
    id === "other" ||
    name === "other games" ||
    name === "other"
  );
}

/**
 * Identifies Subscription categories whose individual products (Netflix, Spotify, etc.)
 * should be displayed directly on the homepage rather than collapsed into a single card.
 */
export function isSubscriptionsCategory(
  cat: Pick<ProductCategory, "id" | "name" | "formPreset">
): boolean {
  if (cat.formPreset === "subscription") return true;
  const id = cat.id.trim().toLowerCase();
  const name = cat.name.trim().toLowerCase();
  return id.includes("subscription") || name.includes("subscription");
}

/**
 * Identifies Passes & Memberships categories so Weekly/Monthly/Level-Up passes
 * appear directly on the homepage for quick customer discovery.
 */
export function isPassesMembershipCategory(
  cat: Pick<ProductCategory, "id" | "name">
): boolean {
  const id = cat.id.trim().toLowerCase();
  const name = cat.name.trim().toLowerCase();
  return (
    id.includes("pass") ||
    id.includes("member") ||
    name.includes("pass") ||
    name.includes("member")
  );
}

/**
 * Orders categories consistently for both storefront and admin views:
 * 1. Pinned / featured categories (in admin-arranged order)
 * 2. Regular categories (in admin-arranged order)
 * 3. "Other Games" always pinned last
 */
export function sortCategoriesForDisplay(
  categories: ProductCategory[]
): ProductCategory[] {
  const pinned: ProductCategory[] = [];
  const regular: ProductCategory[] = [];
  const other: ProductCategory[] = [];

  for (const cat of categories) {
    if (isOtherGamesCategory(cat)) {
      other.push({ ...cat, featured: false });
    } else if (cat.featured) {
      pinned.push(cat);
    } else {
      regular.push(cat);
    }
  }

  return [...pinned, ...regular, ...other];
}

/**
 * Parses a schedule timestamp consistently.
 * Datetime-local values without an explicit offset are interpreted in Nepal Time (+05:45).
 */
export function parseScheduleTimestamp(raw?: string): number | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalized = hasExplicitZone ? trimmed : `${trimmed}:00+05:45`.replace(/:00:00\+05:45$/, ":00+05:45");
  const parsed = Date.parse(normalized);
  if (Number.isFinite(parsed)) return parsed;
  const fallback = Date.parse(trimmed);
  return Number.isFinite(fallback) ? fallback : null;
}

/**
 * Formats an ISO or datetime-local string into YYYY-MM-DDTHH:mm (Nepal Time +05:45)
 * for `<input type="datetime-local" />`.
 */
export function toDatetimeLocalValue(raw?: string): string {
  if (!raw || !raw.trim()) return "";
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const ms = parseScheduleTimestamp(trimmed);
  if (ms === null) return "";
  // Shift to Nepal Time (+05:45 = +345 mins)
  const npt = new Date(ms + 345 * 60 * 1000);
  const y = npt.getUTCFullYear();
  const m = String(npt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(npt.getUTCDate()).padStart(2, "0");
  const hh = String(npt.getUTCHours()).padStart(2, "0");
  const mm = String(npt.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function formatScheduleLabel(raw?: string): string {
  if (!raw || !raw.trim()) return "Always";
  const ms = parseScheduleTimestamp(raw);
  if (ms === null) return raw;
  const npt = new Date(ms + 345 * 60 * 1000);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const mon = months[npt.getUTCMonth()];
  const day = npt.getUTCDate();
  const hh = String(npt.getUTCHours()).padStart(2, "0");
  const mm = String(npt.getUTCMinutes()).padStart(2, "0");
  return `${mon} ${day}, ${hh}:${mm} NPT`;
}

export function getPromotionEffectiveStatus(
  promo: Promotion,
  nowMs: number | null
): PromotionEffectiveStatus {
  if (promo.status === "draft") return "draft";
  if (!promo.enabled || promo.status === "disabled") return "disabled";

  const currentMs = nowMs ?? Date.now();
  const startMs = parseScheduleTimestamp(promo.startDate);
  const endMs = parseScheduleTimestamp(promo.endDate);

  if (endMs !== null && currentMs > endMs) {
    return "expired";
  }
  if (startMs !== null && currentMs < startMs) {
    return "scheduled";
  }
  return "active";
}

export interface ActivePromotionsGroup {
  fullBanner: Promotion | null;
  halfBanners: Promotion[];
  simplePromotions: Promotion[];
}

export function getActivePromotions(
  promotions: Promotion[],
  nowMs: number | null
): ActivePromotionsGroup {
  const active = promotions
    .filter((p) => getPromotionEffectiveStatus(p, nowMs) === "active")
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const fullBanner = active.find((p) => p.type === "full-banner") || null;
  const halfBanners = active
    .filter((p) => p.type === "half-banner")
    .slice(0, 2);
  const simplePromotions = active.filter((p) => p.type === "simple");

  return { fullBanner, halfBanners, simplePromotions };
}

export interface PromotionStats {
  total: number;
  active: number;
  scheduled: number;
  draft: number;
  expired: number;
  disabled: number;
}

export function getPromotionStats(
  promotions: Promotion[],
  nowMs: number | null
): PromotionStats {
  const stats: PromotionStats = {
    total: promotions.length,
    active: 0,
    scheduled: 0,
    draft: 0,
    expired: 0,
    disabled: 0,
  };
  for (const promo of promotions) {
    const st = getPromotionEffectiveStatus(promo, nowMs);
    stats[st] += 1;
  }
  return stats;
}

export interface DynamicCheckoutFieldConfig {
  preset: Exclude<CheckoutFormPreset, "auto">;
  formHeading: string;
  primaryLabel: string;
  primaryPlaceholder: string;
  primaryHelper?: string;
  primaryInputMode: "numeric" | "text" | "email";
  primaryNumericOnly: boolean;
  primaryMinLen: number;
  primaryMaxLen: number;
  primaryErrorMsg: string;
  secondaryLabel: string;
  secondaryPlaceholder: string;
  secondaryRequired: boolean;
  secondaryErrorMsg?: string;
  qrRemarksHint: string;
}

/**
 * Resolves checkout form heading, identifier fields, and validation rules
 * dynamically for games (Free Fire, PUBG, MLBB), subscriptions, or custom categories.
 */
export function resolveCheckoutFieldConfig(
  categoryId: string,
  category?: ProductCategory,
  packageName?: string
): DynamicCheckoutFieldConfig {
  const explicit = category?.formPreset;
  const haystack = `${categoryId} ${category?.name || ""} ${packageName || ""}`.toLowerCase();

  let resolved: Exclude<CheckoutFormPreset, "auto"> = "generic";
  if (explicit && explicit !== "auto") {
    resolved = explicit;
  } else if (
    haystack.includes("subscription") ||
    haystack.includes("netflix") ||
    haystack.includes("spotify") ||
    haystack.includes("youtube") ||
    haystack.includes("canva") ||
    haystack.includes("prime") ||
    haystack.includes("ott") ||
    haystack.includes("chatgpt")
  ) {
    resolved = "subscription";
  } else if (
    haystack.includes("mobile-legend") ||
    haystack.includes("mobile legend") ||
    haystack.includes("mlbb")
  ) {
    resolved = "mlbb";
  } else if (haystack.includes("pubg") || haystack.includes("bgmi")) {
    resolved = "pubg";
  } else if (
    haystack.includes("free-fire") ||
    haystack.includes("free fire") ||
    haystack.includes("membership") ||
    haystack.includes("level-up") ||
    haystack.includes("diamond")
  ) {
    resolved = "free-fire";
  }

  switch (resolved) {
    case "free-fire":
      return {
        preset: "free-fire",
        formHeading: "Game & payment details",
        primaryLabel: "Free Fire Player ID",
        primaryPlaceholder: "e.g. 2849105732",
        primaryInputMode: "numeric",
        primaryNumericOnly: true,
        primaryMinLen: 6,
        primaryMaxLen: 15,
        primaryErrorMsg: "Enter a valid Free Fire Player ID (6 to 15 digits).",
        secondaryLabel: "In-Game Name (optional)",
        secondaryPlaceholder: "e.g. PRO_GAMER",
        secondaryRequired: false,
        qrRemarksHint: "Include your Player ID in remarks.",
      };

    case "pubg":
      return {
        preset: "pubg",
        formHeading: "Game & payment details",
        primaryLabel: "PUBG Character ID",
        primaryPlaceholder: "e.g. 5123456789",
        primaryInputMode: "numeric",
        primaryNumericOnly: true,
        primaryMinLen: 6,
        primaryMaxLen: 15,
        primaryErrorMsg: "Enter a valid PUBG Character ID (6 to 15 digits).",
        secondaryLabel: "Character Name (optional)",
        secondaryPlaceholder: "e.g. SniperNP",
        secondaryRequired: false,
        qrRemarksHint: "Include your PUBG Character ID in remarks.",
      };

    case "mlbb":
      return {
        preset: "mlbb",
        formHeading: "Game & payment details",
        primaryLabel: "MLBB User ID",
        primaryPlaceholder: "e.g. 123456789",
        primaryInputMode: "numeric",
        primaryNumericOnly: true,
        primaryMinLen: 5,
        primaryMaxLen: 15,
        primaryErrorMsg: "Enter a valid Mobile Legends User ID (digits only).",
        secondaryLabel: "Zone / Server ID",
        secondaryPlaceholder: "e.g. 2345",
        secondaryRequired: true,
        secondaryErrorMsg: "Enter your MLBB Zone / Server ID (in brackets next to your ID).",
        qrRemarksHint: "Include your MLBB User ID & Zone in remarks.",
      };

    case "subscription":
      return {
        preset: "subscription",
        formHeading: "Subscription & payment details",
        primaryLabel: "Account Email or Username",
        primaryPlaceholder: "e.g. you@gmail.com",
        primaryHelper: "Email or account username where the subscription should be activated.",
        primaryInputMode: "email",
        primaryNumericOnly: false,
        primaryMinLen: 3,
        primaryMaxLen: 120,
        primaryErrorMsg: "Enter the email address or username for this subscription.",
        secondaryLabel: "Plan / Profile Note (optional)",
        secondaryPlaceholder: "e.g. Renewal or new account",
        secondaryRequired: false,
        qrRemarksHint: "Include your account email or order ref in remarks.",
      };

    default:
      return {
        preset: "generic",
        formHeading: "Account & payment details",
        primaryLabel: "Account / Game ID",
        primaryPlaceholder: "Enter Player ID, email, or username",
        primaryInputMode: "text",
        primaryNumericOnly: false,
        primaryMinLen: 3,
        primaryMaxLen: 120,
        primaryErrorMsg: "Enter your Account or Game ID.",
        secondaryLabel: "Server / IGN / Note (optional)",
        secondaryPlaceholder: "Optional server, region, or username",
        secondaryRequired: false,
        qrRemarksHint: "Include your Account ID in remarks.",
      };
  }
}
