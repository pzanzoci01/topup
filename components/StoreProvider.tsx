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
  getSettings,
  hasPendingRemoteSync,
  importDatabaseBackup,
  markAllNotificationsRead as markStoredNotificationsRead,
  markRemoteSyncedNow,
  REMOTE_SYNC_INTERVAL_MS,
  saveCategories as saveStoredCategories,
  savePackages as saveStoredPackages,
  saveSettings as saveStoredSettings,
  STORE_SYNC_EVENT,
  updateOrderStatus as updateStoredOrderStatus,
  type CreateOrderInput,
} from "@/lib/storage";
import type {
  CustomerNotification,
  Order,
  OrderStatus,
  ProductCategory,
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
  orders: Order[];
  settings: StoreSettings;
  notifications: CustomerNotification[];
  myOrderIds: string[];
  sessionUser: SessionUser | null;
  cmsStatus: ServerCmsStatus | null;
  hasPendingSync: boolean;
  lastSyncedAt: number;
  syncingNow: boolean;
  unreadCount: number;
  placeOrder: (input: CreateOrderInput) => { order: Order; saved: boolean };
  setOrderStatus: (
    orderId: string,
    status: OrderStatus,
    note?: string
  ) => Order | null;
  removeOrder: (orderId: string) => void;
  updatePackages: (next: TopUpPackage[], markPending?: boolean) => void;
  updateCategories: (next: ProductCategory[], markPending?: boolean) => void;
  updateSettings: (next: StoreSettings, markPending?: boolean) => void;
  saveChanges: (override?: {
    packages?: TopUpPackage[];
    categories?: ProductCategory[];
    settings?: StoreSettings;
  }) => Promise<{ syncedRemote: boolean; message: string }>;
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
  const [syncingNow, setSyncingNow] = useState(false);

  const syncInFlightRef = useRef(false);

  const syncFromStorage = useCallback(() => {
    setPackages(getPackages());
    setCategories(getCategories());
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
      settings?: StoreSettings;
    }): Promise<boolean> => {
      if (syncInFlightRef.current) return false;
      syncInFlightRef.current = true;
      if (!opts?.keepalive) setSyncingNow(true);

      try {
        const currentPackages = opts?.packages ?? getPackages();
        const currentCategories = opts?.categories ?? getCategories();
        const currentSettings = opts?.settings ?? getSettings();

        const res = await syncStoreViaServerApi(
          currentPackages,
          currentCategories,
          currentSettings,
          { keepalive: opts?.keepalive }
        );

        if (res.ok && !res.skipped) {
          if (res.publishedPackages) {
            saveStoredPackages(res.publishedPackages, false);
          }
          if (res.publishedCategories) {
            saveStoredCategories(res.publishedCategories, false);
          }
          if (res.publishedConfig) {
            saveStoredSettings(res.publishedConfig, false);
          }
          markRemoteSyncedNow();
          syncFromStorage();
          return true;
        }
        return false;
      } catch {
        return false;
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

        // When an authorized user opens the site with queued local edits, sync them cleanly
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

  // Initial hydration + remote JSON load (when no local pending edits)
  useEffect(() => {
    let active = true;

    const hydrateStore = async () => {
      syncFromStorage();
      await refreshSession();

      if (!hasPendingRemoteSync()) {
        try {
          const [catRes, catsRes, cfgRes] = await Promise.all([
            fetch("/data/catalog.json", { cache: "no-store" }),
            fetch("/data/categories.json", { cache: "no-store" }),
            fetch("/data/store-config.json", { cache: "no-store" }),
          ]);

          if (active && catRes.ok) {
            const remoteCatalog = (await catRes.json()) as TopUpPackage[];
            if (Array.isArray(remoteCatalog) && remoteCatalog.length > 0) {
              setPackages(remoteCatalog);
            }
          }

          if (active && catsRes.ok) {
            const remoteCategories = (await catsRes.json()) as ProductCategory[];
            if (Array.isArray(remoteCategories) && remoteCategories.length > 0) {
              setCategories(remoteCategories);
            }
          }

          if (active && cfgRes.ok) {
            const remoteConfig =
              (await cfgRes.json()) as Partial<PublicStoreConfig>;
            const localSettings = getSettings();
            setSettings({
              ...DEFAULT_SETTINGS,
              ...localSettings,
              ...remoteConfig,
              theme: {
                ...DEFAULT_THEME,
                ...(localSettings.theme || {}),
                ...(remoteConfig.theme || {}),
              },
            });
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

  // Automatic 1-hour batch sync + guaranteed flush when closing/leaving the site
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

  const updateSettings = useCallback(
    (next: StoreSettings, markPending = true) => {
      saveStoredSettings(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  /**
   * Local-first save: always saves immediately in browser localStorage, then
   * syncs remotely with an HMAC signature only if >= 1 hour has passed since
   * the previous sync (otherwise batched for hourly / on-close sync).
   */
  const saveChanges = useCallback(
    async (override?: {
      packages?: TopUpPackage[];
      categories?: ProductCategory[];
      settings?: StoreSettings;
    }): Promise<{ syncedRemote: boolean; message: string }> => {
      const nextPackages = override?.packages ?? getPackages();
      const nextCategories = override?.categories ?? getCategories();
      const nextSettings = override?.settings ?? getSettings();

      saveStoredPackages(nextPackages, true);
      saveStoredCategories(nextCategories, true);
      saveStoredSettings(nextSettings, true);
      syncFromStorage();

      if (!sessionUser || !cmsStatus?.configured) {
        return {
          syncedRemote: false,
          message: "Saved locally.",
        };
      }

      const elapsed = Date.now() - getLastRemoteSyncAt();
      if (elapsed >= REMOTE_SYNC_INTERVAL_MS) {
        const synced = await flushRemoteSync({
          packages: nextPackages,
          categories: nextCategories,
          settings: nextSettings,
        });
        return {
          syncedRemote: synced,
          message: synced
            ? "Saved and synced."
            : "Saved locally. Will retry sync automatically.",
        };
      }

      return {
        syncedRemote: false,
        message: "Saved locally. Queued for automatic hourly or on-close sync.",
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
    // Flush any pending signed changes before signing out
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
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasPendingSync,
      lastSyncedAt,
      syncingNow,
      unreadCount,
      placeOrder,
      setOrderStatus,
      removeOrder,
      updatePackages,
      updateCategories,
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
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasPendingSync,
      lastSyncedAt,
      syncingNow,
      unreadCount,
      placeOrder,
      setOrderStatus,
      removeOrder,
      updatePackages,
      updateCategories,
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
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
