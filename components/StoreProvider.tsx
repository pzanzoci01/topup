"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Toast } from "@heroui/react";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKAGES,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
  SEED_ORDERS,
} from "@/lib/catalog";
import { syncStoreViaServerApi } from "@/lib/githubCms";
import {
  clearNotifications as clearStoredNotifications,
  createOrder as createStoredOrder,
  deleteOrder as deleteStoredOrder,
  getCategories,
  getLastRemoteSyncAt,
  getMyOrderIds,
  getNotifications,
  getOrders,
  getPackages,
  getPromotions,
  getSettings,
  hasPendingRemoteSync,
  importDatabaseBackup,
  markAllNotificationsRead as markStoredNotificationsRead,
  markRemoteSyncedNow,
  REMOTE_SYNC_INTERVAL_MS,
  saveCategories as saveStoredCategories,
  savePackages as saveStoredPackages,
  savePromotions as saveStoredPromotions,
  saveSettings as saveStoredSettings,
  STORE_SYNC_EVENT,
  updateOrderGmailDelivery as updateStoredOrderGmailDelivery,
  updateOrderStatus as updateStoredOrderStatus,
  type CreateOrderInput,
} from "@/lib/storage";
import type {
  CustomerNotification,
  GmailDeliveryStatus,
  Order,
  OrderStatus,
  ProductCategory,
  Promotion,
  PublicStoreConfig,
  ServerCmsStatus,
  SessionUser,
  StoreSettings,
  ThemeFont,
  TopUpPackage,
} from "@/lib/types";

const FONT_VAR_MAP: Record<ThemeFont, string> = {
  geist: "var(--font-geist-sans)",
  outfit: "var(--font-outfit)",
  jakarta: "var(--font-jakarta)",
  space: "var(--font-space)",
};

interface StoreContextValue {
  hydrated: boolean;
  authChecked: boolean;
  nowMs: number | null;
  packages: TopUpPackage[];
  categories: ProductCategory[];
  promotions: Promotion[];
  orders: Order[];
  settings: StoreSettings;
  notifications: CustomerNotification[];
  myOrderIds: string[];
  sessionUser: SessionUser | null;
  cmsStatus: ServerCmsStatus | null;
  hasPendingSync: boolean;
  lastSyncedAt: number;
  lastSyncError: string | null;
  syncingNow: boolean;
  unreadCount: number;
  placeOrder: (input: CreateOrderInput) => { order: Order; saved: boolean };
  setOrderStatus: (
    orderId: string,
    status: OrderStatus,
    note?: string
  ) => Order | null;
  setOrderGmailDelivery: (
    orderId: string,
    status: GmailDeliveryStatus
  ) => Order | null;
  removeOrder: (orderId: string) => void;
  updatePackages: (next: TopUpPackage[], markPending?: boolean) => void;
  updateCategories: (next: ProductCategory[], markPending?: boolean) => void;
  updatePromotions: (next: Promotion[], markPending?: boolean) => void;
  updateSettings: (next: StoreSettings, markPending?: boolean) => void;
  saveChanges: (override?: {
    packages?: TopUpPackage[];
    categories?: ProductCategory[];
    promotions?: Promotion[];
    settings?: StoreSettings;
    forceSync?: boolean;
  }) => Promise<{ syncedRemote: boolean; message: string; error?: string }>;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  loginAdmin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  refreshSession: () => Promise<void>;
  importBackup: (raw: string) => { ok: boolean; error?: string };
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [packages, setPackages] = useState<TopUpPackage[]>(DEFAULT_PACKAGES);
  const [categories, setCategories] =
    useState<ProductCategory[]>(DEFAULT_CATEGORIES);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [orders, setOrders] = useState<Order[]>(SEED_ORDERS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [notifications, setNotifications] = useState<CustomerNotification[]>(
    []
  );
  const [myOrderIds, setMyOrderIds] = useState<string[]>([]);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [cmsStatus, setCmsStatus] = useState<ServerCmsStatus | null>(null);
  const [hasPendingSync, setHasPendingSync] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  const syncInFlightRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const syncFromStorage = useCallback(() => {
    setPackages(getPackages());
    setCategories(getCategories());
    setPromotions(getPromotions());
    setOrders(getOrders());
    setSettings(getSettings());
    setNotifications(getNotifications());
    setMyOrderIds(getMyOrderIds());
    setHasPendingSync(hasPendingRemoteSync());
    setLastSyncedAt(getLastRemoteSyncAt());
    setNowMs(Date.now());
    setHydrated(true);
  }, []);

  // Apply live theme tokens to <html> whenever settings.theme updates
  useEffect(() => {
    const theme = settings.theme || DEFAULT_THEME;
    const root = document.documentElement;
    root.dataset.theme = theme.mode;
    root.classList.toggle("dark", theme.mode !== "light");
    root.dataset.radius = theme.radius;
    root.dataset.density = theme.density;
    root.style.setProperty("--accent", theme.accent);
    root.style.setProperty(
      "--font-active",
      FONT_VAR_MAP[theme.font] || FONT_VAR_MAP.geist
    );
  }, [settings.theme]);

  const flushRemoteSync = useCallback(
    async (opts?: {
      keepalive?: boolean;
      packages?: TopUpPackage[];
      categories?: ProductCategory[];
      promotions?: Promotion[];
      settings?: StoreSettings;
    }): Promise<{ ok: boolean; error?: string; changedFilesCount?: number }> => {
      if (syncInFlightRef.current) {
        return { ok: false, error: "Sync already in progress." };
      }
      syncInFlightRef.current = true;
      if (!opts?.keepalive) setSyncingNow(true);

      try {
        const currentPackages = opts?.packages ?? getPackages();
        const currentCategories = opts?.categories ?? getCategories();
        const currentPromotions = opts?.promotions ?? getPromotions();
        const currentSettings = opts?.settings ?? getSettings();

        const res = await syncStoreViaServerApi(
          currentPackages,
          currentCategories,
          currentSettings,
          currentPromotions,
          { keepalive: opts?.keepalive }
        );

        if (res.ok && !res.skipped) {
          if (res.publishedPackages) {
            saveStoredPackages(res.publishedPackages, false);
          }
          if (res.publishedCategories) {
            saveStoredCategories(res.publishedCategories, false);
          }
          if (res.publishedPromotions) {
            saveStoredPromotions(res.publishedPromotions, false);
          }
          if (res.publishedConfig) {
            saveStoredSettings(res.publishedConfig, false);
          }
          markRemoteSyncedNow();
          setLastSyncError(null);
          syncFromStorage();
          return { ok: true, changedFilesCount: res.changedFilesCount };
        }
        return { ok: false, error: "Remote sync is not configured on server." };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Remote sync failed.";
        setLastSyncError(msg);
        return { ok: false, error: msg };
      } finally {
        syncInFlightRef.current = false;
        if (!opts?.keepalive) setSyncingNow(false);
      }
    },
    [syncFromStorage]
  );

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: SessionUser | null;
          cmsStatus?: ServerCmsStatus | null;
        };
        const authedUser = data.authenticated ? data.user || null : null;
        const status = data.authenticated ? data.cmsStatus || null : null;
        setSessionUser(authedUser);
        setCmsStatus(status);

        if (authedUser && status?.configured && hasPendingRemoteSync()) {
          void flushRemoteSync();
        }
      } else {
        setSessionUser(null);
        setCmsStatus(null);
      }
    } catch {
      setSessionUser(null);
      setCmsStatus(null);
    } finally {
      setAuthChecked(true);
    }
  }, [flushRemoteSync]);

  // Initial hydration: read live GitHub/local CMS JSON via /api/cms/data
  useEffect(() => {
    let active = true;

    const hydrateStore = async () => {
      syncFromStorage();
      await refreshSession();

      if (!hasPendingRemoteSync()) {
        try {
          const res = await fetch("/api/cms/data", { cache: "no-store" });
          if (active && res.ok) {
            const payload = (await res.json()) as {
              packages?: TopUpPackage[] | null;
              categories?: ProductCategory[] | null;
              promotions?: Promotion[] | null;
              config?: Partial<PublicStoreConfig> | null;
            };

            if (Array.isArray(payload.packages) && payload.packages.length > 0) {
              setPackages(payload.packages);
              saveStoredPackages(payload.packages, false);
            }

            if (
              Array.isArray(payload.categories) &&
              payload.categories.length > 0
            ) {
              setCategories(payload.categories);
              saveStoredCategories(payload.categories, false);
            }

            if (Array.isArray(payload.promotions)) {
              setPromotions(payload.promotions);
              saveStoredPromotions(payload.promotions, false);
            }

            if (payload.config) {
              const mergedSettings: StoreSettings = {
                ...DEFAULT_SETTINGS,
                ...payload.config,
                theme: {
                  ...DEFAULT_THEME,
                  ...(payload.config.theme || {}),
                },
              };
              setSettings(mergedSettings);
              saveStoredSettings(mergedSettings, false);
            }
          }
        } catch {
          // fallback to defaults / localStorage
        }
      }
    };

    queueMicrotask(() => {
      if (active) void hydrateStore();
    });

    const tick = window.setInterval(() => setNowMs(Date.now()), 30_000);
    const onCustomSync = () => syncFromStorage();
    const onStorageSync = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith("km_topup_")) {
        syncFromStorage();
      }
    };

    window.addEventListener(STORE_SYNC_EVENT, onCustomSync);
    window.addEventListener("storage", onStorageSync);
    return () => {
      active = false;
      window.clearInterval(tick);
      window.removeEventListener(STORE_SYNC_EVENT, onCustomSync);
      window.removeEventListener("storage", onStorageSync);
    };
  }, [syncFromStorage, refreshSession]);

  // Automatic 1-hour batch sync + flush when closing/hiding the site
  useEffect(() => {
    if (!sessionUser || !cmsStatus?.configured) return;

    const hourlyCheck = window.setInterval(() => {
      if (!hasPendingRemoteSync()) return;
      const elapsed = Date.now() - getLastRemoteSyncAt();
      if (elapsed >= REMOTE_SYNC_INTERVAL_MS) {
        void flushRemoteSync();
      }
    }, 5 * 60 * 1000);

    const flushOnLeave = () => {
      if (!hasPendingRemoteSync()) return;
      void flushRemoteSync({ keepalive: true });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushOnLeave();
      }
    };

    window.addEventListener("pagehide", flushOnLeave);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(hourlyCheck);
      window.removeEventListener("pagehide", flushOnLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [sessionUser, cmsStatus, flushRemoteSync]);

  const placeOrder = useCallback(
    (input: CreateOrderInput) => {
      const result = createStoredOrder(input);
      syncFromStorage();
      return result;
    },
    [syncFromStorage]
  );

  const setOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, note?: string) => {
      const updated = updateStoredOrderStatus(orderId, status, note);
      syncFromStorage();
      return updated;
    },
    [syncFromStorage]
  );

  const setOrderGmailDelivery = useCallback(
    (orderId: string, status: GmailDeliveryStatus) => {
      const updated = updateStoredOrderGmailDelivery(orderId, status);
      syncFromStorage();
      return updated;
    },
    [syncFromStorage]
  );

  const removeOrder = useCallback(
    (orderId: string) => {
      deleteStoredOrder(orderId);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updatePackages = useCallback(
    (next: TopUpPackage[], markPending = true) => {
      saveStoredPackages(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updateCategories = useCallback(
    (next: ProductCategory[], markPending = true) => {
      saveStoredCategories(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updatePromotions = useCallback(
    (next: Promotion[], markPending = true) => {
      saveStoredPromotions(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updateSettings = useCallback(
    (next: StoreSettings, markPending = true) => {
      saveStoredSettings(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  /**
   * Local-first save:
   * - Always persists immediately to localStorage.
   * - Syncs immediately with an HMAC signature when new images were uploaded
   *   (avoids browser 64KB keepalive cap), when forceSync is true, or when >= 1 hour
   *   has elapsed since the previous sync.
   * - Otherwise batches changes for automatic hourly or on-close sync.
   */
  const saveChanges = useCallback(
    async (override?: {
      packages?: TopUpPackage[];
      categories?: ProductCategory[];
      promotions?: Promotion[];
      settings?: StoreSettings;
      forceSync?: boolean;
    }): Promise<{ syncedRemote: boolean; message: string; error?: string }> => {
      const nextPackages = override?.packages ?? getPackages();
      const nextCategories = override?.categories ?? getCategories();
      const nextPromotions = override?.promotions ?? getPromotions();
      const nextSettings = override?.settings ?? getSettings();

      saveStoredPackages(nextPackages, true);
      saveStoredCategories(nextCategories, true);
      saveStoredPromotions(nextPromotions, true);
      saveStoredSettings(nextSettings, true);
      syncFromStorage();

      if (!sessionUser) {
        return {
          syncedRemote: false,
          message: "Saved locally. Sign in as admin to sync.",
        };
      }

      const hasPendingImageUpload =
        nextPackages.some((p) => p.image.startsWith("data:image/")) ||
        nextSettings.fonepayQrUrl.startsWith("data:image/") ||
        Boolean(nextSettings.logoUrl?.startsWith("data:image/")) ||
        Boolean(nextSettings.heroImageUrl?.startsWith("data:image/")) ||
        nextPromotions.some(
          (pr) =>
            Boolean(pr.desktopImage?.startsWith("data:image/")) ||
            Boolean(pr.mobileImage?.startsWith("data:image/"))
        );

      const elapsed = Date.now() - getLastRemoteSyncAt();
      const shouldSyncNow =
        Boolean(override?.forceSync) ||
        hasPendingImageUpload ||
        elapsed >= REMOTE_SYNC_INTERVAL_MS;

      if (!cmsStatus?.configured && !override?.forceSync && !hasPendingImageUpload) {
        const missing = cmsStatus?.missingVars?.length
          ? ` Missing env: ${cmsStatus.missingVars.join(", ")}.`
          : "";
        return {
          syncedRemote: false,
          message: `Saved locally.${missing}`,
        };
      }

      if (shouldSyncNow) {
        const result = await flushRemoteSync({
          packages: nextPackages,
          categories: nextCategories,
          promotions: nextPromotions,
          settings: nextSettings,
        });
        if (result.ok) {
          return {
            syncedRemote: true,
            message:
              typeof result.changedFilesCount === "number" &&
              result.changedFilesCount === 0
                ? "Saved. Already up to date."
                : "Saved and synced.",
          };
        }
        return {
          syncedRemote: false,
          message: result.error
            ? `Saved locally. Sync error: ${result.error}`
            : "Saved locally. Sync will retry automatically.",
          error: result.error,
        };
      }

      return {
        syncedRemote: false,
        message:
          "Saved locally. Queued for automatic sync (click Save in top bar to sync now).",
      };
    },
    [sessionUser, cmsStatus, flushRemoteSync, syncFromStorage]
  );

  const markNotificationsRead = useCallback(() => {
    markStoredNotificationsRead();
    syncFromStorage();
  }, [syncFromStorage]);

  const clearNotifications = useCallback(() => {
    clearStoredNotifications();
    syncFromStorage();
  }, [syncFromStorage]);

  const loginAdmin = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => null)) as {
        authenticated?: boolean;
        user?: SessionUser;
        cmsStatus?: ServerCmsStatus;
        error?: string;
      } | null;

      if (!res.ok || !data?.authenticated || !data.user) {
        return {
          ok: false,
          error: data?.error || "Invalid email or password.",
        };
      }

      setSessionUser(data.user);
      setCmsStatus(data.cmsStatus || null);
      setAuthChecked(true);
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not reach authentication server." };
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    if (hasPendingRemoteSync() && cmsStatus?.configured) {
      await flushRemoteSync();
    }
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setSessionUser(null);
      setCmsStatus(null);
    }
  }, [cmsStatus, flushRemoteSync]);

  const importBackup = useCallback(
    (raw: string) => {
      const res = importDatabaseBackup(raw);
      syncFromStorage();
      return res;
    },
    [syncFromStorage]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      hydrated,
      authChecked,
      nowMs,
      packages,
      categories,
      promotions,
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasPendingSync,
      lastSyncedAt,
      lastSyncError,
      syncingNow,
      unreadCount,
      placeOrder,
      setOrderStatus,
      setOrderGmailDelivery,
      removeOrder,
      updatePackages,
      updateCategories,
      updatePromotions,
      updateSettings,
      saveChanges,
      markNotificationsRead,
      clearNotifications,
      loginAdmin,
      logoutAdmin,
      refreshSession,
      importBackup,
    }),
    [
      hydrated,
      authChecked,
      nowMs,
      packages,
      categories,
      promotions,
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasPendingSync,
      lastSyncedAt,
      lastSyncError,
      syncingNow,
      unreadCount,
      placeOrder,
      setOrderStatus,
      setOrderGmailDelivery,
      removeOrder,
      updatePackages,
      updateCategories,
      updatePromotions,
      updateSettings,
      saveChanges,
      markNotificationsRead,
      clearNotifications,
      loginAdmin,
      logoutAdmin,
      refreshSession,
      importBackup,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      <Toast.Provider
        placement={isMobileViewport ? "top" : "bottom end"}
        maxVisibleToasts={3}
      />
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
