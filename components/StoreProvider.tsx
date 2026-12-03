"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DEFAULT_PACKAGES, DEFAULT_SETTINGS, SEED_ORDERS } from "@/lib/catalog";
import {
  clearNotifications as clearStoredNotifications,
  clearUnpublishedCmsChanges,
  createOrder as createStoredOrder,
  deleteOrder as deleteStoredOrder,
  getMyOrderIds,
  getNotifications,
  getOrders,
  getPackages,
  getSettings,
  hasUnpublishedCmsChanges,
  importDatabaseBackup,
  markAllNotificationsRead as markStoredNotificationsRead,
  resetDemoData as resetStoredDemoData,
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
  PublicStoreConfig,
  ServerCmsStatus,
  SessionUser,
  StoreSettings,
  TopUpPackage,
} from "@/lib/types";

interface StoreContextValue {
  hydrated: boolean;
  authChecked: boolean;
  nowMs: number | null;
  packages: TopUpPackage[];
  orders: Order[];
  settings: StoreSettings;
  notifications: CustomerNotification[];
  myOrderIds: string[];
  sessionUser: SessionUser | null;
  cmsStatus: ServerCmsStatus | null;
  hasUnpublishedChanges: boolean;
  unreadCount: number;
  placeOrder: (input: CreateOrderInput) => { order: Order; saved: boolean };
  setOrderStatus: (
    orderId: string,
    status: OrderStatus,
    note?: string
  ) => Order | null;
  removeOrder: (orderId: string) => void;
  updatePackages: (next: TopUpPackage[], markUnpublished?: boolean) => void;
  updateSettings: (next: StoreSettings, markUnpublished?: boolean) => void;
  markCmsPublished: () => void;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  loginAdmin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  refreshSession: () => Promise<void>;
  importBackup: (raw: string) => { ok: boolean; error?: string };
  resetDemo: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [packages, setPackages] = useState<TopUpPackage[]>(DEFAULT_PACKAGES);
  const [orders, setOrders] = useState<Order[]>(SEED_ORDERS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [notifications, setNotifications] = useState<CustomerNotification[]>(
    []
  );
  const [myOrderIds, setMyOrderIds] = useState<string[]>([]);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [cmsStatus, setCmsStatus] = useState<ServerCmsStatus | null>(null);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);

  const syncFromStorage = useCallback(() => {
    setPackages(getPackages());
    setOrders(getOrders());
    setSettings(getSettings());
    setNotifications(getNotifications());
    setMyOrderIds(getMyOrderIds());
    setHasUnpublishedChanges(hasUnpublishedCmsChanges());
    setNowMs(Date.now());
    setHydrated(true);
  }, []);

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
        setSessionUser(data.authenticated ? data.user || null : null);
        setCmsStatus(data.authenticated ? data.cmsStatus || null : null);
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
  }, []);

  useEffect(() => {
    let active = true;

    const hydrateStore = async () => {
      syncFromStorage();
      await refreshSession();

      if (!hasUnpublishedCmsChanges()) {
        try {
          const [catRes, cfgRes] = await Promise.all([
            fetch("/data/catalog.json", { cache: "no-store" }),
            fetch("/data/store-config.json", { cache: "no-store" }),
          ]);

          if (active && catRes.ok) {
            const remoteCatalog = (await catRes.json()) as TopUpPackage[];
            if (Array.isArray(remoteCatalog) && remoteCatalog.length > 0) {
              setPackages(remoteCatalog);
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

    const interval = window.setInterval(() => setNowMs(Date.now()), 30_000);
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
      window.clearInterval(interval);
      window.removeEventListener(STORE_SYNC_EVENT, onCustomSync);
      window.removeEventListener("storage", onStorageSync);
    };
  }, [syncFromStorage, refreshSession]);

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
    (next: TopUpPackage[], markUnpublished = true) => {
      saveStoredPackages(next, markUnpublished);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updateSettings = useCallback(
    (next: StoreSettings, markUnpublished = true) => {
      saveStoredSettings(next, markUnpublished);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const markCmsPublished = useCallback(() => {
    clearUnpublishedCmsChanges();
    syncFromStorage();
  }, [syncFromStorage]);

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
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setSessionUser(null);
      setCmsStatus(null);
    }
  }, []);

  const importBackup = useCallback(
    (raw: string) => {
      const res = importDatabaseBackup(raw);
      syncFromStorage();
      return res;
    },
    [syncFromStorage]
  );

  const resetDemo = useCallback(() => {
    resetStoredDemoData();
    syncFromStorage();
  }, [syncFromStorage]);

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
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasUnpublishedChanges,
      unreadCount,
      placeOrder,
      setOrderStatus,
      removeOrder,
      updatePackages,
      updateSettings,
      markCmsPublished,
      markNotificationsRead,
      clearNotifications,
      loginAdmin,
      logoutAdmin,
      refreshSession,
      importBackup,
      resetDemo,
    }),
    [
      hydrated,
      authChecked,
      nowMs,
      packages,
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasUnpublishedChanges,
      unreadCount,
      placeOrder,
      setOrderStatus,
      removeOrder,
      updatePackages,
      updateSettings,
      markCmsPublished,
      markNotificationsRead,
      clearNotifications,
      loginAdmin,
      logoutAdmin,
      refreshSession,
      importBackup,
      resetDemo,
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
