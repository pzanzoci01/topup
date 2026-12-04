"use client";

import {
  ChatCircleIcon,
  DiscordLogoIcon,
  FacebookLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  LinkedinLogoIcon,
  MessengerLogoIcon,
  PinterestLogoIcon,
  RedditLogoIcon,
  SnapchatLogoIcon,
  TelegramLogoIcon,
  ThreadsLogoIcon,
  TwitchLogoIcon,
  WhatsappLogoIcon,
  XLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import type { SocialLinkItem, SocialPlatform, StoreSettings } from "@/lib/types";

/**
 * Multi-color official-style TikTok icon (signature cyan + pink + white musical note).
 */
export function TikTokBrandSvg({ size = 17 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16.6 5.82A4.278 4.278 0 0 1 15.54 3h-2.98v11.98a2.58 2.58 0 0 1-2.58 2.5c-1.42 0-2.58-1.16-2.58-2.58 0-1.42 1.16-2.58 2.58-2.58.27 0 .53.04.78.12V9.4a5.62 5.62 0 0 0-.78-.05A5.57 5.57 0 0 0 4.4 14.9a5.57 5.57 0 0 0 5.58 5.58 5.58 5.58 0 0 0 5.58-5.58V8.83a7.22 7.22 0 0 0 4.24 1.37V7.22a4.3 4.3 0 0 1-3.2-1.4Z"
        fill="#25F4EE"
        transform="translate(-0.7,-0.7)"
      />
      <path
        d="M16.6 5.82A4.278 4.278 0 0 1 15.54 3h-2.98v11.98a2.58 2.58 0 0 1-2.58 2.5c-1.42 0-2.58-1.16-2.58-2.58 0-1.42 1.16-2.58 2.58-2.58.27 0 .53.04.78.12V9.4a5.62 5.62 0 0 0-.78-.05A5.57 5.57 0 0 0 4.4 14.9a5.57 5.57 0 0 0 5.58 5.58 5.58 5.58 0 0 0 5.58-5.58V8.83a7.22 7.22 0 0 0 4.24 1.37V7.22a4.3 4.3 0 0 1-3.2-1.4Z"
        fill="#FE2C55"
        transform="translate(0.7,0.7)"
      />
      <path
        d="M16.6 5.82A4.278 4.278 0 0 1 15.54 3h-2.98v11.98a2.58 2.58 0 0 1-2.58 2.5c-1.42 0-2.58-1.16-2.58-2.58 0-1.42 1.16-2.58 2.58-2.58.27 0 .53.04.78.12V9.4a5.62 5.62 0 0 0-.78-.05A5.57 5.57 0 0 0 4.4 14.9a5.57 5.57 0 0 0 5.58 5.58 5.58 5.58 0 0 0 5.58-5.58V8.83a7.22 7.22 0 0 0 4.24 1.37V7.22a4.3 4.3 0 0 1-3.2-1.4Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export interface PlatformMeta {
  platform: SocialPlatform;
  defaultLabel: string;
  placeholder: string;
  icon: typeof FacebookLogoIcon | null;
  bubbleBg: string;
}

export const SOCIAL_PLATFORM_META: Record<SocialPlatform, PlatformMeta> = {
  tiktok: {
    platform: "tiktok",
    defaultLabel: "TikTok",
    placeholder: "https://tiktok.com/@yourhandle",
    icon: null, // uses multi-color TikTokBrandSvg
    bubbleBg: "bg-[#09090b] text-white border-[#25F4EE]/50",
  },
  facebook: {
    platform: "facebook",
    defaultLabel: "Facebook",
    placeholder: "https://facebook.com/yourpage",
    icon: FacebookLogoIcon,
    bubbleBg: "bg-[#1877F2] text-white border-[#1877F2]/40",
  },
  instagram: {
    platform: "instagram",
    defaultLabel: "Instagram",
    placeholder: "https://instagram.com/yourhandle",
    icon: InstagramLogoIcon,
    bubbleBg:
      "bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white border-[#dd2a7b]/40",
  },
  youtube: {
    platform: "youtube",
    defaultLabel: "YouTube",
    placeholder: "https://youtube.com/@yourchannel",
    icon: YoutubeLogoIcon,
    bubbleBg: "bg-[#FF0000] text-white border-[#FF0000]/40",
  },
  telegram: {
    platform: "telegram",
    defaultLabel: "Telegram",
    placeholder: "@kmtopup or https://t.me/kmtopup",
    icon: TelegramLogoIcon,
    bubbleBg: "bg-[#229ED9] text-white border-[#229ED9]/40",
  },
  whatsapp: {
    platform: "whatsapp",
    defaultLabel: "WhatsApp",
    placeholder: "+977 98... or https://wa.me/977...",
    icon: WhatsappLogoIcon,
    bubbleBg: "bg-[#25D366] text-[#051a0d] border-[#25D366]/40",
  },
  messenger: {
    platform: "messenger",
    defaultLabel: "Messenger",
    placeholder: "https://m.me/yourpage",
    icon: MessengerLogoIcon,
    bubbleBg:
      "bg-gradient-to-tr from-[#00B2FF] to-[#006AFF] text-white border-[#0084FF]/40",
  },
  viber: {
    platform: "viber",
    defaultLabel: "Viber",
    placeholder: "https://invite.viber.com/... or phone number",
    icon: ChatCircleIcon,
    bubbleBg: "bg-[#7360F2] text-white border-[#7360F2]/40",
  },
  discord: {
    platform: "discord",
    defaultLabel: "Discord",
    placeholder: "https://discord.gg/yourserver",
    icon: DiscordLogoIcon,
    bubbleBg: "bg-[#5865F2] text-white border-[#5865F2]/40",
  },
  twitter: {
    platform: "twitter",
    defaultLabel: "X / Twitter",
    placeholder: "https://x.com/yourhandle",
    icon: XLogoIcon,
    bubbleBg: "bg-[#0f172a] text-white border-white/25",
  },
  snapchat: {
    platform: "snapchat",
    defaultLabel: "Snapchat",
    placeholder: "https://snapchat.com/add/yourhandle",
    icon: SnapchatLogoIcon,
    bubbleBg: "bg-[#FFFC00] text-[#09090b] border-[#eab308]/50",
  },
  threads: {
    platform: "threads",
    defaultLabel: "Threads",
    placeholder: "https://threads.net/@yourhandle",
    icon: ThreadsLogoIcon,
    bubbleBg: "bg-[#111827] text-white border-white/25",
  },
  reddit: {
    platform: "reddit",
    defaultLabel: "Reddit",
    placeholder: "https://reddit.com/r/yourcommunity",
    icon: RedditLogoIcon,
    bubbleBg: "bg-[#FF4500] text-white border-[#FF4500]/40",
  },
  linkedin: {
    platform: "linkedin",
    defaultLabel: "LinkedIn",
    placeholder: "https://linkedin.com/company/yourpage",
    icon: LinkedinLogoIcon,
    bubbleBg: "bg-[#0A66C2] text-white border-[#0A66C2]/40",
  },
  twitch: {
    platform: "twitch",
    defaultLabel: "Twitch",
    placeholder: "https://twitch.tv/yourchannel",
    icon: TwitchLogoIcon,
    bubbleBg: "bg-[#9146FF] text-white border-[#9146FF]/40",
  },
  pinterest: {
    platform: "pinterest",
    defaultLabel: "Pinterest",
    placeholder: "https://pinterest.com/yourhandle",
    icon: PinterestLogoIcon,
    bubbleBg: "bg-[#E60023] text-white border-[#E60023]/40",
  },
  website: {
    platform: "website",
    defaultLabel: "Website / Custom",
    placeholder: "https://example.com",
    icon: GlobeIcon,
    bubbleBg: "bg-[#f59e0b] text-[#090d1a] border-[#f59e0b]/40",
  },
};

export const SOCIAL_PLATFORMS_LIST: SocialPlatform[] = [
  "tiktok",
  "facebook",
  "instagram",
  "youtube",
  "telegram",
  "whatsapp",
  "messenger",
  "viber",
  "discord",
  "twitter",
  "snapchat",
  "threads",
  "reddit",
  "linkedin",
  "twitch",
  "pinterest",
  "website",
];

export function SocialPlatformGlyph({
  platform,
  iconUrl,
  size = 17,
}: {
  platform: SocialPlatform;
  iconUrl?: string;
  size?: number;
}) {
  if (iconUrl?.trim()) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={resolveCmsMediaUrl(iconUrl)}
        alt=""
        className="h-full w-full object-cover rounded-[inherit]"
      />
    );
  }
  if (platform === "tiktok") {
    return <TikTokBrandSvg size={size} />;
  }
  const meta = SOCIAL_PLATFORM_META[platform] || SOCIAL_PLATFORM_META.website;
  const Icon = meta.icon || GlobeIcon;
  return <Icon size={size} weight="fill" />;
}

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
  if (settings.tiktokUrl?.trim()) {
    seeded.push({
      id: "social-tiktok",
      platform: "tiktok",
      label: "TikTok",
      url: settings.tiktokUrl.trim(),
    });
  }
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
  iconUrl?: string;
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
      iconUrl: item.iconUrl,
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
        const hasCustomIcon = Boolean(item.iconUrl?.trim());
        if (compact) {
          return (
            <a
              key={item.key}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Follow on ${item.label}`}
              title={item.label}
              className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border shadow-sm transition-transform duration-150 hover:scale-105 active:scale-95 ${
                hasCustomIcon
                  ? "border-[var(--border-strong)] bg-[var(--bg-deep)]"
                  : colorful
                    ? item.meta.bubbleBg
                    : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              }`}
            >
              <SocialPlatformGlyph
                platform={item.platform}
                iconUrl={item.iconUrl}
                size={18}
              />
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
              className={`flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded ${
                hasCustomIcon
                  ? "bg-[var(--bg-deep)]"
                  : item.meta.bubbleBg
              }`}
            >
              <SocialPlatformGlyph
                platform={item.platform}
                iconUrl={item.iconUrl}
                size={13}
              />
            </span>
            <span>{item.label}</span>
          </a>
        );
      })}
    </div>
  );
}
