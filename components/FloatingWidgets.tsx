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
      {/* Development-only small floating Admin blob on bottom-left */}
      {IS_DEV && (
        <Link
          href="/ad-min/control"
          title="Dev shortcut to Admin Control (/ad-min/control)"
          className="fixed bottom-4 left-4 z-40 inline-flex h-9 items-center gap-2 rounded-full border border-[rgba(238,240,245,0.14)] bg-[#11141c]/95 px-3 text-xs font-medium text-[#a3a9b8] shadow-lg shadow-black/40 backdrop-blur-sm transition-colors duration-150 hover:border-[#2563eb] hover:text-[#eef0f5]"
        >
          <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
          <ShieldCheckIcon size={14} />
          <span className="font-mono text-[11px]">Dev</span>
        </Link>
      )}

      {/* Bottom-right Phone + Need Help + WhatsApp Widget */}
      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
        {helpOpen && (
          <div className="w-72 rounded-2xl border border-[rgba(238,240,245,0.12)] bg-[#11141c] p-4 shadow-2xl shadow-black/60">
            <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] pb-3">
              <div>
                <p className="text-sm font-medium text-[#eef0f5]">Need help</p>
                <p className="text-xs text-[#7a8296]">{settings.supportHours}</p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help panel"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#7a8296] transition-colors hover:bg-[#1a1e28] hover:text-[#eef0f5]"
              >
                <XIcon size={15} />
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {/* Simple Phone Number */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#1a1e28] px-3 py-2.5">
                <a
                  href={phoneHref}
                  className="flex items-center gap-2 text-xs font-medium text-[#eef0f5] hover:text-[#60a5fa] transition-colors"
                >
                  <PhoneIcon size={16} className="text-[#a3a9b8] shrink-0" />
                  <span className="font-mono tabular-nums">
                    {settings.phoneNumber}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={copyPhone}
                  aria-label="Copy phone number"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[#a3a9b8] transition-colors hover:bg-[#11141c] hover:text-[#eef0f5]"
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

              {/* Direct WhatsApp Button */}
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                  "Hi KM TopUp Nepal, I need help with a Free Fire diamond top-up."
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#4cc38a] px-3.5 py-2.5 text-xs font-medium text-[#07080d] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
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
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[rgba(238,240,245,0.14)] bg-[#11141c] px-4 text-sm font-medium text-[#eef0f5] shadow-xl shadow-black/50 transition-colors duration-150 hover:border-[#2563eb] hover:bg-[#1a1e28] active:scale-[0.98]"
        >
          <PhoneIcon size={16} className="text-[#60a5fa]" />
          <span>Need help</span>
        </button>
      </div>
    </>
  );
}
