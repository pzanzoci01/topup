"use client";

import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  TrashIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  getEditableSocialLinks,
  SOCIAL_PLATFORM_META,
  SOCIAL_PLATFORMS_LIST,
  SocialLinksBar,
  SocialPlatformGlyph,
} from "@/components/SocialLinksBar";
import { convertImageToWebP } from "@/lib/githubCms";
import type { SocialLinkItem, SocialPlatform, StoreSettings } from "@/lib/types";

interface AdminSocialLinksManagerProps {
  settings: StoreSettings;
  onChange: (nextSettings: StoreSettings) => void;
}

function createSocialLinkId(): string {
  return `social-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

export function AdminSocialLinksManager({
  settings,
  onChange,
}: AdminSocialLinksManagerProps) {
  const links = getEditableSocialLinks(settings);
  const [newPlatform, setNewPlatform] = useState<SocialPlatform>("tiktok");
  const [newLabel, setNewLabel] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newIconUrl, setNewIconUrl] = useState("");

  const applyLinks = (nextLinks: SocialLinkItem[]) => {
    const firstFb = nextLinks.find((l) => l.platform === "facebook")?.url || "";
    const firstIg = nextLinks.find((l) => l.platform === "instagram")?.url || "";
    const firstTt = nextLinks.find((l) => l.platform === "tiktok")?.url || "";
    const firstYt = nextLinks.find((l) => l.platform === "youtube")?.url || "";
    const firstTg = nextLinks.find((l) => l.platform === "telegram")?.url || "";

    onChange({
      ...settings,
      socialLinks: nextLinks,
      facebookUrl: firstFb,
      instagramUrl: firstIg,
      tiktokUrl: firstTt,
      youtubeUrl: firstYt,
      telegramHandle: firstTg,
    });
  };

  const handleUploadNewIcon = async (file: File | undefined) => {
    if (!file) return;
    try {
      const webp = await convertImageToWebP(file, 128, 0.92);
      setNewIconUrl(webp.dataUrl);
    } catch {
      // ignore invalid images
    }
  };

  const handleUploadExistingIcon = async (
    id: string,
    file: File | undefined
  ) => {
    if (!file) return;
    try {
      const webp = await convertImageToWebP(file, 128, 0.92);
      handleUpdate(id, { iconUrl: webp.dataUrl });
    } catch {
      // ignore invalid images
    }
  };

  const handleAdd = () => {
    const trimmedUrl = newUrl.trim();
    if (!trimmedUrl) return;
    const meta = SOCIAL_PLATFORM_META[newPlatform];
    const created: SocialLinkItem = {
      id: createSocialLinkId(),
      platform: newPlatform,
      label: newLabel.trim() || meta.defaultLabel,
      url: trimmedUrl,
      ...(newIconUrl ? { iconUrl: newIconUrl } : {}),
    };
    applyLinks([...links, created]);
    setNewLabel("");
    setNewUrl("");
    setNewIconUrl("");
  };

  const handleUpdate = (id: string, patch: Partial<SocialLinkItem>) => {
    applyLinks(
      links.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRemove = (id: string) => {
    applyLinks(links.filter((item) => item.id !== id));
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= links.length) return;
    const next = [...links];
    [next[index], next[target]] = [next[target], next[index]];
    applyLinks(next);
  };

  const activeMeta = SOCIAL_PLATFORM_META[newPlatform];

  return (
    <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
      <div>
        <h3 className="text-sm font-medium text-[var(--text-primary)]">
          Social media &amp; Contact bubble links
        </h3>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
          Choose from 17+ built-in colorful icons (including TikTok, Facebook,
          Instagram, YouTube, Telegram, WhatsApp, Messenger, Viber, Discord, X,
          Snapchat, Threads) or click any icon to upload your own custom icon
          for future platforms. Click Save to publish.
        </p>
      </div>

      {/* Add New Social Link Row */}
      <div className="space-y-2.5 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <div className="sm:col-span-3 flex items-center gap-2">
            <label
              title="Click to upload a custom icon image (optional)"
              className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border transition-transform hover:scale-105 ${
                newIconUrl
                  ? "border-[var(--accent)] bg-[var(--bg-deep)]"
                  : activeMeta.bubbleBg
              }`}
            >
              <SocialPlatformGlyph
                platform={newPlatform}
                iconUrl={newIconUrl}
                size={18}
              />
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  void handleUploadNewIcon(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <select
              aria-label="Social media platform"
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value as SocialPlatform)}
              className="h-9 flex-1 min-w-0 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {SOCIAL_PLATFORMS_LIST.map((plat) => (
                <option key={plat} value={plat}>
                  {SOCIAL_PLATFORM_META[plat].defaultLabel}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder={`Label (${activeMeta.defaultLabel})`}
            className="sm:col-span-3 h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          <input
            type="text"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={activeMeta.placeholder}
            className="sm:col-span-4 h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          <button
            type="button"
            onClick={handleAdd}
            disabled={!newUrl.trim()}
            className="sm:col-span-2 inline-flex h-9 items-center justify-center gap-1 theme-control bg-[var(--accent)] px-3 text-xs font-semibold text-[#070a12] hover:opacity-90 disabled:opacity-45"
          >
            <PlusIcon size={13} weight="bold" />
            Add link
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <UploadSimpleIcon size={12} />
            Tip: Click the colored icon square to upload a custom icon image for
            any platform.
          </span>
          {newIconUrl && (
            <button
              type="button"
              onClick={() => setNewIconUrl("")}
              className="inline-flex items-center gap-1 text-[#e5484d] hover:underline"
            >
              <XIcon size={11} />
              Reset to built-in icon
            </button>
          )}
        </div>
      </div>

      {/* Existing Links List */}
      {links.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--border-hairline)] px-4 py-4 text-center text-xs text-[var(--text-muted)]">
          No social links added yet. Add TikTok, Facebook, Instagram, YouTube,
          Telegram, Discord, Viber, or any custom link above.
        </p>
      ) : (
        <div className="space-y-2">
          {links.map((item, idx) => {
            const meta =
              SOCIAL_PLATFORM_META[item.platform] ||
              SOCIAL_PLATFORM_META.website;
            const hasCustomIcon = Boolean(item.iconUrl?.trim());
            return (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center gap-2 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5"
              >
                <div className="flex items-center gap-2 sm:w-44 shrink-0">
                  <label
                    title={`Click to upload a custom icon for ${item.label}`}
                    className={`relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border transition-transform hover:scale-105 ${
                      hasCustomIcon
                        ? "border-[var(--accent)] bg-[var(--bg-deep)]"
                        : meta.bubbleBg
                    }`}
                  >
                    <SocialPlatformGlyph
                      platform={item.platform}
                      iconUrl={item.iconUrl}
                      size={16}
                    />
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        void handleUploadExistingIcon(
                          item.id,
                          e.target.files?.[0]
                        );
                        e.target.value = "";
                      }}
                    />
                  </label>

                  <select
                    aria-label="Platform"
                    value={item.platform}
                    onChange={(e) => {
                      const nextPlat = e.target.value as SocialPlatform;
                      const prevDefault = meta.defaultLabel;
                      const nextDefault =
                        SOCIAL_PLATFORM_META[nextPlat].defaultLabel;
                      handleUpdate(item.id, {
                        platform: nextPlat,
                        label:
                          !item.label || item.label === prevDefault
                            ? nextDefault
                            : item.label,
                      });
                    }}
                    className="h-8 flex-1 min-w-0 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {SOCIAL_PLATFORMS_LIST.map((plat) => (
                      <option key={plat} value={plat}>
                        {SOCIAL_PLATFORM_META[plat].defaultLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  aria-label="Display label"
                  value={item.label}
                  onChange={(e) =>
                    handleUpdate(item.id, { label: e.target.value })
                  }
                  placeholder={meta.defaultLabel}
                  className="h-8 sm:w-32 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />

                <input
                  type="text"
                  aria-label="Link URL or handle"
                  value={item.url}
                  onChange={(e) =>
                    handleUpdate(item.id, { url: e.target.value })
                  }
                  placeholder={meta.placeholder}
                  className="h-8 flex-1 min-w-0 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />

                <div className="flex items-center justify-end gap-1 shrink-0">
                  {hasCustomIcon && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdate(item.id, { iconUrl: undefined })
                      }
                      title="Reset to built-in icon"
                      aria-label={`Reset icon for ${item.label}`}
                      className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[#e5a93c]"
                    >
                      <XIcon size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label={`Move ${item.label} up`}
                    className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                  >
                    <ArrowUpIcon size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === links.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label={`Move ${item.label} down`}
                    className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                  >
                    <ArrowDownIcon size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    aria-label={`Remove ${item.label}`}
                    className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-muted)] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                  >
                    <TrashIcon size={13} />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Live Contact Bubble Icon Preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Contact bubble preview:
            </span>
            <SocialLinksBar settings={settings} compact colorful />
          </div>
        </div>
      )}
    </div>
  );
}
