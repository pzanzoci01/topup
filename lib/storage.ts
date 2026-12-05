import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKAGES,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
  LEGACY_DUMMY_ORDER_IDS,
} from "./catalog";
import type {
  CustomerNotification,
  GmailDeliveryStatus,
  Order,
  OrderStatus,
  ProductCategory,
  Promotion,
  StoreSettings,
  TopUpPackage,
} from "./types";

const KEYS = {
  orders: "km_topup_orders_v4",
  packages: "km_topup_packages_v4",
  categories: "km_topup_categories_v1",
  promotions: "km_topup_promotions_v1",
  settings: "km_topup_settings_v6",
  notifications: "km_topup_notifications_v3",
  pendingSync: "km_topup_pending_sync_v1",
  lastSyncedAt: "km_topup_last_synced_at_v1",
  savedSnapshot: "km_topup_saved_snapshot_v1",
  myOrderIds: "km_topup_my_order_ids_v3",
} as const;

export type DirtyArea = "categories" | "products" | "promotions" | "settings";

export interface CmsSnapshot {
  packages: TopUpPackage[];
  categories: ProductCategory[];
  promotions: Promotion[];
  settings: StoreSettings;
}

export const STORE_SYNC_EVENT = "km-topup-store-updated";
export const REMOTE_SYNC_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function notifyStoreChanged(): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent(STORE_SYNC_EVENT));
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): boolean {
  if (!isBrowser()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    notifyStoreChanged();
    return true;
  } catch {
    return false;
  }
}

export function generateOrderId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `KMT-${yy}${mm}${dd}-${rand}`;
}

export function getCategories(): ProductCategory[] {
  const stored = readLocalJson<ProductCategory[] | null>(KEYS.categories, null);
  if (!stored || stored.length === 0) {
    return DEFAULT_CATEGORIES;
  }
  return stored;
}

export function saveCategories(
  categories: ProductCategory[],
  markPending = true
): void {
  if (isBrowser() && markPending) {
    window.localStorage.setItem(KEYS.pendingSync, "1");
  }
  writeLocalJson(KEYS.categories, categories);
}

export function getPackages(): TopUpPackage[] {
  const stored = readLocalJson<TopUpPackage[] | null>(KEYS.packages, null);
  if (!stored || stored.length === 0) {
    return DEFAULT_PACKAGES;
  }
  return stored;
}

export function savePackages(
  packages: TopUpPackage[],
  markPending = true
): void {
  if (isBrowser() && markPending) {
    window.localStorage.setItem(KEYS.pendingSync, "1");
  }
  writeLocalJson(KEYS.packages, packages);
}

export function getPromotions(): Promotion[] {
  const stored = readLocalJson<Promotion[] | null>(KEYS.promotions, null);
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored;
}

export function savePromotions(
  promotions: Promotion[],
  markPending = true
): void {
  if (isBrowser() && markPending) {
    window.localStorage.setItem(KEYS.pendingSync, "1");
  }
  writeLocalJson(KEYS.promotions, promotions);
}

export function getSettings(): StoreSettings {
  const stored = readLocalJson<Partial<StoreSettings> | null>(
    KEYS.settings,
    null
  );
  if (!stored) {
    return DEFAULT_SETTINGS;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    theme: {
      ...DEFAULT_THEME,
      ...(stored.theme || {}),
    },
  };
}

export function saveSettings(
  settings: StoreSettings,
  markPending = true
): void {
  if (isBrowser() && markPending) {
    window.localStorage.setItem(KEYS.pendingSync, "1");
  }
  writeLocalJson(KEYS.settings, settings);
}

export function getSavedSnapshot(): CmsSnapshot | null {
  return readLocalJson<CmsSnapshot | null>(KEYS.savedSnapshot, null);
}

export function saveSavedSnapshot(snapshot: CmsSnapshot): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.savedSnapshot, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors on baseline snapshot
  }
}

export function getDirtyAreas(current?: Partial<CmsSnapshot>): DirtyArea[] {
  if (!isBrowser()) return [];
  const baseline = getSavedSnapshot();
  if (!baseline) {
    return window.localStorage.getItem(KEYS.pendingSync) === "1"
      ? ["categories", "products", "promotions", "settings"]
      : [];
  }

  const curCategories = current?.categories ?? getCategories();
  const curPackages = current?.packages ?? getPackages();
  const curPromotions = current?.promotions ?? getPromotions();
  const curSettings = current?.settings ?? getSettings();

  const dirty: DirtyArea[] = [];
  if (JSON.stringify(curCategories) !== JSON.stringify(baseline.categories)) {
    dirty.push("categories");
  }
  if (JSON.stringify(curPackages) !== JSON.stringify(baseline.packages)) {
    dirty.push("products");
  }
  if (JSON.stringify(curPromotions) !== JSON.stringify(baseline.promotions)) {
    dirty.push("promotions");
  }
  if (JSON.stringify(curSettings) !== JSON.stringify(baseline.settings)) {
    dirty.push("settings");
  }
  return dirty;
}

export function discardUnsavedChanges(): CmsSnapshot | null {
  if (!isBrowser()) return null;
  const baseline = getSavedSnapshot();
  if (!baseline) {
    window.localStorage.removeItem(KEYS.pendingSync);
    notifyStoreChanged();
    return null;
  }
  try {
    window.localStorage.setItem(KEYS.packages, JSON.stringify(baseline.packages));
    window.localStorage.setItem(
      KEYS.categories,
      JSON.stringify(baseline.categories)
    );
    window.localStorage.setItem(
      KEYS.promotions,
      JSON.stringify(baseline.promotions)
    );
    window.localStorage.setItem(KEYS.settings, JSON.stringify(baseline.settings));
    window.localStorage.removeItem(KEYS.pendingSync);
    notifyStoreChanged();
  } catch {
    // ignore storage errors
  }
  return baseline;
}

export function hasPendingRemoteSync(): boolean {
  if (!isBrowser()) return false;
  const baseline = getSavedSnapshot();
  if (baseline) {
    return getDirtyAreas().length > 0;
  }
  return window.localStorage.getItem(KEYS.pendingSync) === "1";
}

export function getLastRemoteSyncAt(): number {
  if (!isBrowser()) return 0;
  const raw = window.localStorage.getItem(KEYS.lastSyncedAt);
  const parsed = raw ? Number(raw) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function markRemoteSyncedNow(snapshot?: CmsSnapshot): void {
  if (!isBrowser()) return;
  if (snapshot) {
    saveSavedSnapshot(snapshot);
  }
  window.localStorage.removeItem(KEYS.pendingSync);
  window.localStorage.setItem(KEYS.lastSyncedAt, String(Date.now()));
  notifyStoreChanged();
}

export function getOrders(): Order[] {
  const stored = readLocalJson<Order[] | null>(KEYS.orders, null);
  if (!stored) {
    return [];
  }
  const cleaned = stored.filter((o) => !LEGACY_DUMMY_ORDER_IDS.has(o.id));
  if (cleaned.length !== stored.length && isBrowser()) {
    try {
      window.localStorage.setItem(KEYS.orders, JSON.stringify(cleaned));
    } catch {
      // ignore storage errors
    }
  }
  return cleaned;
}

export function saveOrders(orders: Order[]): boolean {
  return writeLocalJson(KEYS.orders, orders);
}

export function getMyOrderIds(): string[] {
  return readLocalJson<string[]>(KEYS.myOrderIds, []);
}

export function getNotifications(): CustomerNotification[] {
  const myIds = new Set(getMyOrderIds());
  if (myIds.size === 0) return [];
  return readLocalJson<CustomerNotification[]>(KEYS.notifications, []).filter(
    (n) => myIds.has(n.orderId)
  );
}

export function markAllNotificationsRead(): void {
  const list = getNotifications().map((item) => ({ ...item, read: true }));
  writeLocalJson(KEYS.notifications, list);
}

export function clearNotifications(): void {
  writeLocalJson(KEYS.notifications, []);
}

function pushNotification(
  orderId: string,
  status: OrderStatus,
  title: string,
  message: string
): void {
  const list = getNotifications();
  const next: CustomerNotification = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    orderId,
    status,
    title,
    message,
    timestamp: new Date().toISOString(),
    read: false,
  };
  writeLocalJson(KEYS.notifications, [next, ...list].slice(0, 30));
}

export interface CreateOrderInput {
  orderId?: string;
  pkg: TopUpPackage;
  quantity?: number;
  playerUid: string;
  playerIgn?: string;
  identifierLabel?: string;
  customerName: string;
  whatsapp: string;
  transactionRef: string;
  screenshotFileName: string;
  gmailDeliveryStatus: GmailDeliveryStatus;
  gmailRecipient?: string;
}

export function createOrder(input: CreateOrderInput): {
  order: Order;
  saved: boolean;
} {
  const existing = getOrders();
  const existingIds = new Set(existing.map((o) => o.id));
  let id = input.orderId || generateOrderId();
  while (existingIds.has(id)) {
    id = generateOrderId();
  }

  const now = new Date().toISOString();
  const qty = Math.max(1, Math.min(99, Math.floor(input.quantity ?? 1)));
  const totalAmountNpr = input.pkg.priceNpr * qty;
  const displayPackageName =
    qty > 1 ? `${input.pkg.name} × ${qty}` : input.pkg.name;
  const receiptNote = "Order received and awaiting manual verification.";

  const order: Order = {
    id,
    packageId: input.pkg.id,
    packageName: displayPackageName,
    quantity: qty,
    category: input.pkg.category,
    playerUid: input.playerUid.trim(),
    playerIgn: input.playerIgn?.trim() || undefined,
    identifierLabel: input.identifierLabel?.trim() || undefined,
    customerName: input.customerName.trim(),
    whatsapp: input.whatsapp.trim(),
    paymentMethod: "fonepay_qr",
    amountNpr: totalAmountNpr,
    transactionRef: input.transactionRef.trim(),
    screenshotFileName: input.screenshotFileName,
    gmailDeliveryStatus: input.gmailDeliveryStatus,
    gmailRecipient: input.gmailRecipient,
    status: "pending",
    statusNote: receiptNote,
    createdAt: now,
    updatedAt: now,
    statusHistory: [
      {
        status: "pending",
        note: receiptNote,
        timestamp: now,
      },
    ],
    isCustomerOwned: true,
  };

  const saved = saveOrders([order, ...existing]);

  if (saved) {
    const myIds = getMyOrderIds();
    writeLocalJson(
      KEYS.myOrderIds,
      [id, ...myIds.filter((x) => x !== id)].slice(0, 20)
    );
    pushNotification(
      order.id,
      "pending",
      "Order placed",
      `${order.id} (${order.packageName}) is pending manual verification.`
    );
  }

  return { order, saved };
}

export function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  note?: string
): Order | null {
  const orders = getOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) return null;

  const now = new Date().toISOString();
  const defaultNotes: Record<OrderStatus, string> = {
    pending: "Order returned to pending verification.",
    processing: "Payment approved. Crediting top-up to your account.",
    completed: "Top-up completed and delivered.",
    rejected:
      "Payment could not be verified. Contact WhatsApp support with your receipt.",
  };

  const finalNote = note?.trim() || defaultNotes[status];

  const updated: Order = {
    ...target,
    status,
    statusNote: finalNote,
    updatedAt: now,
    statusHistory: [
      ...target.statusHistory,
      {
        status,
        note: finalNote,
        timestamp: now,
      },
    ],
  };

  const nextOrders = orders.map((o) => (o.id === orderId ? updated : o));
  saveOrders(nextOrders);

  const titles: Record<OrderStatus, string> = {
    pending: "Order pending",
    processing: "Payment approved",
    completed: "Order completed",
    rejected: "Order rejected",
  };

  if (getMyOrderIds().includes(orderId)) {
    pushNotification(orderId, status, titles[status], `${orderId}: ${finalNote}`);
  }
  return updated;
}

export function updateOrderGmailDelivery(
  orderId: string,
  gmailDeliveryStatus: GmailDeliveryStatus
): Order | null {
  const orders = getOrders();
  const target = orders.find((o) => o.id === orderId);
  if (!target) return null;

  const updated: Order = {
    ...target,
    gmailDeliveryStatus,
    updatedAt: new Date().toISOString(),
  };

  const nextOrders = orders.map((o) => (o.id === orderId ? updated : o));
  saveOrders(nextOrders);
  return updated;
}

export function deleteOrder(orderId: string): void {
  const orders = getOrders().filter((o) => o.id !== orderId);
  saveOrders(orders);
}

export function exportDatabaseBackup(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: 6,
      orders: getOrders(),
      categories: getCategories(),
      packages: getPackages(),
      promotions: getPromotions(),
      settings: getSettings(),
    },
    null,
    2
  );
}

export function importDatabaseBackup(rawJson: string): {
  ok: boolean;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "Invalid JSON format." };
    }
    if (Array.isArray(parsed.orders)) {
      saveOrders(parsed.orders as Order[]);
    }
    if (Array.isArray(parsed.categories)) {
      saveCategories(parsed.categories as ProductCategory[], true);
    }
    if (Array.isArray(parsed.packages)) {
      savePackages(parsed.packages as TopUpPackage[], true);
    }
    if (Array.isArray(parsed.promotions)) {
      savePromotions(parsed.promotions as Promotion[], true);
    }
    if (parsed.settings && typeof parsed.settings === "object") {
      saveSettings(
        {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
          theme: {
            ...DEFAULT_THEME,
            ...(parsed.settings.theme || {}),
          },
        },
        true
      );
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not parse backup file." };
  }
}

export function formatNpr(amount: number): string {
  return `NPR ${amount.toLocaleString("en-NP")}`;
}

export function maskCustomerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    const first = parts[0];
    if (first.length <= 2) return first;
    return `${first.slice(0, 2)}${"*".repeat(Math.min(4, first.length - 2))}`;
  }
  return `${parts[0]} ${parts[1][0]}.`;
}

export function formatRelativeTime(iso: string, nowMs?: number | null): string {
  if (!nowMs) {
    return iso.slice(0, 10);
  }
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
