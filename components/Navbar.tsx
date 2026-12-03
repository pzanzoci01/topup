"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BellIcon,
  CheckIcon,
  DiamondIcon,
  ListIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useStore } from "@/components/StoreProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { formatRelativeTime } from "@/lib/storage";

interface NavbarProps {
  onSelectOrderTrack?: (orderId: string) => void;
}

export function Navbar({ onSelectOrderTrack }: NavbarProps) {
  const {
    nowMs,
    settings,
    notifications,
    unreadCount,
    markNotificationsRead,
    clearNotifications,
  } = useStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const toggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && unreadCount > 0) {
      markNotificationsRead();
    }
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
        >
          <span className="flex h-8 w-8 items-center justify-center theme-control bg-[var(--accent)] text-white">
            <DiamondIcon size={16} weight="bold" />
          </span>
          <span className="text-base font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {settings.brandName}
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-normal text-[var(--text-secondary)]"
        >
          <a
            href="#products"
            className="whitespace-nowrap transition-colors duration-150 hover:text-[var(--text-primary)]"
          >
            Products
          </a>
          <a
            href="#track"
            className="whitespace-nowrap transition-colors duration-150 hover:text-[var(--text-primary)]"
          >
            Track order
          </a>
          <a
            href="#recent-orders"
            className="whitespace-nowrap transition-colors duration-150 hover:text-[var(--text-primary)]"
          >
            Recent orders
          </a>
          <a
            href="#support"
            className="whitespace-nowrap transition-colors duration-150 hover:text-[var(--text-primary)]"
          >
            Support
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={toggleNotifications}
              aria-label="Order notifications"
              className="relative flex h-9 w-9 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] active:scale-[0.98]"
            >
              <BellIcon size={17} />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded bg-[var(--accent)] px-1 font-mono text-[10px] font-medium text-white tabular-nums">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-4 shadow-xl shadow-black/30">
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                  <div>
                    <h3 className="text-sm font-medium text-[var(--text-primary)]">
                      Order updates
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Status changes for your orders
                    </p>
                  </div>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                    >
                      <TrashIcon size={14} />
                      Clear
                    </button>
                  )}
                </div>

                <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                  {notifications.length === 0 ? (
                    <div className="theme-inner border border-dashed border-[var(--border-hairline)] py-8 text-center">
                      <CheckIcon
                        size={18}
                        className="mx-auto mb-2 text-[var(--text-muted)]"
                      />
                      <p className="text-sm text-[var(--text-secondary)]">
                        No updates yet
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Order status alerts appear here after checkout
                      </p>
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onSelectOrderTrack?.(notif.orderId);
                          document
                            .getElementById("track")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="w-full theme-inner border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-3 text-left transition-colors duration-150 hover:border-[var(--border-strong)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-medium text-[var(--accent-ink)] tabular-nums">
                            {notif.orderId}
                          </span>
                          <StatusBadge status={notif.status} compact />
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {notif.message}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                          {formatRelativeTime(notif.timestamp, nowMs)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <a
            href="#products"
            className="hidden sm:inline-flex h-9 items-center justify-center whitespace-nowrap theme-control bg-[var(--btn-primary-bg)] px-4 text-sm font-medium text-[var(--btn-primary-text)] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
          >
            Top up
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="flex h-9 w-9 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] md:hidden"
          >
            {mobileMenuOpen ? <XIcon size={18} /> : <ListIcon size={18} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1 text-sm">
            {[
              { href: "#products", label: "Products" },
              { href: "#track", label: "Track order" },
              { href: "#recent-orders", label: "Recent orders" },
              { href: "#support", label: "Support" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="theme-control px-3 py-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                {item.label}
              </a>
            ))}
            <p className="mt-2 border-t border-[var(--border-hairline)] px-3 pt-2 text-xs text-[var(--text-muted)]">
              {settings.supportHours}
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
