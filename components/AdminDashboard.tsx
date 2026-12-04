"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@heroui/react";
import {
  CircleCheckFill,
  CircleExclamationFill,
  Persons,
} from "@gravity-ui/icons";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  ArrowUpIcon,
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  DatabaseIcon,
  DesktopIcon,
  DeviceMobileIcon,
  DownloadSimpleIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  EyeSlashIcon,
  FloppyDiskIcon,
  ListIcon,
  LockKeyIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  PackageIcon,
  PaletteIcon,
  PencilSimpleIcon,
  PlusIcon,
  QrCodeIcon,
  ReceiptIcon,
  SignOutIcon,
  SpinnerGapIcon,
  TagIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  WhatsappLogoIcon,
  XCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { AdminPromotionsSection } from "@/components/AdminPromotionsSection";
import { BrandMark } from "@/components/BrandMark";
import { StatusBadge } from "@/components/StatusBadge";
import { useStore } from "@/components/StoreProvider";
import {
  convertImageToWebP,
  resolveCmsMediaUrl,
} from "@/lib/githubCms";
import {
  getPromotionStats,
  isOtherGamesCategory,
  resolveCategoryCoverImage,
  sortCategoriesForDisplay,
} from "@/lib/promotions";
import {
  exportDatabaseBackup,
  formatNpr,
  formatRelativeTime,
  STORE_SYNC_EVENT,
} from "@/lib/storage";
import type {
  CheckoutFormPreset,
  HomepageLayout,
  Order,
  OrderStatus,
  ProductCategory,
  Promotion,
  SafeTeamMember,
  StoreSettings,
  ThemeDensity,
  ThemeFont,
  ThemeMode,
  ThemeRadius,
  TopUpPackage,
} from "@/lib/types";

type AdminSection =
  | "orders"
  | "products"
  | "promotions"
  | "qr"
  | "appearance"
  | "team"
  | "backup";
type OrderFilter = "all" | OrderStatus;

const SECTION_TITLES: Record<AdminSection, string> = {
  orders: "Orders",
  products: "Products",
  promotions: "Promotions",
  qr: "QR & Email",
  appearance: "Appearance",
  team: "Team & Admins",
  backup: "Backup",
};

const ACCENT_PRESETS = [
  { name: "Amber Gold", hex: "#f59e0b" },
  { name: "Orange", hex: "#f97316" },
  { name: "Cobalt", hex: "#2563eb" },
  { name: "Sky", hex: "#0284c7" },
  { name: "Emerald", hex: "#059669" },
  { name: "Crimson", hex: "#dc2626" },
  { name: "Slate", hex: "#475569" },
];

const FONT_OPTIONS: { key: ThemeFont; label: string; sample: string }[] = [
  { key: "geist", label: "Geist", sample: "Crisp technical sans" },
  { key: "outfit", label: "Outfit", sample: "Modern geometric gaming" },
  { key: "jakarta", label: "Plus Jakarta Sans", sample: "Balanced storefront" },
  { key: "space", label: "Space Grotesk", sample: "Distinctive esports type" },
];

function slugifyCategory(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || `cat-${Date.now().toString(36)}`
  );
}

export function AdminDashboard() {
  const {
    authChecked,
    nowMs,
    sessionUser,
    orders,
    packages,
    categories,
    promotions,
    settings,
    hasPendingSync,
    dirtyAreas,
    lastSyncError,
    syncingNow,
    loginAdmin,
    logoutAdmin,
    setOrderStatus,
    removeOrder,
    updateSettings,
    updatePackages,
    updateCategories,
    updatePromotions,
    discardChanges,
    saveChanges,
    importBackup,
  } = useStore();

  const router = useRouter();

  // Pending navigation target when blocking due to unsaved changes
  type PendingNavAction =
    | { type: "section"; section: AdminSection }
    | { type: "store" }
    | { type: "logout" };
  const [pendingNav, setPendingNav] = useState<PendingNavAction | null>(null);

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Layout & navigation state
  const [activeSection, setActiveSection] = useState<AdminSection>("orders");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Orders filtering state
  const [statusFilter, setStatusFilter] = useState<OrderFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [rejectTarget, setRejectTarget] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [copiedUid, setCopiedUid] = useState("");

  // Settings & Appearance draft state (null means cleanly in sync with live store settings)
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);
  const draftSettings = settingsDraft ?? settings;
  const setDraftSettings = setSettingsDraft;
  const [appearancePreviewMode, setAppearancePreviewMode] = useState<
    "desktop" | "mobile"
  >("desktop");
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  // Products & Categories CMS state
  const [productCatFilter, setProductCatFilter] = useState<string>("all");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryPreset, setNewCategoryPreset] =
    useState<CheckoutFormPreset>("auto");
  const [newPkgName, setNewPkgName] = useState("");
  const [newPkgCategory, setNewPkgCategory] = useState<string>(
    categories[0]?.id || "free-fire-diamonds"
  );
  const [newPkgNpr, setNewPkgNpr] = useState("");
  const [newPkgDelivery, setNewPkgDelivery] = useState("5–10 mins");
  const [newPkgImage, setNewPkgImage] = useState("");
  const [newPkgImageInfo, setNewPkgImageInfo] = useState("");
  const [convertingNewImg, setConvertingNewImg] = useState(false);

  // Edit Product Modal state
  const [editingPkg, setEditingPkg] = useState<TopUpPackage | null>(null);
  const [editImageInfo, setEditImageInfo] = useState("");
  const [convertingEditImg, setConvertingEditImg] = useState(false);

  // Team & Admins management state
  const [teamMembers, setTeamMembers] = useState<SafeTeamMember[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamEmail, setTeamEmail] = useState("");
  const [teamPassword, setTeamPassword] = useState("");
  const [teamRole, setTeamRole] = useState<"admin" | "staff">("staff");
  const [teamFeedback, setTeamFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [submittingTeam, setSubmittingTeam] = useState(false);

  // Backup feedback
  const [backupMessage, setBackupMessage] = useState("");

  const backupInputRef = useRef<HTMLInputElement>(null);
  const fonepayFileRef = useRef<HTMLInputElement>(null);
  const brandLogoFileRef = useRef<HTMLInputElement>(null);
  const heroBannerFileRef = useRef<HTMLInputElement>(null);
  const newPkgFileRef = useRef<HTMLInputElement>(null);
  const editPkgFileRef = useRef<HTMLInputElement>(null);

  const canManageTeam =
    sessionUser?.role === "owner" || sessionUser?.role === "admin";

  const showNotice = (
    msg: string,
    tone: "success" | "danger" | "info" | "warning" = "success"
  ) => {
    if (tone === "danger") {
      toast.danger(msg, {
        indicator: <CircleExclamationFill className="h-4 w-4 text-[#e5484d]" />,
      });
    } else if (tone === "warning") {
      toast.warning(msg, {
        indicator: <CircleExclamationFill className="h-4 w-4 text-[#e5a93c]" />,
      });
    } else if (tone === "info") {
      toast.info(msg);
    } else {
      toast.success(msg, {
        indicator: <CircleCheckFill className="h-4 w-4 text-[#4cc38a]" />,
      });
    }
  };

  const fetchTeam = useCallback(async () => {
    setLoadingTeam(true);
    try {
      const res = await fetch("/api/team", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { members?: SafeTeamMember[] };
        setTeamMembers(data.members || []);
      }
    } finally {
      setLoadingTeam(false);
    }
  }, []);

  const promoStats = useMemo(
    () => getPromotionStats(promotions, nowMs),
    [promotions, nowMs]
  );

  const stats = useMemo(() => {
    const pending = orders.filter((o) => o.status === "pending").length;
    const processing = orders.filter((o) => o.status === "processing").length;
    const completed = orders.filter((o) => o.status === "completed");
    const completedRevenue = completed.reduce((sum, o) => sum + o.amountNpr, 0);
    return {
      total: orders.length,
      pending,
      processing,
      completedCount: completed.length,
      completedRevenue,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.whatsapp.toLowerCase().includes(q) ||
        o.playerUid.toLowerCase().includes(q) ||
        o.transactionRef.toLowerCase().includes(q) ||
        o.packageName.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const filteredProducts = useMemo(() => {
    if (productCatFilter === "all") return packages;
    return packages.filter((p) => p.category === productCatFilter);
  }, [packages, productCatFilter]);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [categories]);

  const hasDraftSettingsDiff = useMemo(
    () =>
      settingsDraft !== null &&
      JSON.stringify(settingsDraft) !== JSON.stringify(settings),
    [settingsDraft, settings]
  );

  const effectiveDirtyAreas = useMemo(() => {
    const set = new Set<string>(dirtyAreas);
    if (hasDraftSettingsDiff) set.add("settings");
    return Array.from(set);
  }, [dirtyAreas, hasDraftSettingsDiff]);

  const hasUnsavedChanges = hasPendingSync || hasDraftSettingsDiff;

  const dirtySummaryLabel = useMemo(() => {
    const labels: Record<string, string> = {
      categories: "Categories",
      products: "Products",
      promotions: "Promotions",
      settings: "Settings",
    };
    return effectiveDirtyAreas.map((a) => labels[a] || a).join(", ");
  }, [effectiveDirtyAreas]);

  // Warn before closing tab, refreshing browser, or navigating away externally
  useEffect(() => {
    if (!sessionUser || !hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [sessionUser, hasUnsavedChanges]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    const res = await loginAdmin(email, password);
    setLoggingIn(false);
    if (!res.ok) {
      setLoginError(res.error || "Invalid email or password.");
      return;
    }
    setDraftSettings(null);
    setPassword("");
  };

  const executeNavAction = (action: PendingNavAction) => {
    setMobileNavOpen(false);
    if (action.type === "section") {
      setActiveSection(action.section);
      if (action.section === "qr" || action.section === "appearance") {
        setDraftSettings(null);
      }
      if (action.section === "team") {
        void fetchTeam();
      }
    } else if (action.type === "store") {
      router.push("/");
    } else if (action.type === "logout") {
      void logoutAdmin();
    }
  };

  const requestNavAction = (action: PendingNavAction) => {
    if (action.type === "section" && action.section === activeSection) {
      setMobileNavOpen(false);
      return;
    }
    if (hasUnsavedChanges) {
      setMobileNavOpen(false);
      setPendingNav(action);
      toast.warning("You have unsaved changes", {
        description: dirtySummaryLabel
          ? `Unsaved: ${dirtySummaryLabel}. Click Save before leaving.`
          : "Click Save before leaving or discard your changes.",
        indicator: <CircleExclamationFill className="h-4 w-4 text-[#e5a93c]" />,
      });
      return;
    }
    executeNavAction(action);
  };

  const handleSwitchSection = (sec: AdminSection) => {
    requestNavAction({ type: "section", section: sec });
  };

  // Explicit manual Save button (checks local diff, publishes once)
  const handleSimpleSave = async (override?: {
    packages?: TopUpPackage[];
    categories?: ProductCategory[];
    promotions?: Promotion[];
    settings?: StoreSettings;
    forceSync?: boolean;
  }): Promise<boolean> => {
    const mergedSettings =
      override?.settings ?? (hasDraftSettingsDiff ? draftSettings : undefined);
    const res = await saveChanges({
      ...override,
      ...(mergedSettings ? { settings: mergedSettings } : {}),
    });
    if (!res.error) {
      setDraftSettings(null);
    }
    showNotice(
      res.message,
      res.error ? "danger" : res.syncedRemote ? "success" : "info"
    );
    return !res.error;
  };

  const handleDiscardAllChanges = () => {
    discardChanges();
    setDraftSettings(null);
    showNotice("Unsaved local changes discarded.", "info");
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      toast.success("Account / Player ID copied", { description: uid });
      setTimeout(() => setCopiedUid(""), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleApprove = (order: Order) => {
    setOrderStatus(
      order.id,
      "processing",
      "Payment verified and approved. Crediting top-up now."
    );
    toast.success(`Approved ${order.id}`, {
      description: "Order moved to processing.",
    });
  };

  const handleComplete = (order: Order) => {
    setOrderStatus(
      order.id,
      "completed",
      `${order.packageName} delivered to ${order.playerUid}.`
    );
    toast.success(`Completed ${order.id}`, {
      description: `${order.packageName} marked delivered.`,
    });
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setOrderStatus(
      rejectTarget.id,
      "rejected",
      rejectReason.trim() ||
      "Payment receipt or transaction reference could not be verified."
    );
    toast.warning(`Rejected ${rejectTarget.id}`);
    setRejectTarget(null);
    setRejectReason("");
  };

  // ==================== CATEGORIES MANAGER (LOCAL STAGING — CLICK SAVE TO PUBLISH) ====================
  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newCategoryName.trim();
    if (!label) return;
    const id = slugifyCategory(label);
    if (categories.some((c) => c.id === id)) {
      showNotice("Category already exists.", "warning");
      return;
    }
    const next = sortCategoriesForDisplay([
      ...categories,
      {
        id,
        name: label,
        formPreset: newCategoryPreset,
      },
    ]);
    updateCategories(next, true);
    setNewCategoryName("");
    setNewCategoryPreset("auto");
    setNewPkgCategory(id);
    showNotice(`Added "${label}". Click Save in the top bar to publish.`, "info");
  };

  const handleCategoryImageUpload = async (
    catId: string,
    file: File | undefined
  ) => {
    if (!file) return;
    try {
      const webp = await convertImageToWebP(file, 600, 0.88);
      const next = sortCategoriesForDisplay(
        categories.map((c) =>
          c.id === catId ? { ...c, image: webp.dataUrl } : c
        )
      );
      updateCategories(next, true);
      showNotice("Category cover updated locally. Click Save to publish.", "info");
    } catch {
      showNotice("Could not process category cover image.", "danger");
    }
  };

  const orderedAdminCategories = sortCategoriesForDisplay(categories);

  const categoryGroup = (cat: ProductCategory) =>
    isOtherGamesCategory(cat) ? 2 : cat.featured ? 0 : 1;

  const handleMoveCategory = (catId: string, dir: -1 | 1) => {
    const list = [...orderedAdminCategories];
    const idx = list.findIndex((c) => c.id === catId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    if (categoryGroup(list[idx]) !== categoryGroup(list[target])) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    updateCategories(list, true);
  };

  const handleTogglePinCategory = (catId: string) => {
    const next = sortCategoriesForDisplay(
      orderedAdminCategories.map((c) =>
        c.id === catId && !isOtherGamesCategory(c)
          ? { ...c, featured: !c.featured }
          : c
      )
    );
    updateCategories(next, true);
  };

  const handleMoveProduct = (pkgId: string, dir: -1 | 1) => {
    const idx = packages.findIndex((p) => p.id === pkgId);
    if (idx < 0) return;
    const cat = packages[idx].category;
    let target = idx + dir;
    while (
      target >= 0 &&
      target < packages.length &&
      packages[target].category !== cat
    ) {
      target += dir;
    }
    if (target < 0 || target >= packages.length) return;
    const next = [...packages];
    [next[idx], next[target]] = [next[target], next[idx]];
    updatePackages(next, true);
  };

  const handleDeleteCategory = (catId: string) => {
    const inUse = packages.some((p) => p.category === catId);
    if (inUse) {
      showNotice("Move or remove products in this category first.", "warning");
      return;
    }
    const next = categories.filter((c) => c.id !== catId);
    if (next.length === 0) return;
    updateCategories(next, true);
    if (productCatFilter === catId) setProductCatFilter("all");
    if (newPkgCategory === catId) setNewPkgCategory(next[0].id);
    showNotice("Category removed locally. Click Save to publish.", "info");
  };

  // ==================== PRODUCTS CMS (AUTO-WEBP) ====================
  const handleNewProductImage = async (file: File | undefined) => {
    if (!file) return;
    setConvertingNewImg(true);
    try {
      const webp = await convertImageToWebP(file, 600, 0.88);
      setNewPkgImage(webp.dataUrl);
      setNewPkgImageInfo(
        `WebP · ${webp.width}×${webp.height} · ${Math.max(
          1,
          Math.round(webp.blob.size / 1024)
        )} KB`
      );
    } catch {
      setNewPkgImageInfo("Could not convert image.");
    } finally {
      setConvertingNewImg(false);
    }
  };

  const handleEditProductImage = async (file: File | undefined) => {
    if (!file || !editingPkg) return;
    setConvertingEditImg(true);
    try {
      const webp = await convertImageToWebP(file, 600, 0.88);
      setEditingPkg({ ...editingPkg, image: webp.dataUrl });
      setEditImageInfo(
        `WebP · ${webp.width}×${webp.height} · ${Math.max(
          1,
          Math.round(webp.blob.size / 1024)
        )} KB`
      );
    } catch {
      setEditImageInfo("Could not convert image.");
    } finally {
      setConvertingEditImg(false);
    }
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const npr = Number(newPkgNpr);
    if (!newPkgName.trim() || !Number.isFinite(npr) || npr <= 0) return;
    const digitsMatch = newPkgName.match(/\d+/);
    const dm = digitsMatch ? Number(digitsMatch[0]) : 0;

    const created: TopUpPackage = {
      id: `prod-${Date.now().toString(36)}`,
      name: newPkgName.trim(),
      diamonds: dm,
      category: newPkgCategory || categories[0]?.id || "free-fire-diamonds",
      priceNpr: npr,
      deliveryTime: newPkgDelivery.trim() || "5–10 mins",
      inStock: true,
      image: newPkgImage || "/images/default.jpg",
    };

    const next = [...packages, created];
    updatePackages(next, true);
    setNewPkgName("");
    setNewPkgNpr("");
    setNewPkgDelivery("5–10 mins");
    setNewPkgImage("");
    setNewPkgImageInfo("");
    showNotice(`Added "${created.name}" locally. Click Save to publish.`, "info");
  };

  const handleSaveEditProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkg || !editingPkg.name.trim() || editingPkg.priceNpr <= 0) {
      return;
    }
    const next = packages.map((p) => (p.id === editingPkg.id ? editingPkg : p));
    updatePackages(next, true);
    setEditingPkg(null);
    setEditImageInfo("");
    showNotice("Product updated locally. Click Save to publish.", "info");
  };

  const handleToggleStock = (pkgId: string) => {
    const next = packages.map((p) =>
      p.id === pkgId ? { ...p, inStock: !p.inStock } : p
    );
    updatePackages(next, true);
  };

  const handleDeleteProduct = (pkgId: string) => {
    const next = packages.filter((p) => p.id !== pkgId);
    updatePackages(next, true);
    showNotice("Product removed locally. Click Save to publish.", "info");
  };

  // ==================== QR, LOGO, EMAIL & APPEARANCE ====================
  const handleQrUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const webp = await convertImageToWebP(file, 720, 0.9);
      const next = { ...draftSettings, fonepayQrUrl: webp.dataUrl };
      setDraftSettings(next);
      updateSettings(next, true);
      showNotice("QR updated locally. Click Save to publish.", "info");
    } catch {
      showNotice("Could not process QR image.", "danger");
    }
  };

  const syncPreviewFrame = () => {
    try {
      previewIframeRef.current?.contentWindow?.dispatchEvent(
        new CustomEvent(STORE_SYNC_EVENT)
      );
    } catch {
      // ignore cross-context errors
    }
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const webp = await convertImageToWebP(file, 320, 0.92);
      const next = { ...draftSettings, logoUrl: webp.dataUrl };
      setDraftSettings(next);
      updateSettings(next, true);
      syncPreviewFrame();
      showNotice("Logo updated locally. Click Save to publish.", "info");
    } catch {
      showNotice("Could not process logo image.", "danger");
    }
  };

  const handleResetLogo = () => {
    const next = { ...draftSettings, logoUrl: "" };
    setDraftSettings(next);
    updateSettings(next, true);
    syncPreviewFrame();
    showNotice("Logo reset locally. Click Save to publish.", "info");
  };

  const handleSaveSettingsForm = async (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(draftSettings, true);
    syncPreviewFrame();
    await handleSimpleSave({ settings: draftSettings });
  };

  const applySettingsPatch = (patch: Partial<StoreSettings>) => {
    const next: StoreSettings = {
      ...draftSettings,
      ...patch,
    };
    setDraftSettings(next);
    updateSettings(next, true);
    syncPreviewFrame();
  };

  const handleHeroImageUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const webp = await convertImageToWebP(file, 1600, 0.86);
      const next = { ...draftSettings, heroImageUrl: webp.dataUrl };
      setDraftSettings(next);
      updateSettings(next, true);
      syncPreviewFrame();
      showNotice("Hero banner updated locally. Click Save to publish.", "info");
    } catch {
      showNotice("Could not process hero image.", "danger");
    }
  };

  const handleResetHeroImage = () => {
    const next = { ...draftSettings, heroImageUrl: "/images/hero-freefire.webp" };
    setDraftSettings(next);
    updateSettings(next, true);
    syncPreviewFrame();
    showNotice("Hero banner reset locally. Click Save to publish.", "info");
  };

  const applyThemePatch = (patch: Partial<StoreSettings["theme"]>) => {
    const next: StoreSettings = {
      ...draftSettings,
      theme: {
        ...draftSettings.theme,
        ...patch,
      },
    };
    setDraftSettings(next);
    // Live preview immediately in browser + embedded site preview iframe
    updateSettings(next, true);
    syncPreviewFrame();
  };

  // ==================== TEAM & ADMINS ====================
  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamFeedback(null);
    setSubmittingTeam(true);
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: teamName,
          email: teamEmail,
          password: teamPassword,
          role: teamRole,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        members?: SafeTeamMember[];
        message?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setTeamFeedback({
          tone: "error",
          text: data?.error || "Could not add account.",
        });
        return;
      }

      setTeamMembers(data?.members || []);
      setTeamName("");
      setTeamEmail("");
      setTeamPassword("");
      setTeamFeedback({
        tone: "ok",
        text: data?.message || "Account added.",
      });
    } catch {
      setTeamFeedback({
        tone: "error",
        text: "Network error adding account.",
      });
    } finally {
      setSubmittingTeam(false);
    }
  };

  const handleRemoveTeamMember = async (id: string) => {
    setTeamFeedback(null);
    try {
      const res = await fetch("/api/team", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => null)) as {
        members?: SafeTeamMember[];
        error?: string;
      } | null;
      if (!res.ok) {
        setTeamFeedback({
          tone: "error",
          text: data?.error || "Could not remove account.",
        });
        return;
      }
      setTeamMembers(data?.members || []);
      setTeamFeedback({ tone: "ok", text: "Account removed." });
    } catch {
      setTeamFeedback({
        tone: "error",
        text: "Network error removing account.",
      });
    }
  };

  // ==================== BACKUP ====================
  const handleDownloadBackup = () => {
    const json = exportDatabaseBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `km-topup-nepal-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const res = importBackup(text);
    setBackupMessage(
      res.ok ? "Backup restored." : res.error || "Import failed."
    );
  };

  // ==================== LOADING AUTH CHECK ====================
  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-page)] text-[var(--text-secondary)]">
        <div className="flex items-center gap-2.5 text-sm">
          <SpinnerGapIcon size={18} className="animate-spin text-[var(--accent)]" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  // ==================== PROFESSIONAL ADMIN LOGIN ====================
  if (!sessionUser) {
    return (
      <div className="min-h-screen flex flex-col justify-between bg-[var(--bg-page)] text-[var(--text-primary)] px-4 py-8">
        <div className="mx-auto w-full max-w-md flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark
              logoUrl={settings.logoUrl}
              brandName={settings.brandName}
            />
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {settings.brandName}
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            <ArrowLeftIcon size={13} />
            Back to store
          </Link>
        </div>

        <main className="mx-auto my-auto w-full max-w-md py-10">
          <div className="theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-7 sm:p-8">
            <div className="flex h-10 w-10 items-center justify-center theme-inner border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)]">
              <LockKeyIcon size={18} />
            </div>

            <h1 className="mt-5 text-2xl font-medium tracking-[-0.015em] text-[var(--text-primary)]">
              Sign in
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Enter your email and password to access the control panel.
            </p>

            <form onSubmit={handleLogin} className="mt-7 space-y-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-email"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Email address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full h-11 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-password"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] pl-3.5 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    {showPassword ? (
                      <EyeSlashIcon size={16} />
                    ) : (
                      <EyeIcon size={16} />
                    )}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="theme-control border border-[#e5484d]/30 bg-[#e5484d]/10 px-3.5 py-2.5 text-xs text-[#e5484d]">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="mt-2 w-full h-11 inline-flex items-center justify-center gap-2 theme-control bg-[var(--btn-primary-bg)] text-sm font-medium text-[var(--btn-primary-text)] transition-opacity hover:opacity-90 disabled:opacity-60 active:scale-[0.99]"
              >
                {loggingIn && (
                  <SpinnerGapIcon size={15} className="animate-spin" />
                )}
                {loggingIn ? "Signing in..." : "Sign in"}
              </button>
            </form>
          </div>
        </main>

        <p className="text-center text-xs text-[var(--text-muted)]">
          Authorized personnel only · {settings.brandName}
        </p>
      </div>
    );
  }

  // ==================== SIDEBAR NAVIGATION ====================
  const storeNavItems: {
    key: AdminSection;
    label: string;
    icon: typeof ReceiptIcon;
    count?: string;
  }[] = [
      {
        key: "orders",
        label: "Orders",
        icon: ReceiptIcon,
        count: stats.pending > 0 ? String(stats.pending) : undefined,
      },
      {
        key: "products",
        label: "Products",
        icon: PackageIcon,
        count: String(packages.length),
      },
      {
        key: "promotions",
        label: "Promotions",
        icon: MegaphoneIcon,
        count: promoStats.active > 0 ? String(promoStats.active) : undefined,
      },
      {
        key: "qr",
        label: "QR & Email",
        icon: QrCodeIcon,
      },
      {
        key: "appearance",
        label: "Appearance",
        icon: PaletteIcon,
      },
    ];

  const systemNavItems: {
    key: AdminSection;
    label: string;
    icon: "persons" | "database";
  }[] = [
      {
        key: "team",
        label: "Team & Admins",
        icon: "persons",
      },
      {
        key: "backup",
        label: "Backup",
        icon: "database",
      },
    ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--bg-deep)] border-r border-[var(--border-hairline)]">
      <div className="flex h-14 items-center justify-between px-4 border-b border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={() => requestNavAction({ type: "store" })}
          className="flex items-center gap-2.5 text-left"
        >
          <BrandMark
            logoUrl={settings.logoUrl}
            brandName={settings.brandName}
            size="sm"
          />
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            {settings.brandName}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close sidebar"
          className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:hidden"
        >
          <XIcon size={16} />
        </button>
      </div>

      <nav aria-label="Admin sidebar" className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-2.5 pb-2 text-xs text-[var(--text-muted)]">Store</p>
        <div className="space-y-1">
          {storeNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSwitchSection(item.key)}
                className={`flex h-9 w-full items-center justify-between theme-control px-2.5 text-sm transition-colors duration-150 ${active
                  ? "bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    size={16}
                    className={
                      active
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)]"
                    }
                  />
                  <span>{item.label}</span>
                </span>
                {item.count && (
                  <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-6 px-2.5 pb-2 text-xs text-[var(--text-muted)]">
          System
        </p>
        <div className="space-y-1">
          {systemNavItems.map((item) => {
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSwitchSection(item.key)}
                className={`flex h-9 w-full items-center justify-between theme-control px-2.5 text-sm transition-colors duration-150 ${active
                  ? "bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon === "persons" ? (
                    <Persons
                      className={`h-4 w-4 ${active
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
                        }`}
                    />
                  ) : (
                    <DatabaseIcon
                      size={16}
                      className={
                        active
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
                      }
                    />
                  )}
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sidebar Footer */}
      <div className="border-t border-[var(--border-hairline)] p-3 space-y-2">
        <div className="theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium text-[var(--text-primary)]">
              {sessionUser.name}
            </p>
            <span className="rounded bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-ink)] capitalize">
              {sessionUser.role}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
            {sessionUser.email}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => requestNavAction({ type: "store" })}
            className="inline-flex h-8 items-center justify-center gap-1.5 theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeftIcon size={13} />
            Store
          </button>
          <button
            type="button"
            onClick={() => requestNavAction({ type: "logout" })}
            className="inline-flex h-8 items-center justify-center gap-1.5 theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] text-xs text-[#e5484d] hover:border-[#e5484d]/40"
          >
            <SignOutIcon size={13} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  // ==================== MAIN AUTHENTICATED SHELL ====================
  return (
    <div className="min-h-screen flex bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <div className="w-[260px] max-w-[82vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar with Simple Save Button (no GitHub branding) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/95 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-secondary)] lg:hidden"
            >
              <ListIcon size={16} />
            </button>
            <h1 className="text-base font-medium text-[var(--text-primary)] truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {syncingNow ? (
              <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                Saving...
              </span>
            ) : hasUnsavedChanges ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5a93c]/40 bg-[#e5a93c]/12 px-2.5 py-1 text-[11px] font-medium text-[#e5a93c]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#e5a93c]" />
                <span className="hidden sm:inline">
                  Unsaved{dirtySummaryLabel ? `: ${dirtySummaryLabel}` : " changes"}
                </span>
                <span className="sm:hidden">Unsaved</span>
              </span>
            ) : (
              <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                Up to date
              </span>
            )}

            {hasUnsavedChanges && !syncingNow && (
              <button
                type="button"
                onClick={handleDiscardAllChanges}
                className="inline-flex h-8 items-center theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                Discard
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                void handleSimpleSave({
                  ...(hasDraftSettingsDiff ? { settings: draftSettings } : {}),
                })
              }
              disabled={syncingNow || !hasUnsavedChanges}
              className={`inline-flex h-8 items-center gap-1.5 theme-control px-3.5 text-xs font-semibold transition-all ${
                hasUnsavedChanges
                  ? "bg-[var(--accent)] text-[#070a12] hover:opacity-90 shadow-sm"
                  : "border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] cursor-default"
              } disabled:opacity-60`}
            >
              {syncingNow ? (
                <SpinnerGapIcon size={13} className="animate-spin" />
              ) : (
                <FloppyDiskIcon size={14} />
              )}
              Save
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {lastSyncError && (
            <div className="theme-inner border border-[#e5484d]/35 bg-[#e5484d]/10 px-4 py-3 text-xs text-[#e5484d]">
              Sync warning: {lastSyncError}
            </div>
          )}

          {/* ==================== 1. ORDERS ==================== */}
          {activeSection === "orders" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  {
                    label: "Total orders",
                    value: String(stats.total),
                    tone: "text-[var(--text-primary)]",
                  },
                  {
                    label: "Pending",
                    value: String(stats.pending),
                    tone: "text-[#e5a93c]",
                  },
                  {
                    label: "Processing",
                    value: String(stats.processing),
                    tone: "text-[var(--accent-ink)]",
                  },
                  {
                    label: "Completed",
                    value: String(stats.completedCount),
                    tone: "text-[#4cc38a]",
                  },
                  {
                    label: "Verified revenue",
                    value: formatNpr(stats.completedRevenue),
                    tone: "text-[var(--text-primary)]",
                    span: "col-span-2 lg:col-span-1",
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className={`theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 ${stat.span || ""
                      }`}
                  >
                    <p className="text-xs text-[var(--text-muted)]">
                      {stat.label}
                    </p>
                    <p
                      className={`mt-2 font-mono text-2xl font-medium tabular-nums ${stat.tone}`}
                    >
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <MagnifyingGlassIcon
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Order ID, UID, name, phone, or ref"
                    className="w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: "all", label: "All" },
                      { key: "pending", label: "Pending" },
                      { key: "processing", label: "Processing" },
                      { key: "completed", label: "Completed" },
                      { key: "rejected", label: "Rejected" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setStatusFilter(pill.key)}
                      className={`h-8 theme-control border px-3 text-xs font-medium transition-colors ${statusFilter === pill.key
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="theme-inner border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] py-14 text-center">
                  <p className="text-sm text-[var(--text-secondary)]">
                    No matching orders
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const cleanPhone = order.whatsapp.replace(/[^\d]/g, "");
                    const gmailSearchUrl = `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(
                      order.id
                    )}`;
                    return (
                      <article
                        key={order.id}
                        className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-5"
                      >
                        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 flex-1">
                            <div>
                              <p className="text-xs text-[var(--text-muted)]">
                                Order ID
                              </p>
                              <p className="mt-0.5 font-mono text-sm font-medium text-[var(--accent-ink)] tabular-nums">
                                {order.id}
                              </p>
                              <div className="mt-2 flex items-center gap-2">
                                <StatusBadge status={order.status} compact />
                                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                  {formatRelativeTime(order.createdAt, nowMs)}
                                </span>
                              </div>
                            </div>

                            <div>
                              <p className="text-xs text-[var(--text-muted)]">
                                Customer &amp; phone
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">
                                {order.customerName}
                              </p>
                              <a
                                href={`https://wa.me/${cleanPhone.startsWith("977")
                                  ? cleanPhone
                                  : `977${cleanPhone}`
                                  }`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-[#4cc38a] hover:underline tabular-nums"
                              >
                                <WhatsappLogoIcon size={14} weight="fill" />
                                {order.whatsapp}
                              </a>
                            </div>

                            <div>
                              <p className="text-xs text-[var(--text-muted)]">
                                {order.identifierLabel || "Player / Account ID"}
                              </p>
                              <div className="mt-0.5 flex items-center gap-2">
                                <span className="font-mono text-sm font-medium text-[var(--text-primary)] break-all">
                                  {order.playerUid}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyUid(order.playerUid)}
                                  className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-raised)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                >
                                  {copiedUid === order.playerUid ? (
                                    <>
                                      <CheckIcon size={11} />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <CopyIcon size={11} />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                {order.packageName}
                                {order.playerIgn ? ` · ${order.playerIgn}` : ""}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-[var(--text-muted)]">
                                Amount &amp; reference
                              </p>
                              <p className="mt-0.5 font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
                                {formatNpr(order.amountNpr)}
                              </p>
                              <p className="mt-1 font-mono text-xs text-[var(--text-secondary)] break-all">
                                {order.transactionRef}
                              </p>
                              <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
                                Receipt: {order.screenshotFileName}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5">
                            <a
                              href={gmailSearchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                            >
                              <EnvelopeSimpleIcon
                                size={14}
                                className="text-[var(--accent-ink)]"
                              />
                              Gmail receipt
                              <ArrowSquareOutIcon
                                size={12}
                                className="text-[var(--text-muted)]"
                              />
                            </a>

                            {order.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleApprove(order)}
                                  className="inline-flex h-9 items-center gap-1.5 theme-control bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:opacity-90"
                                >
                                  <CheckIcon size={14} />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectTarget(order);
                                    setRejectReason("");
                                  }}
                                  className="inline-flex h-9 items-center gap-1.5 theme-control border border-[#e5484d]/35 bg-[#e5484d]/10 px-3.5 text-xs font-medium text-[#e5484d] hover:bg-[#e5484d]/20"
                                >
                                  <XCircleIcon size={14} />
                                  Reject
                                </button>
                              </>
                            )}

                            {order.status === "processing" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleComplete(order)}
                                  className="inline-flex h-9 items-center gap-1.5 theme-control bg-[#4cc38a] px-3.5 text-xs font-medium text-[#07080d] hover:opacity-90"
                                >
                                  <CheckCircleIcon size={14} weight="fill" />
                                  Mark completed
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectTarget(order);
                                    setRejectReason("");
                                  }}
                                  className="inline-flex h-9 items-center theme-control border border-[#e5484d]/35 bg-[#e5484d]/10 px-3 text-xs font-medium text-[#e5484d]"
                                >
                                  Reject
                                </button>
                              </>
                            )}

                            {(order.status === "completed" ||
                              order.status === "rejected") && (
                                <button
                                  type="button"
                                  onClick={() => removeOrder(order.id)}
                                  aria-label="Delete order"
                                  className="inline-flex h-9 w-9 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-muted)] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                                >
                                  <TrashIcon size={14} />
                                </button>
                              )}
                          </div>
                        </div>

                        {order.statusNote && (
                          <p className="mt-3 border-t border-[var(--border-hairline)] pt-2.5 text-xs text-[var(--text-muted)]">
                            Note:{" "}
                            <span className="text-[var(--text-secondary)]">
                              {order.statusNote}
                            </span>
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== 2. PRODUCTS & CATEGORIES ==================== */}
          {activeSection === "products" && (
            <div className="space-y-6">
              {/* Categories Manager */}
              <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <TagIcon size={17} className="text-[var(--accent-ink)]" />
                    <h2 className="text-base font-medium text-[var(--text-primary)]">
                      Categories
                    </h2>
                  </div>

                  <form
                    onSubmit={handleAddCategory}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New category (e.g. Roblox Robux)"
                      className="h-9 w-48 sm:w-56 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <select
                      aria-label="Checkout form type"
                      value={newCategoryPreset}
                      onChange={(e) =>
                        setNewCategoryPreset(e.target.value as CheckoutFormPreset)
                      }
                      className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      <option value="auto">Auto form fields</option>
                      <option value="free-fire">Free Fire UID</option>
                      <option value="pubg">PUBG Character ID</option>
                      <option value="mlbb">MLBB ID + Zone</option>
                      <option value="subscription">Subscription Email/Account</option>
                      <option value="generic">Generic Account ID</option>
                    </select>
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center gap-1 theme-control bg-[var(--btn-primary-bg)] px-3 text-xs font-medium text-[var(--btn-primary-text)] hover:opacity-90"
                    >
                      <PlusIcon size={14} />
                      Add
                    </button>
                  </form>
                </div>

                <p className="mt-3 text-[11px] text-[var(--text-muted)]">
                  This is the order shown on the store. Pin a category to keep it on top, click a thumbnail to customize its game card cover, or use the arrows to reorder.
                </p>
                <div className="mt-2 divide-y divide-[var(--border-hairline)] theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)]">
                  {orderedAdminCategories.map((cat, idx) => {
                    const catProducts = packages.filter(
                      (p) => p.category === cat.id
                    );
                    const count = catProducts.length;
                    const coverUrl = resolveCategoryCoverImage(
                      cat,
                      catProducts
                    );
                    const isOther = isOtherGamesCategory(cat);
                    const prev = orderedAdminCategories[idx - 1];
                    const nextCat = orderedAdminCategories[idx + 1];
                    const canUp =
                      !!prev && categoryGroup(prev) === categoryGroup(cat);
                    const canDown =
                      !!nextCat &&
                      categoryGroup(nextCat) === categoryGroup(cat);
                    return (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            {idx + 1}
                          </span>
                          <label
                            title={`Upload custom game cover for ${cat.name}`}
                            className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg-deep)] hover:border-[var(--accent)]"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={resolveCmsMediaUrl(coverUrl)}
                              alt={cat.name}
                              className="h-full w-full object-cover"
                            />
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                void handleCategoryImageUpload(
                                  cat.id,
                                  e.target.files?.[0]
                                );
                                e.target.value = "";
                              }}
                            />
                          </label>
                          <span className="text-[var(--text-primary)] truncate">
                            {cat.name}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            ({count})
                          </span>
                          {cat.featured && !isOther && (
                            <span className="rounded border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-ink)]">
                              Pinned
                            </span>
                          )}
                          {isOther && (
                            <span className="rounded border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                              Game without any categories are shown here
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {!isOther && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleTogglePinCategory(cat.id)
                              }
                              className={`h-7 theme-control border px-2 text-[11px] font-medium ${cat.featured
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                                : "border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                }`}
                            >
                              {cat.featured ? "Unpin" : "Pin to top"}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!canUp}
                            onClick={() => void handleMoveCategory(cat.id, -1)}
                            aria-label={`Move ${cat.name} up`}
                            className="flex h-7 w-7 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                          >
                            <ArrowUpIcon size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={!canDown}
                            onClick={() => void handleMoveCategory(cat.id, 1)}
                            aria-label={`Move ${cat.name} down`}
                            className="flex h-7 w-7 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                          >
                            <ArrowDownIcon size={12} />
                          </button>
                          {count === 0 && categories.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteCategory(cat.id)}
                              aria-label={`Remove ${cat.name}`}
                              className="flex h-7 w-7 items-center justify-center text-[var(--text-muted)] hover:text-[#e5484d]"
                            >
                              <XIcon size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Add Product Form */}
              <form
                onSubmit={handleAddProduct}
                className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5"
              >
                <h2 className="text-base font-medium text-[var(--text-primary)]">
                  Add product
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Uploaded images convert to WebP automatically in your browser.
                </p>

                <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-3">
                    <input
                      ref={newPkgFileRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleNewProductImage(e.target.files?.[0])
                      }
                    />
                    <button
                      type="button"
                      onClick={() => newPkgFileRef.current?.click()}
                      disabled={convertingNewImg}
                      className="flex w-full aspect-square max-w-[172px] flex-col items-center justify-center gap-2 overflow-hidden theme-inner border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] text-center transition-colors hover:border-[var(--accent)]"
                    >
                      {newPkgImage ? (
                        <img
                          src={newPkgImage}
                          alt="New product preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <>
                          <UploadSimpleIcon
                            size={18}
                            className="text-[var(--text-secondary)]"
                          />
                          <span className="px-3 text-xs text-[var(--text-secondary)]">
                            {convertingNewImg
                              ? "Converting..."
                              : "Upload image (auto WebP)"}
                          </span>
                        </>
                      )}
                    </button>
                    {newPkgImageInfo && (
                      <p className="mt-1.5 text-[11px] text-[#4cc38a]">
                        {newPkgImageInfo}
                      </p>
                    )}
                  </div>

                  <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Product name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newPkgName}
                        onChange={(e) => setNewPkgName(e.target.value)}
                        placeholder="e.g. 660 UC, 500 MLBB Diamonds, Spotify 1M"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Price (NPR) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={newPkgNpr}
                        onChange={(e) => setNewPkgNpr(e.target.value)}
                        placeholder="460"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Category
                      </label>
                      <select
                        value={newPkgCategory}
                        onChange={(e) => setNewPkgCategory(e.target.value)}
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        {orderedAdminCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Delivery time
                      </label>
                      <input
                        type="text"
                        value={newPkgDelivery}
                        onChange={(e) => setNewPkgDelivery(e.target.value)}
                        placeholder="5–10 mins"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2 pt-1">
                      <button
                        type="submit"
                        className="inline-flex h-10 items-center gap-1.5 theme-control bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] hover:opacity-90"
                      >
                        <PlusIcon size={15} />
                        Add product
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {/* Category Filter Row */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setProductCatFilter("all")}
                  className={`h-8 theme-control border px-3 text-xs font-medium transition-colors ${productCatFilter === "all"
                    ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                    }`}
                >
                  All ({packages.length})
                </button>
                {orderedAdminCategories.map((cat) => {
                  const count = packages.filter(
                    (p) => p.category === cat.id
                  ).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setProductCatFilter(cat.id)}
                      className={`h-8 theme-control border px-3 text-xs font-medium transition-colors ${productCatFilter === cat.id
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                        }`}
                    >
                      {cat.name} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Product Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredProducts.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex flex-col justify-between theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <img
                        src={resolveCmsMediaUrl(pkg.image)}
                        alt={pkg.name}
                        className="h-16 w-16 theme-control object-cover border border-[var(--border-hairline)] bg-[var(--bg-deep)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {pkg.name}
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
                          {formatNpr(pkg.priceNpr)}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                          {categoryNameMap.get(pkg.category) || pkg.category} ·{" "}
                          {pkg.deliveryTime}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleStock(pkg.id)}
                        className={`h-8 theme-control border px-2.5 text-xs font-medium ${pkg.inStock
                          ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]"
                          }`}
                      >
                        {pkg.inStock ? "Visible" : "Hidden"}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleMoveProduct(pkg.id, -1)}
                          aria-label={`Move ${pkg.name} earlier`}
                          title="Move earlier in its category"
                          className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <ArrowUpIcon size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMoveProduct(pkg.id, 1)}
                          aria-label={`Move ${pkg.name} later`}
                          title="Move later in its category"
                          className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <ArrowDownIcon size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPkg({ ...pkg });
                            setEditImageInfo("");
                          }}
                          className="inline-flex h-8 items-center gap-1 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                        >
                          <PencilSimpleIcon size={13} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(pkg.id)}
                          aria-label={`Delete ${pkg.name}`}
                          className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-muted)] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                        >
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== 2B. PROMOTIONS ==================== */}
          {activeSection === "promotions" && (
            <AdminPromotionsSection
              promotions={promotions}
              nowMs={nowMs}
              onUpdatePromotions={async (next) => {
                updatePromotions(next, true);
              }}
            />
          )}

          {/* ==================== 3. QR & EMAIL ==================== */}
          {activeSection === "qr" && (
            <form
              onSubmit={handleSaveSettingsForm}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-5 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                <h2 className="text-base font-medium text-[var(--text-primary)]">
                  Fonepay QR code
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Shown to customers during checkout.
                </p>

                <div className="mt-4 flex flex-col items-center theme-inner bg-white p-4">
                  <img
                    src={resolveCmsMediaUrl(draftSettings.fonepayQrUrl)}
                    alt="Current Fonepay QR"
                    className="h-52 w-52 object-contain"
                  />
                </div>

                <input
                  ref={fonepayFileRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handleQrUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fonepayFileRef.current?.click()}
                  className="mt-4 w-full h-10 inline-flex items-center justify-center gap-2 theme-control bg-[var(--bg-raised)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  <UploadSimpleIcon size={15} />
                  Upload Fonepay QR
                </button>
              </div>

              <div className="lg:col-span-7 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-medium text-[var(--text-primary)]">
                  Receipt emails &amp; store contact
                </h2>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Order email
                  </label>
                  <input
                    type="text"
                    value={draftSettings.orderGmail}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        orderGmail: e.target.value,
                      })
                    }
                    placeholder="owner@gmail.com or FormSubmit ID"
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Main address where new orders are sent.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Additional emails (optional)
                  </label>
                  <input
                    type="text"
                    value={draftSettings.optionalEmails}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        optionalEmails: e.target.value,
                      })
                    }
                    placeholder="staff1@gmail.com, staff2@gmail.com"
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Extra addresses for order alerts, separated by commas.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Merchant display name
                    </label>
                    <input
                      type="text"
                      value={draftSettings.fonepayMerchantName}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          fonepayMerchantName: e.target.value,
                        })
                      }
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Support hours
                    </label>
                    <input
                      type="text"
                      value={draftSettings.supportHours}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          supportHours: e.target.value,
                        })
                      }
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Support phone number
                    </label>
                    <input
                      type="text"
                      value={draftSettings.phoneNumber}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          phoneNumber: e.target.value,
                        })
                      }
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      WhatsApp number
                    </label>
                    <input
                      type="text"
                      value={draftSettings.whatsappNumber}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          whatsappNumber: e.target.value,
                        })
                      }
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Checkout QR instructions
                  </label>
                  <textarea
                    rows={2}
                    value={draftSettings.fonepayMerchantHint}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        fonepayMerchantHint: e.target.value,
                      })
                    }
                    className="theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                {/* Social Media Links (Follow Us) */}
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
                  <div>
                    <h3 className="text-sm font-medium text-[var(--text-primary)]">
                      Social media links (Follow us)
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      Shown in the Contact Us bubble, Support section, and homepage. Leave any field blank to hide that icon.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Facebook URL
                      </label>
                      <input
                        type="text"
                        value={draftSettings.facebookUrl || ""}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            facebookUrl: e.target.value,
                          })
                        }
                        placeholder="https://facebook.com/yourpage"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Instagram URL
                      </label>
                      <input
                        type="text"
                        value={draftSettings.instagramUrl || ""}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            instagramUrl: e.target.value,
                          })
                        }
                        placeholder="https://instagram.com/yourhandle"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        TikTok URL
                      </label>
                      <input
                        type="text"
                        value={draftSettings.tiktokUrl || ""}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            tiktokUrl: e.target.value,
                          })
                        }
                        placeholder="https://tiktok.com/@yourhandle"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        YouTube URL
                      </label>
                      <input
                        type="text"
                        value={draftSettings.youtubeUrl || ""}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            youtubeUrl: e.target.value,
                          })
                        }
                        placeholder="https://youtube.com/@yourchannel"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Telegram handle or URL
                      </label>
                      <input
                        type="text"
                        value={draftSettings.telegramHandle || ""}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            telegramHandle: e.target.value,
                          })
                        }
                        placeholder="@kmtopup or https://t.me/kmtopup"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-2 theme-control bg-[var(--accent)] px-5 text-sm font-medium text-white hover:opacity-90"
                  >
                    <FloppyDiskIcon size={15} />
                    Save
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* ==================== 4. APPEARANCE & THEME ==================== */}
          {activeSection === "appearance" && (
            <form
              onSubmit={handleSaveSettingsForm}
              className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
            >
              <div className="xl:col-span-6 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-6">
                {/* Site Brand Name */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Website name
                  </label>
                  <input
                    type="text"
                    value={draftSettings.brandName}
                    onChange={(e) => {
                      const next = { ...draftSettings, brandName: e.target.value };
                      setDraftSettings(next);
                      updateSettings(next, true);
                      syncPreviewFrame();
                    }}
                    placeholder="KM TOPUP"
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                {/* Replaceable Site Logo */}
                <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <BrandMark
                        logoUrl={draftSettings.logoUrl}
                        brandName={draftSettings.brandName}
                        size="lg"
                      />
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          Site logo
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Shown in the header, mobile app, and footer.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        ref={brandLogoFileRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        onClick={() => brandLogoFileRef.current?.click()}
                        className="inline-flex h-9 items-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        <UploadSimpleIcon size={14} />
                        {draftSettings.logoUrl ? "Replace logo" : "Upload logo"}
                      </button>
                      {draftSettings.logoUrl && (
                        <button
                          type="button"
                          onClick={() => void handleResetLogo()}
                          className="inline-flex h-9 items-center theme-control border border-[var(--border-hairline)] px-3 text-xs text-[var(--text-muted)] hover:text-[#e5484d]"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Editable Homepage Copy & Hero Image */}
                <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 space-y-3.5">
                  <div>
                    <h2 className="text-sm font-medium text-[var(--text-primary)]">
                      Homepage text &amp; banner
                    </h2>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Edit the homepage headline, description, buttons, support text, and hero background.
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Headline
                    </label>
                    <input
                      type="text"
                      value={draftSettings.heroTitle ?? ""}
                      onChange={(e) =>
                        applySettingsPatch({ heroTitle: e.target.value })
                      }
                      placeholder={draftSettings.brandName}
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={draftSettings.heroSubtitle ?? ""}
                      onChange={(e) =>
                        applySettingsPatch({ heroSubtitle: e.target.value })
                      }
                      placeholder="Direct game currency, passes, and digital subscriptions in NPR with Fonepay QR verification."
                      className="theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Primary button
                      </label>
                      <input
                        type="text"
                        value={draftSettings.heroPrimaryCta ?? ""}
                        onChange={(e) =>
                          applySettingsPatch({ heroPrimaryCta: e.target.value })
                        }
                        placeholder="Browse products"
                        className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Secondary button
                      </label>
                      <input
                        type="text"
                        value={draftSettings.heroSecondaryCta ?? ""}
                        onChange={(e) =>
                          applySettingsPatch({
                            heroSecondaryCta: e.target.value,
                          })
                        }
                        placeholder="Track order"
                        className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Hero Background Image Upload */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveCmsMediaUrl(
                          draftSettings.heroImageUrl || "/images/hero-freefire.webp"
                        )}
                        alt="Hero background"
                        className="h-10 w-16 rounded-md object-cover border border-[var(--border-strong)] bg-[var(--bg-deep)]"
                      />
                      <div>
                        <p className="text-xs font-medium text-[var(--text-primary)]">
                          Hero background image
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Used on Classic Split and Game Store layouts.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={heroBannerFileRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          void handleHeroImageUpload(e.target.files?.[0])
                        }
                        className="sr-only"
                      />
                      <button
                        type="button"
                        onClick={() => heroBannerFileRef.current?.click()}
                        className="inline-flex h-8 items-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        <UploadSimpleIcon size={13} />
                        Change image
                      </button>
                      {draftSettings.heroImageUrl &&
                        draftSettings.heroImageUrl !==
                        "/images/hero-freefire.webp" && (
                          <button
                            type="button"
                            onClick={() => void handleResetHeroImage()}
                            className="inline-flex h-8 items-center theme-control border border-[var(--border-hairline)] px-2.5 text-xs text-[var(--text-muted)] hover:text-[#e5484d]"
                          >
                            Reset
                          </button>
                        )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Support heading
                      </label>
                      <input
                        type="text"
                        value={draftSettings.supportHeadline ?? ""}
                        onChange={(e) =>
                          applySettingsPatch({
                            supportHeadline: e.target.value,
                          })
                        }
                        placeholder="Support"
                        className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Footer tagline
                      </label>
                      <input
                        type="text"
                        value={draftSettings.footerTagline ?? ""}
                        onChange={(e) =>
                          applySettingsPatch({ footerTagline: e.target.value })
                        }
                        placeholder="Manual Fonepay verification."
                        className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Support description
                    </label>
                    <input
                      type="text"
                      value={draftSettings.supportSubtext ?? ""}
                      onChange={(e) =>
                        applySettingsPatch({ supportSubtext: e.target.value })
                      }
                      placeholder="Reach our team for payment verification or order help."
                      className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* 5 Selectable Homepage Layouts */}
                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)]">
                    Homepage layout
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Choose how your desktop and mobile storefront is structured.
                  </p>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          key: "topup-grid",
                          label: "Top-Up Grid",
                          tag: "Featured",
                          desc: "Category shelves + dense game & subscription tiles",
                        },
                        {
                          key: "classic",
                          label: "Classic Split",
                          tag: "Desktop",
                          desc: "Hero + quick top-up table + catalog",
                        },
                        {
                          key: "showcase",
                          label: "Game Store",
                          tag: "Desktop",
                          desc: "Searchable banner + 4-column store grid",
                        },
                        {
                          key: "catalog",
                          label: "Catalog First",
                          tag: "Desktop",
                          desc: "Zero-hero store with sidebar categories",
                        },
                        {
                          key: "minimal",
                          label: "Minimal Bento",
                          tag: "Desktop",
                          desc: "Centered headline + bento stats + rows",
                        },
                        {
                          key: "app",
                          label: "App Interface",
                          tag: "All screens",
                          desc: "Tabbed app shell with bottom navigation",
                        },
                      ] as {
                        key: HomepageLayout;
                        label: string;
                        tag: string;
                        desc: string;
                      }[]
                    ).map((hp) => {
                      const active =
                        (draftSettings.theme.homepageLayout || "topup-grid") ===
                        hp.key;
                      return (
                        <button
                          key={hp.key}
                          type="button"
                          onClick={() =>
                            applyThemePatch({ homepageLayout: hp.key })
                          }
                          className={`flex flex-col items-start gap-1.5 theme-inner border p-3.5 text-left transition-colors ${active
                            ? "border-[var(--accent)] bg-[var(--bg-raised)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--border-strong)]"
                            }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[var(--text-primary)]">
                              {hp.label}
                            </span>
                            <span className="rounded bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-ink)]">
                              {hp.tag}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                            {hp.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile App-Like Mode Toggle */}
                  <label className="mt-3 flex items-center justify-between gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        App-like interface on mobile
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Uses the bottom-tab mobile app layout on phones.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draftSettings.theme.mobileAppMode !== false}
                      onChange={(e) =>
                        applyThemePatch({ mobileAppMode: e.target.checked })
                      }
                      className="h-4 w-4 shrink-0 rounded accent-[var(--accent)]"
                    />
                  </label>
                </div>

                {/* 6 Curated Themes */}
                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)]">
                    Theme
                  </h2>
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          key: "navy",
                          label: "Navy Gold",
                          desc: "Gaming navy",
                          swatch: "#0b0f1c",
                        },
                        {
                          key: "dark",
                          label: "Obsidian",
                          desc: "Ink dark",
                          swatch: "#0b0d14",
                        },
                        {
                          key: "midnight",
                          label: "Pure Night",
                          desc: "OLED black",
                          swatch: "#040507",
                        },
                        {
                          key: "slate",
                          label: "Nordic Slate",
                          desc: "Deep navy",
                          swatch: "#0e1726",
                        },
                        {
                          key: "carbon",
                          label: "Warm Carbon",
                          desc: "Charcoal",
                          swatch: "#121110",
                        },
                        {
                          key: "forest",
                          label: "Deep Forest",
                          desc: "Dark emerald",
                          swatch: "#0a120f",
                        },
                        {
                          key: "light",
                          label: "Daylight",
                          desc: "Crisp light",
                          swatch: "#f6f8fb",
                        },
                      ] as {
                        key: ThemeMode;
                        label: string;
                        desc: string;
                        swatch: string;
                      }[]
                    ).map((m) => {
                      const active = draftSettings.theme.mode === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => applyThemePatch({ mode: m.key })}
                          className={`flex flex-col items-start gap-2 theme-inner border p-3 text-left transition-colors ${active
                            ? "border-[var(--accent)] bg-[var(--bg-raised)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--border-strong)]"
                            }`}
                        >
                          <span
                            className="h-6 w-full rounded border border-[var(--border-strong)]"
                            style={{ backgroundColor: m.swatch }}
                          />
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {m.label}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {m.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)]">
                    Accent color
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ACCENT_PRESETS.map((preset) => {
                      const active =
                        draftSettings.theme.accent.toLowerCase() ===
                        preset.hex.toLowerCase();
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() =>
                            applyThemePatch({ accent: preset.hex })
                          }
                          className={`inline-flex h-9 items-center gap-2 theme-control border px-3 text-xs font-medium ${active
                            ? "border-[var(--text-primary)] bg-[var(--bg-raised)] text-[var(--text-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)]"
                            }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: preset.hex }}
                          />
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)]">
                    Typography
                  </h2>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {FONT_OPTIONS.map((f) => {
                      const active = draftSettings.theme.font === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => applyThemePatch({ font: f.key })}
                          className={`theme-inner border p-3 text-left transition-colors ${active
                            ? "border-[var(--accent)] bg-[var(--bg-raised)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-page)]"
                            }`}
                        >
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {f.label}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {f.sample}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h2 className="text-sm font-medium text-[var(--text-primary)]">
                      Corner radius
                    </h2>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {(["sharp", "balanced", "soft"] as ThemeRadius[]).map(
                        (r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => applyThemePatch({ radius: r })}
                            className={`h-9 theme-control border text-xs font-medium capitalize ${draftSettings.theme.radius === r
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)]"
                              }`}
                          >
                            {r}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-sm font-medium text-[var(--text-primary)]">
                      Card spacing
                    </h2>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {(["compact", "comfortable"] as ThemeDensity[]).map(
                        (d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => applyThemePatch({ density: d })}
                            className={`h-9 theme-control border text-xs font-medium capitalize ${draftSettings.theme.density === d
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)]"
                              }`}
                          >
                            {d}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-hairline)]">
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-2 theme-control bg-[var(--accent)] px-5 text-sm font-medium text-white hover:opacity-90"
                  >
                    <FloppyDiskIcon size={15} />
                    Save appearance
                  </button>
                </div>
              </div>

              {/* Sticky Interactive Live Site Preview */}
              <div className="xl:col-span-6 xl:sticky xl:top-20 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Live site preview
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Updates instantly as you change layout, theme, font, or logo.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setAppearancePreviewMode("desktop")}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${appearancePreviewMode === "desktop"
                            ? "bg-[var(--bg-raised)] text-[var(--text-primary)]"
                            : "text-[var(--text-muted)]"
                          }`}
                      >
                        <DesktopIcon size={13} />
                        Desktop
                      </button>
                      <button
                        type="button"
                        onClick={() => setAppearancePreviewMode("mobile")}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${appearancePreviewMode === "mobile"
                            ? "bg-[var(--bg-raised)] text-[var(--text-primary)]"
                            : "text-[var(--text-muted)]"
                          }`}
                      >
                        <DeviceMobileIcon size={13} />
                        Mobile
                      </button>
                    </div>

                    <a
                      href="/"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open live storefront in a new tab"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    >
                      Open
                      <ArrowSquareOutIcon size={12} />
                    </a>
                  </div>
                </div>

                {appearancePreviewMode === "desktop" ? (
                  <div className="relative w-full overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-deep)] h-[520px]">
                    <iframe
                      ref={previewIframeRef}
                      src="/"
                      title="Live desktop storefront preview"
                      onLoad={syncPreviewFrame}
                      style={{
                        width: "200%",
                        height: "1040px",
                        transform: "scale(0.5)",
                        transformOrigin: "top left",
                      }}
                      className="border-0 bg-[var(--bg-page)]"
                    />
                  </div>
                ) : (
                  <div className="flex justify-center py-2">
                    <div className="relative w-[320px] h-[580px] overflow-hidden rounded-[24px] border-2 border-[var(--border-strong)] bg-[var(--bg-deep)] shadow-xl">
                      <iframe
                        ref={previewIframeRef}
                        src="/"
                        title="Live mobile storefront preview"
                        onLoad={syncPreviewFrame}
                        className="h-full w-full border-0 bg-[var(--bg-page)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </form>
          )}

          {/* ==================== 5. TEAM & ADMINS ==================== */}
          {activeSection === "team" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                <div className="flex items-center gap-2">
                  <UserPlusIcon size={18} className="text-[var(--accent-ink)]" />
                  <h2 className="text-base font-medium text-[var(--text-primary)]">
                    Add admin or staff
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Passwords are hashed with salted scrypt on the server and
                  stored outside public web assets.
                </p>

                {canManageTeam ? (
                  <form
                    onSubmit={handleAddTeamMember}
                    className="mt-4 space-y-3.5"
                  >
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Full name
                      </label>
                      <input
                        type="text"
                        required
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        placeholder="Suman Thapa"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={teamEmail}
                        onChange={(e) => setTeamEmail(e.target.value)}
                        placeholder="staff@kmtopupnepal.com"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Password (min 6 characters)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={teamPassword}
                        onChange={(e) => setTeamPassword(e.target.value)}
                        placeholder="Strong password"
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[var(--text-secondary)]">
                        Role
                      </label>
                      <select
                        value={teamRole}
                        onChange={(e) =>
                          setTeamRole(e.target.value as "admin" | "staff")
                        }
                        className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        <option value="staff">
                          Staff — Manage orders &amp; products
                        </option>
                        <option value="admin">
                          Admin — Full access including Team management
                        </option>
                      </select>
                    </div>

                    {teamFeedback && (
                      <div
                        className={`theme-control border p-3 text-xs ${teamFeedback.tone === "ok"
                          ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                          : "border-[#e5484d]/30 bg-[#e5484d]/10 text-[#e5484d]"
                          }`}
                      >
                        {teamFeedback.text}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submittingTeam}
                      className="w-full h-10 inline-flex items-center justify-center gap-2 theme-control bg-[var(--btn-primary-bg)] text-sm font-medium text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
                    >
                      {submittingTeam && (
                        <SpinnerGapIcon size={15} className="animate-spin" />
                      )}
                      Add account
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 text-xs text-[var(--text-secondary)]">
                    Your role is <span className="font-mono">staff</span>. Only
                    Owners and Admins can add or remove accounts.
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
                  <div>
                    <h2 className="text-base font-medium text-[var(--text-primary)]">
                      Authorized accounts
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Only accounts listed here can sign in and sync signed
                      store changes
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {teamMembers.length} total
                  </span>
                </div>

                {teamMembers.some((m) => m.id === "default-admin") && (
                  <div className="mt-4 theme-control border border-[#e5a93c]/30 bg-[#e5a93c]/10 px-3.5 py-2.5 text-xs text-[#e5a93c]">
                    Default Admin is active. Add your own Admin account, sign in
                    with it, then remove Default Admin.
                  </div>
                )}

                {loadingTeam ? (
                  <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                    Loading team...
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-[var(--border-hairline)]">
                    {teamMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {member.name}
                            </p>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] capitalize ${member.role === "owner"
                                ? "bg-[var(--accent)]/20 text-[var(--accent-ink)]"
                                : member.role === "admin"
                                  ? "bg-[#4cc38a]/15 text-[#4cc38a]"
                                  : "bg-[var(--bg-raised)] text-[var(--text-secondary)]"
                                }`}
                            >
                              {member.role}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)] truncate">
                            {member.email}
                          </p>
                        </div>

                        {canManageTeam &&
                          member.role !== "owner" &&
                          member.id !== sessionUser.id && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTeamMember(member.id)}
                              className="inline-flex h-8 items-center gap-1 theme-control border border-[var(--border-hairline)] px-2.5 text-xs text-[var(--text-muted)] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                            >
                              <TrashIcon size={13} />
                              Remove
                            </button>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 6. BACKUP (Reset local changes removed) ==================== */}
          {activeSection === "backup" && (
            <div className="max-w-xl theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6">
              <h2 className="text-base font-medium text-[var(--text-primary)]">
                Export or restore JSON
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Download orders, categories, products, and theme settings as a
                JSON backup or restore a saved file.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex h-9 items-center gap-2 theme-control bg-[var(--btn-primary-bg)] px-4 text-xs font-medium text-[var(--btn-primary-text)] hover:opacity-90"
                >
                  <DownloadSimpleIcon size={15} />
                  Download JSON
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json"
                  className="sr-only"
                  onChange={(e) => handleImportBackup(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-2 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-4 text-xs font-medium text-[var(--text-primary)]"
                >
                  <UploadSimpleIcon size={15} />
                  Restore JSON
                </button>
              </div>

              {backupMessage && (
                <p className="mt-3 text-xs text-[#4cc38a]">{backupMessage}</p>
              )}
            </div>
          )}
        </main>
      </div>

      {/* ==================== EDIT PRODUCT MODAL ==================== */}
      {editingPkg && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingPkg(null);
          }}
        >
          <form
            onSubmit={handleSaveEditProduct}
            className="my-auto w-full max-w-lg theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h3 className="text-base font-medium text-[var(--text-primary)]">
                Edit product
              </h3>
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                aria-label="Close edit product"
                className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={resolveCmsMediaUrl(editingPkg.image)}
                alt={editingPkg.name}
                className="h-20 w-20 theme-inner object-cover border border-[var(--border-strong)] bg-[var(--bg-deep)] shrink-0"
              />
              <div className="flex-1">
                <input
                  ref={editPkgFileRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handleEditProductImage(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => editPkgFileRef.current?.click()}
                  disabled={convertingEditImg}
                  className="inline-flex h-9 items-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  <UploadSimpleIcon size={14} />
                  {convertingEditImg
                    ? "Converting to WebP..."
                    : "Replace image (auto WebP)"}
                </button>
                {editImageInfo && (
                  <p className="mt-1.5 text-[11px] text-[#4cc38a]">
                    {editImageInfo}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs text-[var(--text-secondary)]">
                  Product name
                </label>
                <input
                  type="text"
                  required
                  value={editingPkg.name}
                  onChange={(e) =>
                    setEditingPkg({ ...editingPkg, name: e.target.value })
                  }
                  className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[var(--text-secondary)]">
                  Price (NPR)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editingPkg.priceNpr}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      priceNpr: Math.max(1, Number(e.target.value) || 0),
                    })
                  }
                  className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[var(--text-secondary)]">
                  Delivery time
                </label>
                <input
                  type="text"
                  value={editingPkg.deliveryTime}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      deliveryTime: e.target.value,
                    })
                  }
                  className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[var(--text-secondary)]">
                  Category
                </label>
                <select
                  value={editingPkg.category}
                  onChange={(e) =>
                    setEditingPkg({ ...editingPkg, category: e.target.value })
                  }
                  className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {orderedAdminCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] h-10">
                  <input
                    type="checkbox"
                    checked={editingPkg.inStock}
                    onChange={(e) =>
                      setEditingPkg({
                        ...editingPkg,
                        inStock: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded accent-[var(--accent)]"
                  />
                  Visible in storefront
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                className="h-9 theme-control border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 theme-control bg-[var(--accent)] px-4 text-xs font-semibold text-[#070a12] hover:opacity-90"
              >
                Apply changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== REJECT MODAL ==================== */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectTarget(null);
          }}
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-5 shadow-2xl"
          >
            <h3 className="text-base font-medium text-[var(--text-primary)]">
              Reject {rejectTarget.id}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Add a short reason shown on the customer order tracker.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Transaction reference not found on Fonepay statement"
              className="mt-3 w-full theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#e5484d] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-9 theme-control border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 theme-control bg-[#e5484d] px-4 text-xs font-medium text-white"
              >
                Confirm reject
              </button>
            </div>
          </form>
        </div>
      )}
      {/* ==================== UNSAVED CHANGES ALERT MODAL ==================== */}
      {pendingNav && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-nav-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !syncingNow) {
              setPendingNav(null);
            }
          }}
        >
          <div className="w-full max-w-md theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e5a93c]/15 text-[#e5a93c]">
                <CircleExclamationFill className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="unsaved-nav-title"
                  className="text-base font-medium text-[var(--text-primary)]"
                >
                  Unsaved changes
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  You have unsaved local changes
                  {dirtySummaryLabel ? ` in ${dirtySummaryLabel}` : ""}. Save
                  before leaving so your updates are published to the live
                  store.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                disabled={syncingNow}
                onClick={() => setPendingNav(null)}
                className="h-9 theme-control border border-[var(--border-hairline)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                Stay here
              </button>
              <button
                type="button"
                disabled={syncingNow}
                onClick={() => {
                  const target = pendingNav;
                  discardChanges();
                  setDraftSettings(null);
                  setPendingNav(null);
                  executeNavAction(target);
                }}
                className="h-9 theme-control border border-[#e5484d]/35 bg-[#e5484d]/10 px-3.5 text-xs font-medium text-[#e5484d] hover:bg-[#e5484d]/15 disabled:opacity-50"
              >
                Discard &amp; leave
              </button>
              <button
                type="button"
                disabled={syncingNow}
                onClick={async () => {
                  const target = pendingNav;
                  const ok = await handleSimpleSave({
                    ...(hasDraftSettingsDiff ? { settings: draftSettings } : {}),
                  });
                  if (ok) {
                    setPendingNav(null);
                    executeNavAction(target);
                  }
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 theme-control bg-[var(--accent)] px-4 text-xs font-semibold text-[#070a12] hover:opacity-90 disabled:opacity-60"
              >
                {syncingNow ? (
                  <SpinnerGapIcon size={13} className="animate-spin" />
                ) : (
                  <FloppyDiskIcon size={14} />
                )}
                Save &amp; continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
