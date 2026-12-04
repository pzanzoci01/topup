"use client";

import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import {
  getEditableSocialLinks,
  SOCIAL_PLATFORM_META,
  SOCIAL_PLATFORMS_LIST,
} from "@/components/SocialLinksBar";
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
  const [newPlatform, setNewPlatform] = useState<SocialPlatform>("instagram");
  const [newLabel, setNewLabel] = useState("");
  const [newUrl, setNewUrl] = useState("");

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

  const handleAdd = () => {
    const trimmedUrl = newUrl.trim();
    if (!trimmedUrl) return;
    const meta = SOCIAL_PLATFORM_META[newPlatform];
    const created: SocialLinkItem = {
      id: createSocialLinkId(),
      platform: newPlatform,
      label: newLabel.trim() || meta.defaultLabel,
      url: trimmedUrl,
    };
    applyLinks([...links, created]);
    setNewLabel("");
    setNewUrl("");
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
          Add, edit, reorder, or remove links shown as colorful icons in the
          Contact Us bubble and Follow Us sections. Click Save to publish.
        </p>
      </div>

      {/* Add New Social Link Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
        <select
          aria-label="Social media platform"
          value={newPlatform}
          onChange={(e) => setNewPlatform(e.target.value as SocialPlatform)}
          className="sm:col-span-3 h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          {SOCIAL_PLATFORMS_LIST.map((plat) => (
            <option key={plat} value={plat}>
              {SOCIAL_PLATFORM_META[plat].defaultLabel}
            </option>
          ))}
        </select>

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

      {/* Existing Links List */}
      {links.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--border-hairline)] px-4 py-4 text-center text-xs text-[var(--text-muted)]">
          No social links added yet. Add Facebook, Instagram, TikTok, Discord,
          Telegram, YouTube, Viber, or any custom link above.
        </p>
      ) : (
        <div className="space-y-2">
          {links.map((item, idx) => {
            const meta =
              SOCIAL_PLATFORM_META[item.platform] ||
              SOCIAL_PLATFORM_META.website;
            const Icon = meta.icon;
            return (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center gap-2 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5"
              >
                <div className="flex items-center gap-2 sm:w-44 shrink-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.bubbleBg}`}
                  >
                    <Icon size={15} weight="fill" />
                  </span>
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
        </div>
      )}
    </div>
  );
}
