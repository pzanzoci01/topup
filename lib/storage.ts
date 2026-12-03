import { DEFAULT_PACKAGES, DEFAULT_SETTINGS, SEED_ORDERS } from "./catalog";
import type {
  CustomerNotification,
  GmailDeliveryStatus,
  Order,
  OrderStatus,
  StoreSettings,
  TopUpPackage,
} from "./types";

const KEYS = {
  orders: "km_topup_orders_v3",
  packages: "km_topup_packages_v3",
  settings: "km_topup_settings_v4",
  notifications: "km_topup_notifications_v3",
  unpublishedCms: "km_topup_unpublished_cms_v1",
  myOrderIds: "km_topup_my_order_ids_v3",
} as const;

export const STORE_SYNC_EVENT = "km-topup-store-updated";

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

export function getPackages(): TopUpPackage[] {
  const stored = readLocalJson<TopUpPackage[] | null>(KEYS.packages, null);
  if (!stored || stored.length === 0) {
    return DEFAULT_PACKAGES;
  }
  return stored;
}

export function savePackages(
  packages: TopUpPackage[],
  markUnpublished = true
): void {
  if (isBrowser() && markUnpublished) {
    window.localStorage.setItem(KEYS.unpublishedCms, "1");
  }
  writeLocalJson(KEYS.packages, packages);
}

export function getSettings(): StoreSettings {
  const stored = readLocalJson<Partial<StoreSettings> | null>(
    KEYS.settings,
    null
  );
  if (!stored) {
    return DEFAULT_SETTINGS;
  }
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(
  settings: StoreSettings,
  markUnpublished = true
): void {
  if (isBrowser() && markUnpublished) {
    window.localStorage.setItem(KEYS.unpublishedCms, "1");
  }
  writeLocalJson(KEYS.settings, settings);
}

export function hasUnpublishedCmsChanges(): boolean {
  if (!isBrowser()) return false;
  return window.localStorage.getItem(KEYS.unpublishedCms) === "1";
}

export function clearUnpublishedCmsChanges(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(KEYS.unpublishedCms);
  notifyStoreChanged();
}

export function getOrders(): Order[] {
  const stored = readLocalJson<Order[] | null>(KEYS.orders, null);
  if (!stored) {
    if (isBrowser()) {
      window.localStorage.setItem(KEYS.orders, JSON.stringify(SEED_ORDERS));
    }
    return SEED_ORDERS;
  }
  return stored;
}

export function saveOrders(orders: Order[]): boolean {
  return writeLocalJson(KEYS.orders, orders);
}

export function getMyOrderIds(): string[] {
  return readLocalJson<string[]>(KEYS.myOrderIds, []);
}

export function getNotifications(): CustomerNotification[] {
  return readLocalJson<CustomerNotification[]>(KEYS.notifications, []);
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
  playerUid: string;
  playerIgn?: string;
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
  const receiptNote =
    input.gmailDeliveryStatus === "sent"
      ? "Order submitted. Payment screenshot emailed to Gmail."
      : "Order submitted. Forward screenshot on WhatsApp if Gmail is not configured.";

  const order: Order = {
    id,
    packageId: input.pkg.id,
    packageName: input.pkg.name,
    category: input.pkg.category,
    playerUid: input.playerUid.trim(),
    playerIgn: input.playerIgn?.trim() || undefined,
    customerName: input.customerName.trim(),
    whatsapp: input.whatsapp.trim(),
    paymentMethod: "fonepay_qr",
    amountNpr: input.pkg.priceNpr,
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
    processing: "Payment approved. Crediting diamonds to your UID.",
    completed: "Top-up completed and delivered to your UID.",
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

  pushNotification(orderId, status, titles[status], `${orderId}: ${finalNote}`);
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
      version: 4,
      orders: getOrders(),
      packages: getPackages(),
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
    if (Array.isArray(parsed.packages)) {
      savePackages(parsed.packages as TopUpPackage[], true);
    }
    if (parsed.settings && typeof parsed.settings === "object") {
      saveSettings({ ...DEFAULT_SETTINGS, ...parsed.settings }, true);
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not parse backup file." };
  }
}

export function resetDemoData(): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(KEYS.orders, JSON.stringify(SEED_ORDERS));
  window.localStorage.removeItem(KEYS.packages);
  window.localStorage.removeItem(KEYS.settings);
  window.localStorage.removeItem(KEYS.unpublishedCms);
  window.localStorage.setItem(KEYS.notifications, JSON.stringify([]));
  window.localStorage.setItem(KEYS.myOrderIds, JSON.stringify([]));
  notifyStoreChanged();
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
