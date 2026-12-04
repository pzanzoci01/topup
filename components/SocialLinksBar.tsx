"use client";

import {
  ChatCircleIcon,
  DiscordLogoIcon,
  FacebookLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  TelegramLogoIcon,
  TiktokLogoIcon,
  TwitchLogoIcon,
  WhatsappLogoIcon,
  XLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import type { SocialLinkItem, SocialPlatform, StoreSettings } from "@/lib/types";

export interface PlatformMeta {
  platform: SocialPlatform;
  defaultLabel: string;
  placeholder: string;
  icon: typeof FacebookLogoIcon;
  bubbleBg: string;
  pillTint: string;
}

export const SOCIAL_PLATFORM_META: Record<SocialPlatform, PlatformMeta> = {
  facebook: {
    platform: "facebook",
    defaultLabel: "Facebook",
    placeholder: "https://facebook.com/yourpage",
    icon: FacebookLogoIcon,
    bubbleBg: "bg-[#1877F2] text-white border-[#1877F2]/40",
    pillTint: "text-[#1877F2]",
  },
  instagram: {
    platform: "instagram",
    defaultLabel: "Instagram",
    placeholder: "https://instagram.com/yourhandle",
    icon: InstagramLogoIcon,
    bubbleBg:
      "bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white border-[#dd2a7b]/40",
    pillTint: "text-[#e1306c]",
  },
  tiktok: {
    platform: "tiktok",
    defaultLabel: "TikTok",
    placeholder: "https://tiktok.com/@yourhandle",
    icon: TiktokLogoIcon,
    bubbleBg: "bg-[#fe2c55] text-white border-[#25f4ee]/40",
    pillTint: "text-[#fe2c55]",
  },
  youtube: {
    platform: "youtube",
    defaultLabel: "YouTube",
    placeholder: "https://youtube.com/@yourchannel",
    icon: YoutubeLogoIcon,
    bubbleBg: "bg-[#FF0000] text-white border-[#FF0000]/40",
    pillTint: "text-[#FF0000]",
  },
  telegram: {
    platform: "telegram",
    defaultLabel: "Telegram",
    placeholder: "@kmtopup or https://t.me/kmtopup",
    icon: TelegramLogoIcon,
    bubbleBg: "bg-[#229ED9] text-white border-[#229ED9]/40",
    pillTint: "text-[#229ED9]",
  },
  whatsapp: {
    platform: "whatsapp",
    defaultLabel: "WhatsApp",
    placeholder: "+977 98... or https://wa.me/977...",
    icon: WhatsappLogoIcon,
    bubbleBg: "bg-[#25D366] text-[#051a0d] border-[#25D366]/40",
    pillTint: "text-[#25D366]",
  },
  discord: {
    platform: "discord",
    defaultLabel: "Discord",
    placeholder: "https://discord.gg/yourserver",
    icon: DiscordLogoIcon,
    bubbleBg: "bg-[#5865F2] text-white border-[#5865F2]/40",
    pillTint: "text-[#5865F2]",
  },
  twitter: {
    platform: "twitter",
    defaultLabel: "X / Twitter",
    placeholder: "https://x.com/yourhandle",
    icon: XLogoIcon,
    bubbleBg: "bg-[#0f172a] text-white border-white/25",
    pillTint: "text-[var(--text-primary)]",
  },
  viber: {
    platform: "viber",
    defaultLabel: "Viber",
    placeholder: "https://invite.viber.com/... or phone number",
    icon: ChatCircleIcon,
    bubbleBg: "bg-[#7360F2] text-white border-[#7360F2]/40",
    pillTint: "text-[#7360F2]",
  },
  twitch: {
    platform: "twitch",
    defaultLabel: "Twitch",
    placeholder: "https://twitch.tv/yourchannel",
    icon: TwitchLogoIcon,
    bubbleBg: "bg-[#9146FF] text-white border-[#9146FF]/40",
    pillTint: "text-[#9146FF]",
  },
  website: {
    platform: "website",
    defaultLabel: "Website",
    placeholder: "https://example.com",
    icon: GlobeIcon,
    bubbleBg: "bg-[#f59e0b] text-[#090d1a] border-[#f59e0b]/40",
    pillTint: "text-[#f59e0b]",
  },
};

export const SOCIAL_PLATFORMS_LIST: SocialPlatform[] = [
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "telegram",
  "whatsapp",
  "discord",
  "twitter",
  "viber",
  "twitch",
  "website",
];

export function normalizeTelegramHref(handle?: string): string {
  const trimmed = (handle || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://t.me/${trimmed.replace(/^@/, "")}`;
}

export function normalizeSocialHref(
  platform: SocialPlatform,
  raw?: string
): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (platform === "telegram") {
    return `https://t.me/${trimmed.replace(/^@/, "")}`;
  }
  if (platform === "whatsapp") {
    const digits = trimmed.replace(/[^\d]/g, "");
    return digits.length >= 7 ? `https://wa.me/${digits}` : `https://${trimmed}`;
  }
  if (platform === "viber") {
    const digits = trimmed.replace(/[^\d]/g, "");
    return digits.length >= 7 && !trimmed.includes(".")
      ? `viber://chat?number=%2B${digits}`
      : `https://${trimmed}`;
  }
  return `https://${trimmed}`;
}

/**
 * Returns the editable list of social links.
 * Uses `settings.socialLinks` when defined; otherwise seeds cleanly from legacy URL fields.
 */
export function getEditableSocialLinks(
  settings: Pick<
    StoreSettings,
    | "socialLinks"
    | "facebookUrl"
    | "instagramUrl"
    | "tiktokUrl"
    | "youtubeUrl"
    | "telegramHandle"
  >
): SocialLinkItem[] {
  if (Array.isArray(settings.socialLinks)) {
    return settings.socialLinks;
  }
  const seeded: SocialLinkItem[] = [];
  if (settings.facebookUrl?.trim()) {
    seeded.push({
      id: "social-facebook",
      platform: "facebook",
      label: "Facebook",
      url: settings.facebookUrl.trim(),
    });
  }
  if (settings.instagramUrl?.trim()) {
    seeded.push({
      id: "social-instagram",
      platform: "instagram",
      label: "Instagram",
      url: settings.instagramUrl.trim(),
    });
  }
  if (settings.tiktokUrl?.trim()) {
    seeded.push({
      id: "social-tiktok",
      platform: "tiktok",
      label: "TikTok",
      url: settings.tiktokUrl.trim(),
    });
  }
  if (settings.youtubeUrl?.trim()) {
    seeded.push({
      id: "social-youtube",
      platform: "youtube",
      label: "YouTube",
      url: settings.youtubeUrl.trim(),
    });
  }
  if (settings.telegramHandle?.trim()) {
    seeded.push({
      id: "social-telegram",
      platform: "telegram",
      label: "Telegram",
      url: settings.telegramHandle.trim(),
    });
  }
  return seeded;
}

export interface ActiveSocialLink {
  key: string;
  platform: SocialPlatform;
  label: string;
  href: string;
  meta: PlatformMeta;
}

export function getActiveSocialLinks(
  settings: Pick<
    StoreSettings,
    | "socialLinks"
    | "facebookUrl"
    | "instagramUrl"
    | "tiktokUrl"
    | "youtubeUrl"
    | "telegramHandle"
  >,
  includeTelegram = true
): ActiveSocialLink[] {
  const rawList = getEditableSocialLinks(settings);
  const result: ActiveSocialLink[] = [];
  for (const item of rawList) {
    if (!includeTelegram && item.platform === "telegram") continue;
    const meta =
      SOCIAL_PLATFORM_META[item.platform] || SOCIAL_PLATFORM_META.website;
    const href = normalizeSocialHref(item.platform, item.url);
    if (!href) continue;
    result.push({
      key: item.id,
      platform: item.platform,
      label: item.label?.trim() || meta.defaultLabel,
      href,
      meta,
    });
  }
  return result;
}

export function SocialLinksBar({
  settings,
  includeTelegram = true,
  compact = false,
  colorful = true,
}: {
  settings: StoreSettings;
  includeTelegram?: boolean;
  compact?: boolean;
  colorful?: boolean;
}) {
  const links = getActiveSocialLinks(settings, includeTelegram);
  if (links.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {links.map((item) => {
        const Icon = item.meta.icon;
        if (compact) {
          return (
            <a
              key={item.key}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Follow on ${item.label}`}
              title={item.label}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border shadow-sm transition-transform duration-150 hover:scale-105 active:scale-95 ${
                colorful
                  ? item.meta.bubbleBg
                  : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon size={17} weight="fill" />
            </a>
          );
        }

        return (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Follow on ${item.label}`}
            title={item.label}
            className="inline-flex h-9 items-center gap-2 theme-control border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded ${item.meta.bubbleBg}`}
            >
              <Icon size={13} weight="fill" />
            </span>
            <span>{item.label}</span>
          </a>
        );
      })}
    </div>
  );
}
