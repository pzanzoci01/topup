"use client";

import {
  FacebookLogoIcon,
  InstagramLogoIcon,
  TelegramLogoIcon,
  TiktokLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import type { StoreSettings } from "@/lib/types";

function normalizeExternalHref(raw?: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function normalizeTelegramHref(handle?: string): string {
  const trimmed = (handle || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://t.me/${trimmed.replace(/^@/, "")}`;
}

export interface ActiveSocialLink {
  key: string;
  label: string;
  href: string;
  icon: typeof FacebookLogoIcon;
}

export function getActiveSocialLinks(
  settings: Pick<
    StoreSettings,
    "facebookUrl" | "instagramUrl" | "tiktokUrl" | "youtubeUrl" | "telegramHandle"
  >,
  includeTelegram = true
): ActiveSocialLink[] {
  const list: ActiveSocialLink[] = [];
  const fb = normalizeExternalHref(settings.facebookUrl);
  if (fb) list.push({ key: "facebook", label: "Facebook", href: fb, icon: FacebookLogoIcon });

  const ig = normalizeExternalHref(settings.instagramUrl);
  if (ig) list.push({ key: "instagram", label: "Instagram", href: ig, icon: InstagramLogoIcon });

  const tt = normalizeExternalHref(settings.tiktokUrl);
  if (tt) list.push({ key: "tiktok", label: "TikTok", href: tt, icon: TiktokLogoIcon });

  const yt = normalizeExternalHref(settings.youtubeUrl);
  if (yt) list.push({ key: "youtube", label: "YouTube", href: yt, icon: YoutubeLogoIcon });

  if (includeTelegram) {
    const tg = normalizeTelegramHref(settings.telegramHandle);
    if (tg) list.push({ key: "telegram", label: "Telegram", href: tg, icon: TelegramLogoIcon });
  }

  return list;
}

export function SocialLinksBar({
  settings,
  includeTelegram = true,
  compact = false,
}: {
  settings: StoreSettings;
  includeTelegram?: boolean;
  compact?: boolean;
}) {
  const links = getActiveSocialLinks(settings, includeTelegram);
  if (links.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {links.map((item) => {
        const Icon = item.icon;
        return (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Follow on ${item.label}`}
            title={item.label}
            className={
              compact
                ? "flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                : "inline-flex h-9 items-center gap-1.5 theme-control border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            }
          >
            <Icon size={16} />
            {!compact && <span>{item.label}</span>}
          </a>
        );
      })}
    </div>
  );
}
