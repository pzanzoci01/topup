"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowCounterClockwiseIcon,
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  CheckCircleIcon,
  CheckIcon,
  CloudArrowUpIcon,
  CopyIcon,
  DatabaseIcon,
  DiamondIcon,
  DownloadSimpleIcon,
  EnvelopeSimpleIcon,
  GitBranchIcon,
  ListIcon,
  LockKeyIcon,
  MagnifyingGlassIcon,
  PackageIcon,
  PencilSimpleIcon,
  PlusIcon,
  QrCodeIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SpinnerGapIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  UsersIcon,
  WhatsappLogoIcon,
  XCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { StatusBadge } from "@/components/StatusBadge";
import { useStore } from "@/components/StoreProvider";
import {
  convertImageToWebP,
  publishCatalogViaServerApi,
} from "@/lib/githubCms";
import {
  exportDatabaseBackup,
  formatNpr,
  formatRelativeTime,
} from "@/lib/storage";
import type {
  Order,
  OrderStatus,
  PackageCategory,
  SafeTeamMember,
  StoreSettings,
  TopUpPackage,
} from "@/lib/types";

type AdminSection =
  | "orders"
  | "packages"
  | "qr"
  | "team"
  | "github"
  | "backup";
type OrderFilter = "all" | OrderStatus;

const SECTION_TITLES: Record<AdminSection, string> = {
  orders: "Orders",
  packages: "Packages",
  qr: "QR & Gmail",
  team: "Team & Admins",
  github: "GitHub CMS",
  backup: "Backup",
};

export function AdminDashboard() {
  const {
    authChecked,
    nowMs,
    sessionUser,
    cmsStatus,
    orders,
    packages,
    settings,
    hasUnpublishedChanges,
    loginAdmin,
    logoutAdmin,
    setOrderStatus,
    removeOrder,
    updateSettings,
    updatePackages,
    markCmsPublished,
    importBackup,
    resetDemo,
  } = useStore();

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  // Settings form state
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState("");

  // Publish status
  const [publishing, setPublishing] = useState(false);
  const [publishStatus, setPublishStatus] = useState<{
    tone: "ok" | "error" | "info";
    text: string;
  } | null>(null);

  // Add Product CMS form state
  const [newPkgName, setNewPkgName] = useState("");
  const [newPkgCategory, setNewPkgCategory] =
    useState<PackageCategory>("diamonds");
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
  const newPkgFileRef = useRef<HTMLInputElement>(null);
  const editPkgFileRef = useRef<HTMLInputElement>(null);

  const canManageTeam =
    sessionUser?.role === "owner" || sessionUser?.role === "admin";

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
    setDraftSettings(settings);
    setPassword("");
  };

  const handleSwitchSection = (sec: AdminSection) => {
    setActiveSection(sec);
    setMobileNavOpen(false);
    if (sec === "qr") {
      setDraftSettings(settings);
    }
    if (sec === "team") {
      void fetchTeam();
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      setTimeout(() => setCopiedUid(""), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleApprove = (order: Order) => {
    setOrderStatus(
      order.id,
      "processing",
      "Payment verified in Gmail and approved. Topping up Free Fire UID."
    );
  };

  const handleComplete = (order: Order) => {
    setOrderStatus(
      order.id,
      "completed",
      `${order.packageName} delivered to Free Fire UID ${order.playerUid}.`
    );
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
    setRejectTarget(null);
    setRejectReason("");
  };

  // ==================== PRODUCT CMS (AUTO-WEBP) ====================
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

  const handleAddPackage = (e: React.FormEvent) => {
    e.preventDefault();
    const npr = Number(newPkgNpr);
    if (!newPkgName.trim() || !Number.isFinite(npr) || npr <= 0) return;
    const digitsMatch = newPkgName.match(/\d+/);
    const dm = digitsMatch ? Number(digitsMatch[0]) : 0;

    const created: TopUpPackage = {
      id: `pkg-${Date.now().toString(36)}`,
      name: newPkgName.trim(),
      diamonds: dm,
      category: newPkgCategory,
      priceNpr: npr,
      deliveryTime: newPkgDelivery.trim() || "5–10 mins",
      inStock: true,
      image: newPkgImage || "/images/freefire-diamonds/100-diamonds.webp",
    };

    updatePackages([...packages, created], true);
    setNewPkgName("");
    setNewPkgNpr("");
    setNewPkgDelivery("5–10 mins");
    setNewPkgImage("");
    setNewPkgImageInfo("");
    setPublishStatus({
      tone: "info",
      text: `Added "${created.name}" locally. Click Publish to GitHub to deploy live.`,
    });
  };

  const handleSaveEditPackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkg || !editingPkg.name.trim() || editingPkg.priceNpr <= 0) {
      return;
    }
    const next = packages.map((p) => (p.id === editingPkg.id ? editingPkg : p));
    updatePackages(next, true);
    setEditingPkg(null);
    setEditImageInfo("");
    setPublishStatus({
      tone: "info",
      text: `Updated "${editingPkg.name}" locally. Click Publish to GitHub to deploy live.`,
    });
  };

  const handleToggleStock = (pkgId: string) => {
    const next = packages.map((p) =>
      p.id === pkgId ? { ...p, inStock: !p.inStock } : p
    );
    updatePackages(next, true);
  };

  const handleDeletePackage = (pkgId: string) => {
    updatePackages(
      packages.filter((p) => p.id !== pkgId),
      true
    );
    setPublishStatus({
      tone: "info",
      text: "Product removed locally. Click Publish to GitHub to update live store.",
    });
  };

  // ==================== QR & SETTINGS ====================
  const handleQrUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const webp = await convertImageToWebP(file, 720, 0.9);
      const next = { ...draftSettings, fonepayQrUrl: webp.dataUrl };
      setDraftSettings(next);
      updateSettings(next, true);
      setSettingsSavedMsg(
        "Fonepay QR converted to WebP locally. Publish to GitHub to push live."
      );
    } catch {
      setSettingsSavedMsg("Could not process QR image.");
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(draftSettings, true);
    setSettingsSavedMsg(
      "Settings saved locally. Click Publish to GitHub to update live storefront."
    );
    setTimeout(() => setSettingsSavedMsg(""), 4000);
  };

  // ==================== SERVER-SIDE GITHUB CMS PUBLISH ====================
  const handlePublishToGitHub = async () => {
    const configToPublish = activeSection === "qr" ? draftSettings : settings;
    if (activeSection === "qr") {
      updateSettings(draftSettings, true);
    }

    if (!cmsStatus?.configured) {
      setPublishStatus({
        tone: "error",
        text: "Server GitHub env vars are not set yet. Open GitHub CMS in the sidebar for setup instructions.",
      });
      setActiveSection("github");
      return;
    }

    setPublishing(true);
    setPublishStatus({
      tone: "info",
      text: "Publishing WebP images and catalog via server GitHub API...",
    });

    try {
      const result = await publishCatalogViaServerApi(
        packages,
        configToPublish
      );
      updatePackages(result.publishedPackages, false);
      updateSettings(result.publishedConfig, false);
      setDraftSettings(result.publishedConfig);
      markCmsPublished();

      setPublishStatus({
        tone: "ok",
        text: `Published to GitHub (${result.uploadedImagesCount} image${
          result.uploadedImagesCount === 1 ? "" : "s"
        } + catalog.json). Your host will redeploy in ~30 seconds.`,
      });
    } catch (err) {
      setPublishStatus({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Publish failed. Verify server GitHub environment variables.",
      });
    } finally {
      setPublishing(false);
    }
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
        text: "Network error adding team member.",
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
        text: "Network error removing team member.",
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
      <div className="min-h-screen flex items-center justify-center bg-[#0b0d14] text-[#a3a9b8]">
        <div className="flex items-center gap-2.5 text-sm">
          <SpinnerGapIcon size={18} className="animate-spin text-[#60a5fa]" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  // ==================== SESSION LOGIN GATE ====================
  if (!sessionUser) {
    return (
      <div className="min-h-screen flex flex-col bg-[#0b0d14] text-[#eef0f5]">
        <header className="h-16 border-b border-[rgba(238,240,245,0.08)] bg-[#0b0d14]">
          <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563eb] text-[#eef0f5]">
                <DiamondIcon size={16} weight="bold" />
              </span>
              <span className="text-base font-semibold text-[#eef0f5]">
                KM TopUp Nepal
              </span>
            </Link>
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[rgba(238,240,245,0.1)] bg-[#11141c] px-3 text-xs font-medium text-[#a3a9b8] transition-colors hover:text-[#eef0f5]"
            >
              <ArrowLeftIcon size={14} />
              Storefront
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-2xl border border-[rgba(238,240,245,0.1)] bg-[#11141c] p-6 sm:p-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1a1e28] text-[#60a5fa] border border-[rgba(238,240,245,0.08)]">
              <LockKeyIcon size={18} />
            </div>

            <h1 className="mt-5 text-xl font-medium text-[#eef0f5]">
              Admin &amp; staff sign in
            </h1>
            <p className="mt-1.5 text-sm text-[#a3a9b8]">
              Signed HttpOnly session cookie. Closes automatically when you exit
              the browser.
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="admin-email" className="text-xs text-[#a3a9b8]">
                  Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@kmtopupnepal.com"
                  className="w-full h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3.5 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-password"
                  className="text-xs text-[#a3a9b8]"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3.5 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              {loginError && (
                <div className="rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 p-3 text-xs text-[#e5484d]">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#eef0f5] text-sm font-medium text-[#0b0d14] transition-colors hover:bg-white disabled:opacity-60 active:scale-[0.98]"
              >
                {loggingIn && <SpinnerGapIcon size={15} className="animate-spin" />}
                {loggingIn ? "Signing in..." : "Sign in"}
              </button>
            </form>

            {process.env.NODE_ENV === "development" && (
              <div className="mt-6 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4 text-xs">
                <p className="font-medium text-[#a3a9b8]">
                  Local dev default owner
                </p>
                <div className="mt-1.5 space-y-0.5 font-mono text-[#7a8296]">
                  <p>admin@kmtopupnepal.com</p>
                  <p>kmadmin123</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@kmtopupnepal.com");
                    setPassword("kmadmin123");
                  }}
                  className="mt-3 rounded-md border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-1.5 text-xs font-medium text-[#eef0f5] hover:border-[#2563eb]"
                >
                  Fill dev login
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // ==================== SIDEBAR NAVIGATION ITEMS ====================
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
      key: "packages",
      label: "Packages",
      icon: PackageIcon,
      count: String(packages.length),
    },
    {
      key: "qr",
      label: "QR & Gmail",
      icon: QrCodeIcon,
    },
  ];

  const systemNavItems: {
    key: AdminSection;
    label: string;
    icon: typeof UsersIcon;
    dot?: boolean;
  }[] = [
    {
      key: "team",
      label: "Team & Admins",
      icon: UsersIcon,
    },
    {
      key: "github",
      label: "GitHub CMS",
      icon: GitBranchIcon,
      dot: cmsStatus?.configured,
    },
    {
      key: "backup",
      label: "Backup",
      icon: DatabaseIcon,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#07080d] border-r border-[rgba(238,240,245,0.08)]">
      {/* Sidebar Brand */}
      <div className="flex h-14 items-center justify-between px-4 border-b border-[rgba(238,240,245,0.08)]">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2563eb] text-[#eef0f5]">
            <DiamondIcon size={14} weight="bold" />
          </span>
          <span className="text-sm font-semibold text-[#eef0f5]">
            KM TopUp
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close sidebar"
          className="flex h-7 w-7 items-center justify-center rounded-md text-[#7a8296] hover:text-[#eef0f5] lg:hidden"
        >
          <XIcon size={16} />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Admin sidebar" className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-2.5 pb-2 text-xs text-[#7a8296]">Store</p>
        <div className="space-y-1">
          {storeNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSwitchSection(item.key)}
                className={`flex h-9 w-full items-center justify-between rounded-lg px-2.5 text-sm transition-colors duration-150 ${
                  active
                    ? "bg-[#1a1e28] text-[#eef0f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    : "text-[#a3a9b8] hover:bg-[#11141c] hover:text-[#eef0f5]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    size={16}
                    className={active ? "text-[#eef0f5]" : "text-[#7a8296]"}
                  />
                  <span>{item.label}</span>
                </span>
                {item.count && (
                  <span className="font-mono text-xs text-[#7a8296] tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-6 px-2.5 pb-2 text-xs text-[#7a8296]">System</p>
        <div className="space-y-1">
          {systemNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSwitchSection(item.key)}
                className={`flex h-9 w-full items-center justify-between rounded-lg px-2.5 text-sm transition-colors duration-150 ${
                  active
                    ? "bg-[#1a1e28] text-[#eef0f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    : "text-[#a3a9b8] hover:bg-[#11141c] hover:text-[#eef0f5]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    size={16}
                    className={active ? "text-[#eef0f5]" : "text-[#7a8296]"}
                  />
                  <span>{item.label}</span>
                </span>
                {item.dot !== undefined && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      item.dot ? "bg-[#4cc38a]" : "bg-[#7a8296]"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sidebar Footer: Active User + Storefront + Sign Out */}
      <div className="border-t border-[rgba(238,240,245,0.08)] p-3 space-y-2">
        <div className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium text-[#eef0f5]">
              {sessionUser.name}
            </p>
            <span className="rounded bg-[#1a1e28] px-1.5 py-0.5 font-mono text-[10px] text-[#60a5fa] capitalize">
              {sessionUser.role}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-[#7a8296]">
            {sessionUser.email}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Link
            href="/"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] text-xs text-[#a3a9b8] transition-colors hover:text-[#eef0f5]"
          >
            <ArrowLeftIcon size={13} />
            Store
          </Link>
          <button
            type="button"
            onClick={() => void logoutAdmin()}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] text-xs text-[#e5484d] transition-colors hover:border-[#e5484d]/40"
          >
            <SignOutIcon size={13} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  // ==================== AUTHENTICATED SIDEBAR APP SHELL ====================
  return (
    <div className="min-h-screen flex bg-[#0b0d14] text-[#eef0f5]">
      {/* Desktop Fixed Sidebar (248px) */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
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

      {/* Main Fluid Content Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar (56px) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[rgba(238,240,245,0.08)] bg-[#0b0d14]/95 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(238,240,245,0.1)] bg-[#11141c] text-[#a3a9b8] lg:hidden"
            >
              <ListIcon size={16} />
            </button>
            <h1 className="text-base font-medium text-[#eef0f5] truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePublishToGitHub}
              disabled={publishing}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                hasUnpublishedChanges
                  ? "bg-[#2563eb] text-[#eef0f5] hover:bg-[#1d4ed8]"
                  : "border border-[rgba(238,240,245,0.12)] bg-[#11141c] text-[#eef0f5] hover:border-[#2563eb]"
              }`}
            >
              {publishing ? (
                <SpinnerGapIcon size={14} className="animate-spin" />
              ) : (
                <CloudArrowUpIcon size={14} />
              )}
              <span>
                {publishing ? "Publishing..." : "Publish to GitHub"}
              </span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Global Publish Status Banner */}
          {publishStatus && (
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                publishStatus.tone === "ok"
                  ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                  : publishStatus.tone === "error"
                  ? "border-[#e5484d]/30 bg-[#e5484d]/10 text-[#e5484d]"
                  : "border-[#2563eb]/35 bg-[#2563eb]/10 text-[#60a5fa]"
              }`}
            >
              <span>{publishStatus.text}</span>
              <button
                type="button"
                onClick={() => setPublishStatus(null)}
                aria-label="Dismiss message"
                className="shrink-0 opacity-75 hover:opacity-100"
              >
                <XIcon size={14} />
              </button>
            </div>
          )}

          {/* ==================== SECTION 1: ORDERS ==================== */}
          {activeSection === "orders" && (
            <div className="space-y-6">
              {/* Compact Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  { label: "Total orders", value: String(stats.total), tone: "text-[#eef0f5]" },
                  { label: "Pending", value: String(stats.pending), tone: "text-[#e5a93c]" },
                  { label: "Processing", value: String(stats.processing), tone: "text-[#60a5fa]" },
                  { label: "Completed", value: String(stats.completedCount), tone: "text-[#4cc38a]" },
                  {
                    label: "Verified revenue",
                    value: formatNpr(stats.completedRevenue),
                    tone: "text-[#eef0f5]",
                    span: "col-span-2 lg:col-span-1",
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className={`rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-4 ${stat.span || ""}`}
                  >
                    <p className="text-xs text-[#7a8296]">{stat.label}</p>
                    <p
                      className={`mt-2 font-mono text-2xl font-medium tabular-nums ${stat.tone}`}
                    >
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Search & Filter Row */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <MagnifyingGlassIcon
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8296]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Order ID, UID, name, phone, or ref"
                    className="w-full h-10 rounded-lg border border-[rgba(238,240,245,0.1)] bg-[#11141c] pl-10 pr-4 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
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
                      className={`h-8 rounded-lg border px-3 text-xs font-medium transition-colors ${
                        statusFilter === pill.key
                          ? "border-[#2563eb] bg-[#2563eb]/15 text-[#eef0f5]"
                          : "border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#a3a9b8] hover:text-[#eef0f5]"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Orders List */}
              {filteredOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[rgba(238,240,245,0.1)] bg-[#11141c] py-14 text-center">
                  <p className="text-sm text-[#a3a9b8]">No matching orders</p>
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
                        className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-4 sm:p-5"
                      >
                        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 flex-1">
                            <div>
                              <p className="text-xs text-[#7a8296]">Order ID</p>
                              <p className="mt-0.5 font-mono text-sm font-medium text-[#60a5fa] tabular-nums">
                                {order.id}
                              </p>
                              <div className="mt-2 flex items-center gap-2">
                                <StatusBadge status={order.status} compact />
                                <span className="font-mono text-[11px] text-[#7a8296]">
                                  {formatRelativeTime(order.createdAt, nowMs)}
                                </span>
                              </div>
                            </div>

                            <div>
                              <p className="text-xs text-[#7a8296]">
                                Customer &amp; phone
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-[#eef0f5]">
                                {order.customerName}
                              </p>
                              <a
                                href={`https://wa.me/${
                                  cleanPhone.startsWith("977")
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
                              <p className="text-xs text-[#7a8296]">
                                Free Fire Player ID
                              </p>
                              <div className="mt-0.5 flex items-center gap-2">
                                <span className="font-mono text-sm font-medium text-[#eef0f5] tabular-nums">
                                  {order.playerUid}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyUid(order.playerUid)}
                                  className="inline-flex items-center gap-1 rounded border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-1.5 py-0.5 text-[11px] text-[#a3a9b8] hover:text-[#eef0f5]"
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
                              <p className="mt-1 text-xs text-[#a3a9b8]">
                                {order.packageName}
                                {order.playerIgn ? ` · ${order.playerIgn}` : ""}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-[#7a8296]">
                                Amount &amp; reference
                              </p>
                              <p className="mt-0.5 font-mono text-sm font-medium text-[#eef0f5] tabular-nums">
                                {formatNpr(order.amountNpr)}
                              </p>
                              <p className="mt-1 font-mono text-xs text-[#a3a9b8] break-all">
                                {order.transactionRef}
                              </p>
                              <p className="mt-1 text-[11px] text-[#7a8296] truncate">
                                Receipt: {order.screenshotFileName}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-[rgba(238,240,245,0.08)] pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5">
                            <a
                              href={gmailSearchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 text-xs font-medium text-[#eef0f5] hover:border-[#2563eb]"
                            >
                              <EnvelopeSimpleIcon
                                size={14}
                                className="text-[#60a5fa]"
                              />
                              Gmail receipt
                              <ArrowSquareOutIcon
                                size={12}
                                className="text-[#7a8296]"
                              />
                            </a>

                            {order.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleApprove(order)}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-xs font-medium text-[#eef0f5] hover:bg-[#1d4ed8]"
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
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e5484d]/35 bg-[#e5484d]/10 px-3.5 text-xs font-medium text-[#e5484d] hover:bg-[#e5484d]/20"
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
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4cc38a] px-3.5 text-xs font-medium text-[#07080d] hover:opacity-90"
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
                                  className="inline-flex h-9 items-center rounded-lg border border-[#e5484d]/35 bg-[#e5484d]/10 px-3 text-xs font-medium text-[#e5484d]"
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
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[rgba(238,240,245,0.08)] text-[#7a8296] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                              >
                                <TrashIcon size={14} />
                              </button>
                            )}
                          </div>
                        </div>

                        {order.statusNote && (
                          <p className="mt-3 border-t border-[rgba(238,240,245,0.06)] pt-2.5 text-xs text-[#7a8296]">
                            Note:{" "}
                            <span className="text-[#a3a9b8]">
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

          {/* ==================== SECTION 2: PACKAGES CMS ==================== */}
          {activeSection === "packages" && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddPackage}
                className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-5"
              >
                <h2 className="text-base font-medium text-[#eef0f5]">
                  Add product
                </h2>
                <p className="mt-1 text-xs text-[#7a8296]">
                  Images convert automatically to WebP in the browser before
                  publishing.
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
                      className="flex w-full aspect-square max-w-[172px] flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-[rgba(238,240,245,0.16)] bg-[#0b0d14] text-center transition-colors hover:border-[#2563eb]"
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
                            className="text-[#a3a9b8]"
                          />
                          <span className="px-3 text-xs text-[#a3a9b8]">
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
                      <label className="text-xs text-[#a3a9b8]">
                        Product name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newPkgName}
                        onChange={(e) => setNewPkgName(e.target.value)}
                        placeholder="Weekly Membership"
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[#a3a9b8]">
                        Price (NPR) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={newPkgNpr}
                        onChange={(e) => setNewPkgNpr(e.target.value)}
                        placeholder="215"
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 font-mono text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[#a3a9b8]">
                        Delivery time
                      </label>
                      <input
                        type="text"
                        value={newPkgDelivery}
                        onChange={(e) => setNewPkgDelivery(e.target.value)}
                        placeholder="5–10 mins"
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[#a3a9b8]">Category</label>
                      <select
                        value={newPkgCategory}
                        onChange={(e) =>
                          setNewPkgCategory(e.target.value as PackageCategory)
                        }
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                      >
                        <option value="diamonds">Diamonds</option>
                        <option value="memberships">Membership</option>
                        <option value="passes">Pass</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2 pt-1">
                      <button
                        type="submit"
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#eef0f5] px-5 text-sm font-medium text-[#0b0d14] hover:bg-white"
                      >
                        <PlusIcon size={15} />
                        Add product
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex flex-col justify-between rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <img
                        src={pkg.image}
                        alt={pkg.name}
                        className="h-16 w-16 rounded-xl object-cover border border-[rgba(238,240,245,0.1)] bg-[#07080d] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-[#eef0f5] truncate">
                            {pkg.name}
                          </p>
                          {pkg.image.startsWith("data:") && (
                            <span className="shrink-0 rounded bg-[#2563eb]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#60a5fa]">
                              Draft WebP
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-sm font-medium text-[#eef0f5] tabular-nums">
                          {formatNpr(pkg.priceNpr)}
                        </p>
                        <p className="mt-0.5 text-xs text-[#7a8296]">
                          {pkg.deliveryTime} · {pkg.category}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[rgba(238,240,245,0.08)] pt-3">
                      <button
                        type="button"
                        onClick={() => handleToggleStock(pkg.id)}
                        className={`h-8 rounded-md border px-2.5 text-xs font-medium ${
                          pkg.inStock
                            ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                            : "border-[rgba(238,240,245,0.1)] bg-[#1a1e28] text-[#7a8296]"
                        }`}
                      >
                        {pkg.inStock ? "Visible" : "Hidden"}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPkg({ ...pkg });
                            setEditImageInfo("");
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-2.5 text-xs font-medium text-[#eef0f5] hover:border-[#2563eb]"
                        >
                          <PencilSimpleIcon size={13} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePackage(pkg.id)}
                          aria-label={`Delete ${pkg.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-[rgba(238,240,245,0.08)] text-[#7a8296] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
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

          {/* ==================== SECTION 3: QR & GMAIL ==================== */}
          {activeSection === "qr" && (
            <form
              onSubmit={handleSaveSettings}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-5 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-5">
                <h2 className="text-base font-medium text-[#eef0f5]">
                  Fonepay QR code
                </h2>
                <p className="mt-1 text-xs text-[#7a8296]">
                  Auto-converted to WebP and committed on publish.
                </p>

                <div className="mt-4 flex flex-col items-center rounded-xl bg-white p-4">
                  <img
                    src={draftSettings.fonepayQrUrl}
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
                  className="mt-4 w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1a1e28] border border-[rgba(238,240,245,0.12)] text-xs font-medium text-[#eef0f5] hover:border-[#2563eb]"
                >
                  <UploadSimpleIcon size={15} />
                  Upload Fonepay QR
                </button>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-medium text-[#eef0f5]">
                  Gmail receipts &amp; store contact
                </h2>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[#a3a9b8]">
                    Receiving Gmail for payment screenshots
                  </label>
                  <input
                    type="email"
                    value={draftSettings.orderGmail}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        orderGmail: e.target.value,
                      })
                    }
                    placeholder="kmtopupnepal@gmail.com"
                    className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                  />
                  <p className="text-[11px] text-[#7a8296]">
                    Screenshots are sent straight to Gmail via FormSubmit and
                    never stored on the site.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[#a3a9b8]">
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
                      className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[#a3a9b8]">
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
                      className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[#a3a9b8]">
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
                      className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 font-mono text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[#a3a9b8]">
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
                      className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 font-mono text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[#a3a9b8]">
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
                    className="rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 py-2 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                  />
                </div>

                {settingsSavedMsg && (
                  <p className="text-xs text-[#4cc38a]">{settingsSavedMsg}</p>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center rounded-lg bg-[#eef0f5] px-5 text-sm font-medium text-[#0b0d14] hover:bg-white"
                  >
                    Save locally
                  </button>
                  <button
                    type="button"
                    onClick={handlePublishToGitHub}
                    disabled={publishing}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563eb] px-5 text-sm font-medium text-[#eef0f5] hover:bg-[#1d4ed8] disabled:opacity-60"
                  >
                    <CloudArrowUpIcon size={16} />
                    {publishing ? "Publishing..." : "Save & publish"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* ==================== SECTION 4: TEAM & ADMINS ==================== */}
          {activeSection === "team" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Add Admin / Staff Form */}
              <div className="lg:col-span-5 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-5">
                <div className="flex items-center gap-2">
                  <UserPlusIcon size={18} className="text-[#60a5fa]" />
                  <h2 className="text-base font-medium text-[#eef0f5]">
                    Add admin or staff
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#7a8296]">
                  Passwords are hashed server-side with salted scrypt and stored
                  in <span className="font-mono text-[#a3a9b8]">config/team.json</span>{" "}
                  (outside <span className="font-mono text-[#a3a9b8]">public/</span> so visitors cannot download it).
                </p>

                {canManageTeam ? (
                  <form onSubmit={handleAddTeamMember} className="mt-4 space-y-3.5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[#a3a9b8]">Full name</label>
                      <input
                        type="text"
                        required
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        placeholder="Suman Thapa"
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[#a3a9b8]">Email</label>
                      <input
                        type="email"
                        required
                        value={teamEmail}
                        onChange={(e) => setTeamEmail(e.target.value)}
                        placeholder="staff@kmtopupnepal.com"
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[#a3a9b8]">
                        Password (min 6 characters)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={teamPassword}
                        onChange={(e) => setTeamPassword(e.target.value)}
                        placeholder="Set strong password"
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs text-[#a3a9b8]">Role</label>
                      <select
                        value={teamRole}
                        onChange={(e) =>
                          setTeamRole(e.target.value as "admin" | "staff")
                        }
                        className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                      >
                        <option value="staff">
                          Staff — Manage orders &amp; publish packages
                        </option>
                        <option value="admin">
                          Admin — Full access including Team management
                        </option>
                      </select>
                    </div>

                    {teamFeedback && (
                      <div
                        className={`rounded-lg border p-3 text-xs ${
                          teamFeedback.tone === "ok"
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
                      className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#eef0f5] text-sm font-medium text-[#0b0d14] hover:bg-white disabled:opacity-60"
                    >
                      {submittingTeam && (
                        <SpinnerGapIcon size={15} className="animate-spin" />
                      )}
                      Add account
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4 text-xs text-[#a3a9b8]">
                    Your current role is{" "}
                    <span className="font-mono text-[#eef0f5]">staff</span>.
                    Only Owners and Admins can add or remove accounts.
                  </div>
                )}
              </div>

              {/* Active Team Directory */}
              <div className="lg:col-span-7 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-5">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-[rgba(238,240,245,0.08)]">
                  <div>
                    <h2 className="text-base font-medium text-[#eef0f5]">
                      Authorized accounts
                    </h2>
                    <p className="text-xs text-[#7a8296]">
                      Only accounts listed here can access /ad-min/control and
                      GitHub CMS
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#7a8296] tabular-nums">
                    {teamMembers.length} total
                  </span>
                </div>

                {loadingTeam ? (
                  <div className="py-10 text-center text-xs text-[#7a8296]">
                    Loading team...
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-[rgba(238,240,245,0.06)]">
                    {teamMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-[#eef0f5] truncate">
                              {member.name}
                            </p>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] capitalize ${
                                member.role === "owner"
                                  ? "bg-[#2563eb]/20 text-[#60a5fa]"
                                  : member.role === "admin"
                                  ? "bg-[#4cc38a]/15 text-[#4cc38a]"
                                  : "bg-[#1a1e28] text-[#a3a9b8]"
                              }`}
                            >
                              {member.role}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-xs text-[#7a8296] truncate">
                            {member.email}
                          </p>
                        </div>

                        {canManageTeam &&
                          member.role !== "owner" &&
                          member.id !== sessionUser.id && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTeamMember(member.id)}
                              aria-label={`Remove ${member.email}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-[rgba(238,240,245,0.08)] px-2.5 text-xs text-[#7a8296] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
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

          {/* ==================== SECTION 5: SERVER-SIDE GITHUB CMS ==================== */}
          {activeSection === "github" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheckIcon size={18} className="text-[#60a5fa]" />
                    <h2 className="text-base font-medium text-[#eef0f5]">
                      Server CMS status
                    </h2>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${
                      cmsStatus?.configured
                        ? "bg-[#4cc38a]/15 text-[#4cc38a]"
                        : "bg-[#e5a93c]/15 text-[#e5a93c]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        cmsStatus?.configured ? "bg-[#4cc38a]" : "bg-[#e5a93c]"
                      }`}
                    />
                    {cmsStatus?.configured ? "Connected" : "Env not set"}
                  </span>
                </div>

                <div className="rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#7a8296]">Repository</span>
                    <span className="font-mono text-[#eef0f5]">
                      {cmsStatus?.repoHint || "Set GITHUB_OWNER & GITHUB_REPO"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#7a8296]">Branch</span>
                    <span className="font-mono text-[#eef0f5]">
                      {cmsStatus?.branch || "main"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#7a8296]">Token exposure</span>
                    <span className="font-mono text-[#4cc38a]">
                      Server-only (never sent to browser)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePublishToGitHub}
                  disabled={publishing || !cmsStatus?.configured}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563eb] text-sm font-medium text-[#eef0f5] hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  {publishing ? (
                    <SpinnerGapIcon size={15} className="animate-spin" />
                  ) : (
                    <CloudArrowUpIcon size={16} />
                  )}
                  {publishing
                    ? "Publishing to GitHub..."
                    : "Publish catalog & images now"}
                </button>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-medium text-[#eef0f5]">
                  Environment variables (zero hard-coded secrets)
                </h2>
                <p className="text-xs leading-relaxed text-[#a3a9b8]">
                  Add these environment variables in your hosting dashboard
                  (Vercel, Netlify, or `.env.local` locally). Nothing is hard
                  coded in source code, and only signed-in Admins and Staff can
                  read CMS status or trigger a publish.
                </p>

                <pre className="overflow-x-auto rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#07080d] p-4 font-mono text-xs leading-relaxed text-[#a3a9b8]">
{`ADMIN_EMAIL=admin@kmtopupnepal.com
ADMIN_PASSWORD=your-strong-password
SESSION_SECRET=a-long-random-64-char-secret

GITHUB_OWNER=your-github-username
GITHUB_REPO=topup-site
GITHUB_BRANCH=main
GITHUB_TOKEN=github_pat_with_contents_read_write`}
                </pre>

                <p className="text-xs text-[#7a8296]">
                  Tip: Keep the GitHub repository{" "}
                  <strong className="text-[#eef0f5]">Private</strong> so{" "}
                  <span className="font-mono">config/team.json</span> stays
                  private while Vercel/Netlify deploys the public site cleanly.
                </p>
              </div>
            </div>
          )}

          {/* ==================== SECTION 6: BACKUP ==================== */}
          {activeSection === "backup" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-6">
                <h2 className="text-base font-medium text-[#eef0f5]">
                  Export or restore JSON
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a3a9b8]">
                  Download orders, packages, and settings as JSON or restore a
                  backup file.
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#eef0f5] px-4 text-xs font-medium text-[#0b0d14] hover:bg-white"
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
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-4 text-xs font-medium text-[#eef0f5]"
                  >
                    <UploadSimpleIcon size={15} />
                    Restore JSON
                  </button>
                </div>

                {backupMessage && (
                  <p className="mt-3 text-xs text-[#4cc38a]">{backupMessage}</p>
                )}
              </div>

              <div className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-6">
                <h2 className="text-base font-medium text-[#eef0f5]">
                  Reset local changes
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a3a9b8]">
                  Discard unpublished local edits and reload published catalog
                  files.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    resetDemo();
                    setBackupMessage("Local state reset.");
                  }}
                  className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5484d]/35 bg-[#e5484d]/10 px-4 text-xs font-medium text-[#e5484d] hover:bg-[#e5484d]/20"
                >
                  <ArrowCounterClockwiseIcon size={15} />
                  Reset local data
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ==================== EDIT PRODUCT MODAL ==================== */}
      {editingPkg && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingPkg(null);
          }}
        >
          <form
            onSubmit={handleSaveEditPackage}
            className="my-auto w-full max-w-lg rounded-2xl border border-[rgba(238,240,245,0.12)] bg-[#11141c] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <h3 className="text-base font-medium text-[#eef0f5]">
                Edit product
              </h3>
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                aria-label="Close edit product"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={editingPkg.image}
                alt={editingPkg.name}
                className="h-20 w-20 rounded-xl object-cover border border-[rgba(238,240,245,0.12)] bg-[#07080d] shrink-0"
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
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 text-xs font-medium text-[#eef0f5] hover:border-[#2563eb]"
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
                <label className="text-xs text-[#a3a9b8]">Product name</label>
                <input
                  type="text"
                  required
                  value={editingPkg.name}
                  onChange={(e) =>
                    setEditingPkg({ ...editingPkg, name: e.target.value })
                  }
                  className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#a3a9b8]">Price (NPR)</label>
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
                  className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 font-mono text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#a3a9b8]">Delivery time</label>
                <input
                  type="text"
                  value={editingPkg.deliveryTime}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      deliveryTime: e.target.value,
                    })
                  }
                  className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#a3a9b8]">Category</label>
                <select
                  value={editingPkg.category}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      category: e.target.value as PackageCategory,
                    })
                  }
                  className="h-10 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] px-3 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                >
                  <option value="diamonds">Diamonds</option>
                  <option value="memberships">Membership</option>
                  <option value="passes">Pass</option>
                </select>
              </div>

              <div className="flex items-end">
                <label className="inline-flex items-center gap-2 text-xs text-[#eef0f5] h-10">
                  <input
                    type="checkbox"
                    checked={editingPkg.inStock}
                    onChange={(e) =>
                      setEditingPkg({
                        ...editingPkg,
                        inStock: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-slate-600 accent-[#2563eb]"
                  />
                  Visible in storefront
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[rgba(238,240,245,0.08)]">
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                className="h-9 rounded-lg border border-[rgba(238,240,245,0.1)] px-4 text-xs font-medium text-[#a3a9b8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#2563eb] px-4 text-xs font-medium text-[#eef0f5] hover:bg-[#1d4ed8]"
              >
                Save changes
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectTarget(null);
          }}
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl border border-[rgba(238,240,245,0.12)] bg-[#11141c] p-5 shadow-2xl"
          >
            <h3 className="text-base font-medium text-[#eef0f5]">
              Reject {rejectTarget.id}
            </h3>
            <p className="mt-1 text-xs text-[#a3a9b8]">
              Add a short reason shown on the customer order tracker.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Transaction reference not found on Fonepay statement"
              className="mt-3 w-full rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] p-3 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#e5484d] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-9 rounded-lg border border-[rgba(238,240,245,0.1)] px-4 text-xs font-medium text-[#a3a9b8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#e5484d] px-4 text-xs font-medium text-white"
              >
                Confirm reject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
