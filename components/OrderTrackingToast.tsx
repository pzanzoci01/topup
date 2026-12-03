"use client";

import { useEffect, useState } from "react";
import { toast } from "@heroui/react";
import { ArrowRightIcon, CopyIcon, XIcon } from "@phosphor-icons/react";
import { StatusBadge } from "@/components/StatusBadge";
import type { Order } from "@/lib/types";

const TEN_MINUTES_MS = 10 * 60 * 1000;
const DISMISSED_KEY_PREFIX = "km_topup_tracking_toast_dismissed_";

interface OrderTrackingToastProps {
  order: Order | undefined;
  nowMs: number | null;
  onTrack: (orderId: string) => void;
}

export function OrderTrackingToast({
  order,
  nowMs,
  onTrack,
}: OrderTrackingToastProps) {
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [expiredIds, setExpiredIds] = useState<Record<string, boolean>>({});

  const orderId = order?.id ?? "";
  const createdMs = order ? Date.parse(order.createdAt) : NaN;

  // Read any session-dismissed state once per orderId & arm exact 10-minute auto-hide timer
  useEffect(() => {
    if (!orderId || !Number.isFinite(createdMs)) return;

    try {
      if (window.sessionStorage.getItem(`${DISMISSED_KEY_PREFIX}${orderId}`) === "1") {
        queueMicrotask(() => {
          setDismissedIds((prev) =>
            prev[orderId] ? prev : { ...prev, [orderId]: true }
          );
        });
        return;
      }
    } catch {
      // ignore storage errors
    }

    const remainingMs = createdMs + TEN_MINUTES_MS - Date.now();
    if (remainingMs <= 0) {
      queueMicrotask(() => {
        setExpiredIds((prev) =>
          prev[orderId] ? prev : { ...prev, [orderId]: true }
        );
      });
      return;
    }

    const timer = window.setTimeout(() => {
      setExpiredIds((prev) => ({ ...prev, [orderId]: true }));
    }, remainingMs);

    return () => window.clearTimeout(timer);
  }, [orderId, createdMs]);

  if (!order || !nowMs || !Number.isFinite(createdMs)) return null;

  const isExpired =
    expiredIds[order.id] || nowMs - createdMs >= TEN_MINUTES_MS;
  const isDismissed = Boolean(dismissedIds[order.id]);

  if (isExpired || isDismissed) return null;

  const handleClose = () => {
    setDismissedIds((prev) => ({ ...prev, [order.id]: true }));
    try {
      window.sessionStorage.setItem(`${DISMISSED_KEY_PREFIX}${order.id}`, "1");
    } catch {
      // ignore
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(order.id);
      toast.success("Tracking number copied", { description: order.id });
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-sm md:top-auto md:left-auto md:translate-x-0 md:bottom-20 md:right-4 md:w-[340px]"
    >
      <div className="theme-card border border-[var(--border-strong)] bg-[var(--bg-card)]/96 p-3.5 shadow-2xl shadow-black/40 backdrop-blur-md">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[var(--text-muted)]">
                Tracking ID
              </span>
              <StatusBadge status={order.status} compact />
            </div>
            <p className="mt-1 font-mono text-sm font-medium text-[var(--accent-ink)] tabular-nums truncate">
              {order.id}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)] truncate">
              {order.packageName}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close tracking toast"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <XIcon size={14} />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            <CopyIcon size={13} />
            Copy ID
          </button>
          <button
            type="button"
            onClick={() => onTrack(order.id)}
            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 theme-control bg-[var(--accent)] px-2.5 text-xs font-medium text-white hover:opacity-90"
          >
            Track order
            <ArrowRightIcon size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
