"use client";

import { useMemo } from "react";
import { CheckIcon } from "@phosphor-icons/react";
import { formatNpr, formatRelativeTime } from "@/lib/storage";
import type { Order } from "@/lib/types";

interface LatestCompletedOrdersProps {
  orders: Order[];
  nowMs: number | null;
  limit?: number;
  compact?: boolean;
}

/**
 * Strictly masks a customer name so other visitors never see real names:
 * e.g. "Sujan Lama" -> "S***", "Kailash Chand" -> "K***".
 */
function maskCustomerName(rawName: string): { initial: string; masked: string } {
  const cleaned = rawName.trim();
  const initial = cleaned ? cleaned[0].toUpperCase() : "C";
  return {
    initial,
    masked: `${initial}***`,
  };
}

const AVATAR_TONES = [
  "bg-[#f59e0b]/20 text-[#f59e0b] border-[#f59e0b]/30",
  "bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/30",
  "bg-[#4cc38a]/20 text-[#4cc38a] border-[#4cc38a]/30",
  "bg-[#a78bfa]/20 text-[#a78bfa] border-[#a78bfa]/30",
];

export function LatestCompletedOrders({
  orders,
  nowMs,
  limit = 8,
  compact = false,
}: LatestCompletedOrdersProps) {
  const completedOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === "completed")
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, limit),
    [orders, limit]
  );

  if (completedOrders.length === 0) return null;

  return (
    <section
      aria-label="Latest completed orders"
      className={compact ? "" : "scroll-mt-20 py-6"}
    >
      <div className={compact ? "space-y-3" : "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-3.5"}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-4 w-1 shrink-0 rounded-full bg-[#4cc38a]" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[var(--text-primary)] truncate">
              Latest Orders
            </h2>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Verified deliveries
          </span>
        </div>

        <div className={compact ? "space-y-2" : "grid grid-cols-1 md:grid-cols-2 gap-2.5"}>
          {completedOrders.map((order, idx) => {
            const { initial, masked } = maskCustomerName(order.customerName);
            const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
            return (
              <div
                key={order.id}
                className="flex items-center justify-between gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold ${tone}`}
                  >
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                        {masked}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {formatRelativeTime(order.updatedAt, nowMs)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)] truncate">
                      {order.packageName} —{" "}
                      <span className="font-mono font-semibold text-[var(--price-accent)] tabular-nums">
                        {formatNpr(order.amountNpr)}
                      </span>
                    </p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#4cc38a] px-2.5 py-1 text-[11px] font-semibold text-[#06180f]">
                  <CheckIcon size={11} weight="bold" />
                  complete
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
