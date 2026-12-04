"use client";

import { useEffect, useState } from "react";
import {
  CheckCircleIcon,
  DeviceMobileIcon,
  DownloadSimpleIcon,
  ExportIcon,
  PlusSquareIcon,
  XIcon,
} from "@phosphor-icons/react";
import { toast } from "@heroui/react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaInstallButtonProps {
  brandName?: string;
  variant?: "banner" | "compact";
  className?: string;
}

export function PwaInstallButton({
  brandName = "KM TopUp",
  variant = "banner",
  className = "",
}: PwaInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    const ua = window.navigator.userAgent || "";
    const iosDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (ua.includes("Mac") && "ontouchend" in document);

    queueMicrotask(() => {
      setIsInstalled(standalone);
      setIsIos(iosDevice);
    });

    // Register service worker safely for Android/Chrome PWA installability
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore registration errors on unsupported environments
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
      toast.success(`${brandName} App installed`, {
        description: "Open it anytime directly from your home screen.",
      });
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [brandName]);

  // Hide install button once opened as an installed standalone app
  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setDeferredPrompt(null);
        }
      } catch {
        setGuideOpen(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    // iOS Safari or browsers without native prompt -> show step-by-step home screen guide
    setGuideOpen(true);
  };

  return (
    <>
      {variant === "compact" ? (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={installing}
          className={`inline-flex h-8 items-center gap-1.5 theme-control border border-[var(--accent)]/45 bg-[var(--accent)]/12 px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent)]/20 active:scale-[0.98] ${className}`}
        >
          <DownloadSimpleIcon
            size={14}
            weight="bold"
            className="text-[var(--accent)] shrink-0"
          />
          <span className="truncate">Install App</span>
        </button>
      ) : (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 theme-card border border-[var(--accent)]/35 bg-[var(--bg-card)] px-4 py-3 ${className}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/12 text-[var(--accent)]">
              <DeviceMobileIcon size={20} weight="duotone" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                Install {brandName} App on your phone
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Add our app icon to your Android or iPhone home screen for
                one-tap top-ups.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleInstallClick()}
            disabled={installing}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 theme-control bg-[var(--accent)] px-4 text-xs font-semibold text-[#070a12] transition-opacity hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
          >
            <DownloadSimpleIcon size={15} weight="bold" />
            {installing ? "Opening..." : "Install KM TopUp App"}
          </button>
        </div>
      )}

      {/* iOS / Manual Add-to-Home-Screen Instructions Modal */}
      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent)]">
                  <DeviceMobileIcon size={20} weight="duotone" />
                </div>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="text-base font-semibold text-[var(--text-primary)]"
                  >
                    Install {brandName} App
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {isIos
                      ? "iPhone / iPad (Safari)"
                      : "Android (Chrome) & iPhone (Safari)"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install guide"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <XIcon size={15} />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-[var(--text-secondary)]">
              {isIos ? (
                <>
                  <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-[11px] font-bold text-[#070a12]">
                      1
                    </span>
                    <p className="leading-relaxed">
                      Open this site in{" "}
                      <strong className="text-[var(--text-primary)]">
                        Safari
                      </strong>{" "}
                      and tap the{" "}
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--text-primary)]">
                        <ExportIcon size={13} /> Share
                      </span>{" "}
                      button at the bottom of your screen.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-[11px] font-bold text-[#070a12]">
                      2
                    </span>
                    <p className="leading-relaxed">
                      Scroll down and tap{" "}
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--text-primary)]">
                        <PlusSquareIcon size={13} /> Add to Home Screen
                      </span>
                      .
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-[11px] font-bold text-[#070a12]">
                      3
                    </span>
                    <p className="leading-relaxed">
                      Tap{" "}
                      <strong className="text-[var(--text-primary)]">
                        Add
                      </strong>
                      . The{" "}
                      <strong className="text-[var(--text-primary)]">
                        {brandName}
                      </strong>{" "}
                      icon will appear on your iPhone home screen and open like
                      a standalone app.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 space-y-1.5">
                    <p className="font-semibold text-[var(--text-primary)]">
                      On Android (Chrome / Edge / Samsung Internet)
                    </p>
                    <p className="leading-relaxed">
                      Tap the browser menu (<strong className="text-[var(--text-primary)]">⋮</strong>) in the top-right corner and select{" "}
                      <strong className="text-[var(--text-primary)]">
                        Install app
                      </strong>{" "}
                      or{" "}
                      <strong className="text-[var(--text-primary)]">
                        Add to Home screen
                      </strong>
                      .
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 space-y-1.5">
                    <p className="font-semibold text-[var(--text-primary)]">
                      On iPhone / iPad (Safari)
                    </p>
                    <p className="leading-relaxed">
                      Tap the{" "}
                      <strong className="text-[var(--text-primary)]">
                        Share
                      </strong>{" "}
                      icon at the bottom of Safari, then tap{" "}
                      <strong className="text-[var(--text-primary)]">
                        Add to Home Screen
                      </strong>
                      .
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)]">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#4cc38a]">
                <CheckCircleIcon size={14} weight="fill" />
                Works offline-safe &amp; keeps live NPR prices
              </span>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="h-8 theme-control bg-[var(--accent)] px-4 text-xs font-semibold text-[#070a12]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
