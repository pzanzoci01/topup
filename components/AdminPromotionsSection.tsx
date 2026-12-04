"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "@heroui/react";
import {
  CircleCheckFill,
  CircleExclamationFill,
} from "@gravity-ui/icons";
import {
  CopyIcon,
  DesktopIcon,
  DeviceMobileIcon,
  EyeIcon,
  EyeSlashIcon,
  MegaphoneIcon,
  PencilSimpleIcon,
  PlusIcon,
  SpinnerGapIcon,
  TrashIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { PromoBannerCarousel } from "@/components/PromoBannerCarousel";
import {
  FullWidthPromoBanner,
  HalfWidthPromoBanner,
  PromoIconGlyph,
  SimplePromotionsStrip,
} from "@/components/PromotionsShowcase";
import { convertImageToWebP, resolveCmsMediaUrl } from "@/lib/githubCms";
import {
  formatScheduleLabel,
  getActivePromotions,
  getPromotionEffectiveStatus,
  getPromotionStats,
  toDatetimeLocalValue,
} from "@/lib/promotions";
import type {
  Promotion,
  PromotionEffectiveStatus,
  PromotionIcon,
  PromotionImagePosition,
  PromotionType,
} from "@/lib/types";

interface AdminPromotionsSectionProps {
  promotions: Promotion[];
  nowMs: number | null;
  brandName?: string;
  onUpdatePromotions: (next: Promotion[], forceSync?: boolean) => Promise<void>;
}

type StatusFilter = "all" | PromotionEffectiveStatus;
type TypeFilter = "all" | PromotionType;

const STATUS_BADGE_STYLES: Record<PromotionEffectiveStatus, string> = {
  active:
    "border-[#4cc38a]/30 bg-[#4cc38a]/12 text-[#4cc38a]",
  scheduled:
    "border-[#60a5fa]/30 bg-[#60a5fa]/12 text-[#60a5fa]",
  draft:
    "border-[var(--border-strong)] bg-[var(--bg-raised)] text-[var(--text-secondary)]",
  expired:
    "border-[#e5a93c]/30 bg-[#e5a93c]/12 text-[#e5a93c]",
  disabled:
    "border-[#e5484d]/30 bg-[#e5484d]/10 text-[#e5484d]",
};

const TYPE_LABELS: Record<PromotionType, string> = {
  "full-banner": "Full-width banner",
  "half-banner": "Half-width banner",
  simple: "Simple promotion",
};

const ICON_OPTIONS: Array<{ value: PromotionIcon; label: string }> = [
  { value: "none", label: "None" },
  { value: "tag", label: "Tag" },
  { value: "fire", label: "Fire" },
  { value: "sparkle", label: "Sparkle" },
  { value: "gift", label: "Gift" },
  { value: "lightning", label: "Lightning" },
  { value: "megaphone", label: "Announcement" },
];

const POSITION_OPTIONS: Array<{
  value: PromotionImagePosition;
  label: string;
}> = [
  { value: "center", label: "Center" },
  { value: "top", label: "Top" },
  { value: "bottom", label: "Bottom" },
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
];

function createEmptyDraft(type: PromotionType = "full-banner"): Promotion {
  const now = new Date().toISOString();
  return {
    id: `promo-${Date.now().toString(36)}`,
    type,
    title: "",
    description: "",
    desktopImage: "",
    mobileImage: "",
    imagePosition: "center",
    badgeLabel: "",
    icon: type === "simple" ? "tag" : "none",
    ctaLabel: "",
    ctaUrl: "#products",
    displayOrder: 1,
    startDate: "",
    endDate: "",
    status: "draft",
    enabled: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function AdminPromotionsSection({
  promotions,
  nowMs,
  brandName = "KM TOPUP",
  onUpdatePromotions,
}: AdminPromotionsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [editingDraft, setEditingDraft] = useState<Promotion | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">(
    "desktop"
  );
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);

  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(
    () => getPromotionStats(promotions, nowMs),
    [promotions, nowMs]
  );

  const liveSlots = useMemo(
    () => getActivePromotions(promotions, nowMs),
    [promotions, nowMs]
  );

  const filteredPromotions = useMemo(() => {
    return promotions
      .filter((p) => {
        if (typeFilter !== "all" && p.type !== typeFilter) return false;
        if (statusFilter !== "all") {
          return getPromotionEffectiveStatus(p, nowMs) === statusFilter;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.type !== b.type) return a.type.localeCompare(b.type);
        if (a.displayOrder !== b.displayOrder) {
          return a.displayOrder - b.displayOrder;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [promotions, statusFilter, typeFilter, nowMs]);

  const startCreate = (type: PromotionType = "full-banner") => {
    const draft = createEmptyDraft(type);
    if (type === "half-banner") {
      const slot1Taken = promotions.some(
        (p) =>
          p.type === "half-banner" &&
          p.displayOrder === 1 &&
          getPromotionEffectiveStatus(p, nowMs) === "active"
      );
      draft.displayOrder = slot1Taken ? 2 : 1;
    } else if (type === "simple") {
      draft.displayOrder =
        promotions.filter((p) => p.type === "simple").length + 1;
    }
    setIsCreatingNew(true);
    setEditingDraft(draft);
    setPreviewViewport("desktop");
  };

  const startEdit = (promo: Promotion) => {
    setIsCreatingNew(false);
    setEditingDraft({
      ...promo,
      startDate: toDatetimeLocalValue(promo.startDate),
      endDate: toDatetimeLocalValue(promo.endDate),
    });
    setPreviewViewport("desktop");
  };

  const handleUploadImage = async (
    file: File | undefined,
    target: "desktopImage" | "mobileImage"
  ) => {
    if (!file || !editingDraft) return;
    if (target === "desktopImage") setUploadingDesktop(true);
    else setUploadingMobile(true);
    try {
      const maxDim = target === "desktopImage" ? 1600 : 900;
      const webp = await convertImageToWebP(file, maxDim, 0.86);
      setEditingDraft({
        ...editingDraft,
        [target]: webp.dataUrl,
      });
      toast.success("Image ready", {
        description: `Converted to WebP (${Math.max(
          1,
          Math.round(webp.blob.size / 1024)
        )} KB)`,
      });
    } catch {
      toast.danger("Could not convert image", {
        description: "Upload a valid JPG, PNG, or WebP file.",
      });
    } finally {
      if (target === "desktopImage") setUploadingDesktop(false);
      else setUploadingMobile(false);
    }
  };

  const handleSaveEditor = async (mode: "draft" | "publish") => {
    if (!editingDraft) return;
    if (!editingDraft.title.trim()) {
      toast.warning("Title required", {
        description: "Enter a heading or title for this promotion.",
        indicator: <CircleExclamationFill className="h-4 w-4 text-[#e5a93c]" />,
      });
      return;
    }

    if (
      editingDraft.startDate &&
      editingDraft.endDate &&
      editingDraft.endDate < editingDraft.startDate
    ) {
      toast.warning("Invalid schedule", {
        description: "End date must be after the start date.",
        indicator: <CircleExclamationFill className="h-4 w-4 text-[#e5a93c]" />,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const cleaned: Promotion = {
      ...editingDraft,
      title: editingDraft.title.trim(),
      description: editingDraft.description.trim(),
      badgeLabel: editingDraft.badgeLabel?.trim() || "",
      ctaLabel: editingDraft.ctaLabel?.trim() || "",
      ctaUrl: editingDraft.ctaUrl?.trim() || "",
      desktopImage:
        editingDraft.type === "simple"
          ? undefined
          : editingDraft.desktopImage?.trim() || undefined,
      mobileImage:
        editingDraft.type === "full-banner"
          ? editingDraft.mobileImage?.trim() || undefined
          : undefined,
      displayOrder:
        editingDraft.type === "half-banner"
          ? editingDraft.displayOrder === 2
            ? 2
            : 1
          : Math.max(1, Number(editingDraft.displayOrder) || 1),
      status: mode === "draft" ? "draft" : "published",
      enabled: mode === "draft" ? false : true,
      updatedAt: nowIso,
      createdAt: editingDraft.createdAt || nowIso,
    };

    const next = isCreatingNew
      ? [cleaned, ...promotions]
      : promotions.map((p) => (p.id === cleaned.id ? cleaned : p));

    setEditingDraft(null);
    setIsCreatingNew(false);
    await onUpdatePromotions(next, true);

    toast.info(
      mode === "draft"
        ? "Promotion saved as local draft"
        : "Promotion staged locally",
      {
        description: `${cleaned.title} — click Save in the top bar to publish.`,
        indicator: <CircleCheckFill className="h-4 w-4 text-[#4cc38a]" />,
      }
    );
  };

  const handleDuplicate = async (promo: Promotion) => {
    const nowIso = new Date().toISOString();
    const copy: Promotion = {
      ...promo,
      id: `promo-${Date.now().toString(36)}`,
      title: `${promo.title} (Copy)`,
      status: "draft",
      enabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next = [copy, ...promotions];
    await onUpdatePromotions(next, false);
    toast.info("Promotion duplicated locally", {
      description: `${copy.title} — click Save in the top bar to publish.`,
    });
  };

  const handleTogglePublish = async (promo: Promotion) => {
    const eff = getPromotionEffectiveStatus(promo, nowMs);
    const shouldEnable = eff === "draft" || eff === "disabled";
    const next = promotions.map((p) =>
      p.id === promo.id
        ? {
            ...p,
            status: shouldEnable
              ? ("published" as const)
              : ("disabled" as const),
            enabled: shouldEnable,
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    await onUpdatePromotions(next, true);
    toast.info(
      shouldEnable ? "Promotion enabled locally" : "Promotion disabled locally",
      { description: `${promo.title} — click Save in the top bar to publish.` }
    );
  };

  const handleDelete = async (promo: Promotion) => {
    const next = promotions.filter((p) => p.id !== promo.id);
    await onUpdatePromotions(next, true);
    toast.info("Promotion removed locally", {
      description: `${promo.title} — click Save in the top bar to publish.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Compact Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Total", value: stats.total, filter: "all" as const },
          { label: "Active", value: stats.active, filter: "active" as const },
          {
            label: "Scheduled",
            value: stats.scheduled,
            filter: "scheduled" as const,
          },
          { label: "Draft", value: stats.draft, filter: "draft" as const },
          {
            label: "Expired",
            value: stats.expired,
            filter: "expired" as const,
          },
        ].map((metric) => (
          <button
            key={metric.label}
            type="button"
            onClick={() => setStatusFilter(metric.filter)}
            className={`theme-inner border p-3.5 text-left transition-colors ${
              statusFilter === metric.filter
                ? "border-[var(--accent)] bg-[var(--accent)]/10"
                : "border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
            }`}
          >
            <p className="text-xs text-[var(--text-muted)]">{metric.label}</p>
            <p className="mt-1 font-mono text-xl font-medium text-[var(--text-primary)] tabular-nums">
              {metric.value}
            </p>
          </button>
        ))}
      </div>

      {/* Live Homepage Promotion Formats Overview + Placeholder Preview */}
      {!editingDraft && (
        <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Currently running on homepage (by Promotion format)
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Shows which format is live right now. Publishing a custom{" "}
                <strong className="text-[var(--text-primary)]">
                  Full-width
                </strong>{" "}
                banner automatically replaces the default Nepal placeholder
                carousel.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Slot 1: Full-width */}
            <div className="flex flex-col justify-between gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Full-width banner
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      liveSlots.fullBanner
                        ? "border-[#4cc38a]/35 bg-[#4cc38a]/12 text-[#4cc38a]"
                        : "border-[#e5a93c]/35 bg-[#e5a93c]/12 text-[#e5a93c]"
                    }`}
                  >
                    {liveSlots.fullBanner ? "Custom live" : "Placeholder live"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] truncate">
                  {liveSlots.fullBanner
                    ? liveSlots.fullBanner.title
                    : "4-slide Nepal Membership & Top-Up Carousel"}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  liveSlots.fullBanner
                    ? startEdit(liveSlots.fullBanner)
                    : startCreate("full-banner")
                }
                className="h-8 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                {liveSlots.fullBanner
                  ? "Edit active full-width"
                  : "Replace with custom full-width"}
              </button>
            </div>

            {/* Slot 2: Half-width */}
            <div className="flex flex-col justify-between gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Half-width banners
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      liveSlots.halfBanners.length > 0
                        ? "border-[#4cc38a]/35 bg-[#4cc38a]/12 text-[#4cc38a]"
                        : "border-[var(--border-strong)] bg-[var(--bg-raised)] text-[var(--text-muted)]"
                    }`}
                  >
                    {liveSlots.halfBanners.length > 0
                      ? `${liveSlots.halfBanners.length}/2 live`
                      : "None active"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] truncate">
                  {liveSlots.halfBanners.length > 0
                    ? liveSlots.halfBanners.map((b) => b.title).join(" · ")
                    : "Hidden on homepage until you add one"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => startCreate("half-banner")}
                className="h-8 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                + Add half-width banner
              </button>
            </div>

            {/* Slot 3: Simple */}
            <div className="flex flex-col justify-between gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Simple promotions
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      liveSlots.simplePromotions.length > 0
                        ? "border-[#4cc38a]/35 bg-[#4cc38a]/12 text-[#4cc38a]"
                        : "border-[var(--border-strong)] bg-[var(--bg-raised)] text-[var(--text-muted)]"
                    }`}
                  >
                    {liveSlots.simplePromotions.length > 0
                      ? `${liveSlots.simplePromotions.length} live`
                      : "None active"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] truncate">
                  {liveSlots.simplePromotions.length > 0
                    ? liveSlots.simplePromotions.map((s) => s.title).join(" · ")
                    : "Hidden on homepage until you add one"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => startCreate("simple")}
                className="h-8 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                + Add simple promotion
              </button>
            </div>
          </div>

          {/* Live Preview of the Active Placeholder Carousel when no custom Full-width banner exists */}
          {!liveSlots.fullBanner && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#e5a93c]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#e5a93c]" />
                  Active placeholder preview · Format: Full-width banner
                  (4-slide Nepal Carousel)
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Auto-replaced once you publish a Full-width banner
                </span>
              </div>
              <PromoBannerCarousel brandName={brandName} compact />
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Promotion Editor with Live Preview */}
      {editingDraft ? (
        <div className="theme-inner border border-[var(--border-strong)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <h2 className="text-base font-medium text-[var(--text-primary)]">
                {isCreatingNew ? "Create promotion" : "Edit promotion"}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Changes preview live on the right. Schedule times use Nepal Time
                (NPT).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingDraft(null);
                setIsCreatingNew(false);
              }}
              aria-label="Close editor"
              className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <XIcon size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left: Form */}
            <div className="xl:col-span-6 space-y-4">
              {/* Type selector */}
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  Promotion format
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "full-banner", label: "Full-width" },
                      { id: "half-banner", label: "Half-width" },
                      { id: "simple", label: "Simple" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setEditingDraft({
                          ...editingDraft,
                          type: opt.id,
                          displayOrder:
                            opt.id === "half-banner"
                              ? editingDraft.displayOrder === 2
                                ? 2
                                : 1
                              : editingDraft.displayOrder,
                        })
                      }
                      className={`h-9 theme-control border px-3 text-xs font-medium transition-colors ${
                        editingDraft.type === opt.id
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={editingDraft.title}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, title: e.target.value })
                    }
                    placeholder="Weekend Bonus Diamonds"
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Offer label (optional)
                  </label>
                  <input
                    type="text"
                    value={editingDraft.badgeLabel || ""}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        badgeLabel: e.target.value,
                      })
                    }
                    placeholder="20% OFF"
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[var(--text-secondary)]">
                  Short description
                </label>
                <textarea
                  rows={2}
                  value={editingDraft.description}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      description: e.target.value,
                    })
                  }
                  placeholder="Short promotional copy displayed cleanly on the homepage."
                  className="theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none resize-none"
                />
              </div>

              {/* Image uploads for full-banner and half-banner */}
              {editingDraft.type !== "simple" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[var(--text-secondary)]">
                        {editingDraft.type === "full-banner"
                          ? "Desktop image"
                          : "Banner image"}
                      </span>
                      {editingDraft.desktopImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingDraft({
                              ...editingDraft,
                              desktopImage: "",
                            })
                          }
                          className="text-[11px] text-[#e5484d] hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      ref={desktopInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        void handleUploadImage(
                          e.target.files?.[0],
                          "desktopImage"
                        )
                      }
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => desktopInputRef.current?.click()}
                      disabled={uploadingDesktop}
                      className="flex h-9 w-full items-center justify-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      {uploadingDesktop ? (
                        <SpinnerGapIcon size={13} className="animate-spin" />
                      ) : (
                        <UploadSimpleIcon size={13} />
                      )}
                      {editingDraft.desktopImage
                        ? "Replace image"
                        : "Upload image (WebP)"}
                    </button>
                  </div>

                  {editingDraft.type === "full-banner" && (
                    <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-secondary)]">
                          Mobile image (optional)
                        </span>
                        {editingDraft.mobileImage && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingDraft({
                                ...editingDraft,
                                mobileImage: "",
                              })
                            }
                            className="text-[11px] text-[#e5484d] hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        ref={mobileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          void handleUploadImage(
                            e.target.files?.[0],
                            "mobileImage"
                          )
                        }
                        className="sr-only"
                      />
                      <button
                        type="button"
                        onClick={() => mobileInputRef.current?.click()}
                        disabled={uploadingMobile}
                        className="flex h-9 w-full items-center justify-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        {uploadingMobile ? (
                          <SpinnerGapIcon size={13} className="animate-spin" />
                        ) : (
                          <UploadSimpleIcon size={13} />
                        )}
                        {editingDraft.mobileImage
                          ? "Replace mobile image"
                          : "Upload mobile image"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Image positioning + Icon + Slot / Order */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {editingDraft.type !== "simple" && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Image position
                    </label>
                    <select
                      value={editingDraft.imagePosition || "center"}
                      onChange={(e) =>
                        setEditingDraft({
                          ...editingDraft,
                          imagePosition: e.target
                            .value as PromotionImagePosition,
                        })
                      }
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {POSITION_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Icon
                  </label>
                  <select
                    value={editingDraft.icon || "none"}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        icon: e.target.value as PromotionIcon,
                      })
                    }
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {ICON_OPTIONS.map((i) => (
                      <option key={i.value} value={i.value}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    {editingDraft.type === "half-banner"
                      ? "Display slot"
                      : "Display order"}
                  </label>
                  {editingDraft.type === "half-banner" ? (
                    <select
                      value={editingDraft.displayOrder === 2 ? 2 : 1}
                      onChange={(e) =>
                        setEditingDraft({
                          ...editingDraft,
                          displayOrder: Number(e.target.value),
                        })
                      }
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      <option value={1}>Slot 1 (Left)</option>
                      <option value={2}>Slot 2 (Right)</option>
                    </select>
                  ) : (
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={editingDraft.displayOrder}
                      onChange={(e) =>
                        setEditingDraft({
                          ...editingDraft,
                          displayOrder: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  )}
                </div>
              </div>

              {/* CTA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    CTA button text (optional)
                  </label>
                  <input
                    type="text"
                    value={editingDraft.ctaLabel || ""}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        ctaLabel: e.target.value,
                      })
                    }
                    placeholder="Browse products"
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    CTA destination URL
                  </label>
                  <input
                    type="text"
                    value={editingDraft.ctaUrl || ""}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        ctaUrl: e.target.value,
                      })
                    }
                    placeholder="#products or https://..."
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Schedule */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Start date (optional · NPT)
                  </label>
                  <input
                    type="datetime-local"
                    value={editingDraft.startDate || ""}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        startDate: e.target.value,
                      })
                    }
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[var(--text-secondary)]">
                    End date (optional · NPT)
                  </label>
                  <input
                    type="datetime-local"
                    value={editingDraft.endDate || ""}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        endDate: e.target.value,
                      })
                    }
                    className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Editor actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => void handleSaveEditor("publish")}
                  className="inline-flex h-10 items-center justify-center theme-control bg-[var(--accent)] px-4 text-xs font-medium text-white hover:opacity-90"
                >
                  Publish promotion
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveEditor("draft")}
                  className="inline-flex h-10 items-center justify-center theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  Save as draft
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingDraft(null);
                    setIsCreatingNew(false);
                  }}
                  className="inline-flex h-10 items-center justify-center theme-control px-3 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
              </div>
            </div>

            {/* Right: Live Preview */}
            <div className="xl:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Live preview
                </span>
                {editingDraft.type === "full-banner" && (
                  <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setPreviewViewport("desktop")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                        previewViewport === "desktop"
                          ? "bg-[var(--bg-raised)] text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      <DesktopIcon size={13} />
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport("mobile")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                        previewViewport === "mobile"
                          ? "bg-[var(--bg-raised)] text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      <DeviceMobileIcon size={13} />
                      Mobile
                    </button>
                  </div>
                )}
              </div>

              <div className="theme-inner border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] p-4">
                {editingDraft.type === "full-banner" && (
                  <div
                    className={
                      previewViewport === "mobile" ? "mx-auto max-w-sm" : ""
                    }
                  >
                    <FullWidthPromoBanner
                      promo={editingDraft}
                      previewViewport={previewViewport}
                      compact={previewViewport === "mobile"}
                    />
                  </div>
                )}
                {editingDraft.type === "half-banner" && (
                  <div className="max-w-lg">
                    <HalfWidthPromoBanner promo={editingDraft} />
                  </div>
                )}
                {editingDraft.type === "simple" && (
                  <SimplePromotionsStrip items={[editingDraft]} />
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Toolbar & Promotions List */
        <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: "All types" },
                  { id: "full-banner", label: "Full-width" },
                  { id: "half-banner", label: "Half-width" },
                  { id: "simple", label: "Simple" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTypeFilter(t.id)}
                  className={`h-8 theme-control border px-3 text-xs font-medium transition-colors ${
                    typeFilter === t.id
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
              {statusFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  className="h-8 theme-control border border-[var(--border-strong)] px-2.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Clear status ({statusFilter}) ×
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => startCreate("full-banner")}
              className="inline-flex h-9 items-center gap-1.5 theme-control bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:opacity-90"
            >
              <PlusIcon size={14} weight="bold" />
              New promotion
            </button>
          </div>

          {filteredPromotions.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <MegaphoneIcon
                size={24}
                className="mx-auto text-[var(--text-muted)]"
              />
              <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                No promotions yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Create a full-width banner, half-width banner, or compact simple
                promotion. Empty slots stay hidden on the homepage.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startCreate("full-banner")}
                  className="h-9 theme-control bg-[var(--accent)] px-3.5 text-xs font-medium text-white"
                >
                  + Full-width banner
                </button>
                <button
                  type="button"
                  onClick={() => startCreate("half-banner")}
                  className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  + Half-width banner
                </button>
                <button
                  type="button"
                  onClick={() => startCreate("simple")}
                  className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  + Simple promotion
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {filteredPromotions.map((promo) => {
                const eff = getPromotionEffectiveStatus(promo, nowMs);
                const isLiveOrScheduled =
                  eff === "active" || eff === "scheduled";

                return (
                  <div
                    key={promo.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[var(--bg-raised)]/40"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {promo.type !== "simple" && promo.desktopImage ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={resolveCmsMediaUrl(promo.desktopImage)}
                          alt={promo.title}
                          className="h-12 w-20 shrink-0 rounded-md object-cover border border-[var(--border-hairline)] bg-[var(--bg-deep)]"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--accent-ink)]">
                          <PromoIconGlyph
                            icon={
                              promo.icon && promo.icon !== "none"
                                ? promo.icon
                                : "megaphone"
                            }
                            size={18}
                          />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {promo.title}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase ${STATUS_BADGE_STYLES[eff]}`}
                          >
                            {eff}
                          </span>
                          <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                            {TYPE_LABELS[promo.type]}
                            {promo.type === "half-banner"
                              ? ` · Slot ${promo.displayOrder === 2 ? 2 : 1}`
                              : ` · #${promo.displayOrder}`}
                          </span>
                        </div>
                        {promo.description && (
                          <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-1">
                            {promo.description}
                          </p>
                        )}
                        <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                          Schedule:{" "}
                          {promo.startDate || promo.endDate
                            ? `${formatScheduleLabel(
                                promo.startDate
                              )} → ${formatScheduleLabel(promo.endDate)}`
                            : "Always active when published"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(promo)}
                        className="inline-flex h-8 items-center gap-1 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        <PencilSimpleIcon size={13} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTogglePublish(promo)}
                        title={
                          isLiveOrScheduled
                            ? "Disable promotion"
                            : "Publish promotion"
                        }
                        className="inline-flex h-8 items-center gap-1 theme-control border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      >
                        {isLiveOrScheduled ? (
                          <>
                            <EyeSlashIcon size={13} />
                            Disable
                          </>
                        ) : (
                          <>
                            <EyeIcon size={13} />
                            Publish
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(promo)}
                        title="Duplicate as draft"
                        className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      >
                        <CopyIcon size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(promo)}
                        title="Delete promotion"
                        className="flex h-8 w-8 items-center justify-center theme-control border border-[#e5484d]/25 bg-[#e5484d]/10 text-[#e5484d] hover:bg-[#e5484d]/20"
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
