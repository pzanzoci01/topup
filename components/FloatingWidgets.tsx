"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  CopyIcon,
  PhoneIcon,
  ShieldCheckIcon,
  WhatsappLogoIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useStore } from "@/components/StoreProvider";

const IS_DEV = process.env.NODE_ENV === "development";

export function FloatingWidgets() {
  const { settings } = useStore();
  const [helpOpen, setHelpOpen] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const whatsappDigits = settings.whatsappNumber.replace(/[^\d]/g, "");
  const phoneHref = `tel:${settings.phoneNumber.replace(/[^\d+]/g, "")}`;

  const copyPhone = async () => {
    try {
      await navigator.clipboard.writeText(settings.phoneNumber);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      {IS_DEV && (
        <Link
          href="/ad-min/control"
          title="Dev shortcut to Admin Control (/ad-min/control)"
          className="fixed bottom-4 left-4 z-40 inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)]/95 px-3 text-xs font-medium text-[var(--text-secondary)] shadow-lg shadow-black/25 backdrop-blur-sm transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
        >
          <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
          <ShieldCheckIcon size={14} />
          <span className="font-mono text-[11px]">Dev</span>
        </Link>
      )}

      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
        {helpOpen && (
          <div className="w-72 theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-4 shadow-2xl shadow-black/35">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Need help
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {settings.supportHours}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help panel"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <XIcon size={15} />
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2.5">
                <a
                  href={phoneHref}
                  className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)] transition-colors"
                >
                  <PhoneIcon
                    size={16}
                    className="text-[var(--text-secondary)] shrink-0"
                  />
                  <span className="font-mono tabular-nums">
                    {settings.phoneNumber}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={copyPhone}
                  aria-label="Copy phone number"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                >
                  {copiedPhone ? (
                    <>
                      <CheckIcon size={12} className="text-[#4cc38a]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <CopyIcon size={12} />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                  `Hi ${settings.brandName}, I need help with a top-up order.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 theme-inner bg-[#4cc38a] px-3.5 py-2.5 text-xs font-medium text-[#07080d] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
              >
                <WhatsappLogoIcon size={16} weight="fill" />
                Contact on WhatsApp
              </a>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setHelpOpen((v) => !v)}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 text-sm font-medium text-[var(--text-primary)] shadow-xl shadow-black/25 transition-colors duration-150 hover:border-[var(--accent)] hover:bg-[var(--bg-raised)] active:scale-[0.98]"
        >
          <PhoneIcon size={16} className="text-[var(--accent-ink)]" />
          <span>Need help</span>
        </button>
      </div>
    </>
  );
}
