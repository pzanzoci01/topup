"use client";

import { useState } from "react";
import {
  CheckIcon,
  MagnifyingGlassIcon,
  WarningCircleIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react";
import { useStore } from "@/components/StoreProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { formatNpr, formatRelativeTime } from "@/lib/storage";
import type { Order } from "@/lib/types";

interface OrderTrackerProps {
  externalOrderId?: string;
  onSelectOrderId?: (orderId: string) => void;
}

const STEPS = [
  { key: "pending", label: "Pending", sub: "Awaiting receipt check" },
  { key: "processing", label: "Processing", sub: "Payment approved" },
  { key: "completed", label: "Completed", sub: "Delivered to account" },
] as const;

export function OrderTracker({
  externalOrderId = "",
  onSelectOrderId,
}: OrderTrackerProps) {
  const { nowMs, orders, myOrderIds, settings } = useStore();
  const [inputValue, setInputValue] = useState(externalOrderId);
  const [notFoundQuery, setNotFoundQuery] = useState("");
  const [lastExternal, setLastExternal] = useState(externalOrderId);

  if (externalOrderId !== lastExternal) {
    setLastExternal(externalOrderId);
    if (externalOrderId) {
      setInputValue(externalOrderId);
      setNotFoundQuery("");
    }
  }

  const trackedOrder: Order | undefined = externalOrderId
    ? orders.find(
        (o) => o.id.toLowerCase() === externalOrderId.trim().toLowerCase()
      )
    : undefined;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (!cleaned) return;
    const match = orders.find(
      (o) => o.id.toLowerCase() === cleaned.toLowerCase()
    );
    if (match) {
      onSelectOrderId?.(match.id);
      setNotFoundQuery("");
    } else {
      onSelectOrderId?.("");
      setNotFoundQuery(cleaned);
    }
  };

  const quickOrders =
    myOrderIds.length > 0
      ? myOrderIds
          .map((id) => orders.find((o) => o.id === id))
          .filter((o): o is Order => Boolean(o))
          .slice(0, 4)
      : orders.slice(0, 3);

  const stepIndex = trackedOrder
    ? trackedOrder.status === "pending"
      ? 0
      : trackedOrder.status === "processing"
      ? 1
      : trackedOrder.status === "completed"
      ? 2
      : -1
    : -1;

  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, "");

  return (
    <section id="track" className="scroll-mt-20 py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 sm:p-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-medium tracking-[-0.015em] text-[var(--text-primary)]">
              Track order
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Enter your Order ID to check verification and delivery status.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="mt-6 flex flex-col sm:flex-row gap-3 max-w-xl"
          >
            <div className="relative flex-1">
              <label htmlFor="track-order-input" className="sr-only">
                Order ID
              </label>
              <MagnifyingGlassIcon
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                id="track-order-input"
                type="text"
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (notFoundQuery) setNotFoundQuery("");
                }}
                placeholder="Order ID (e.g. KMT-261203-4821)"
                className="w-full h-11 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] pl-10 pr-4 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center whitespace-nowrap theme-control bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
            >
              Check status
            </button>
          </form>

          {quickOrders.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]">
                {myOrderIds.length > 0 ? "Your orders:" : "Sample IDs:"}
              </span>
              {quickOrders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setInputValue(o.id);
                    onSelectOrderId?.(o.id);
                    setNotFoundQuery("");
                  }}
                  className={`theme-control border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors duration-150 ${
                    trackedOrder?.id === o.id
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {o.id}
                </button>
              ))}
            </div>
          )}

          {notFoundQuery && (
            <div className="mt-5 flex items-center gap-2.5 theme-inner border border-[#e5484d]/25 bg-[#e5484d]/10 p-3.5 text-sm text-[#e5484d] max-w-xl">
              <WarningCircleIcon size={18} className="shrink-0" />
              <span>
                No order found for{" "}
                <span className="font-mono">{notFoundQuery}</span>
              </span>
            </div>
          )}

          {trackedOrder && (
            <div className="mt-6 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-mono text-base font-medium text-[var(--text-primary)] tabular-nums">
                      {trackedOrder.id}
                    </h3>
                    <StatusBadge status={trackedOrder.status} />
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {trackedOrder.packageName} · Updated{" "}
                    {formatRelativeTime(trackedOrder.updatedAt, nowMs)}
                  </p>
                </div>
                <p className="font-mono text-lg font-medium text-[var(--text-primary)] tabular-nums">
                  {formatNpr(trackedOrder.amountNpr)}
                </p>
              </div>

              {trackedOrder.status === "rejected" ? (
                <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 theme-inner border border-[#e5484d]/25 bg-[#e5484d]/10 p-4">
                  <div>
                    <p className="text-sm font-medium text-[#e5484d]">
                      Order rejected
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {trackedOrder.statusNote ||
                        "Payment could not be verified."}
                    </p>
                  </div>
                  <a
                    href={`https://wa.me/${whatsappClean}?text=${encodeURIComponent(
                      `Hi ${settings.brandName}, my order ${trackedOrder.id} was rejected. Please help verify my payment.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center justify-center gap-2 theme-control bg-[#4cc38a] px-4 py-2 text-xs font-medium text-[#07080d]"
                  >
                    <WhatsappLogoIcon size={15} weight="fill" />
                    Contact WhatsApp
                  </a>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {STEPS.map((step, idx) => {
                    const done =
                      stepIndex > idx || (idx === 2 && stepIndex === 2);
                    const active = stepIndex === idx && idx !== 2;
                    return (
                      <div
                        key={step.key}
                        className={`theme-inner border p-3.5 ${
                          done
                            ? "border-[#4cc38a]/25 bg-[#4cc38a]/8"
                            : active
                            ? "border-[var(--accent)]/40 bg-[var(--accent)]/10"
                            : "border-[var(--border-hairline)] bg-[var(--bg-card)]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-medium ${
                              done
                                ? "bg-[#4cc38a] text-[#07080d]"
                                : active
                                ? "bg-[var(--accent)] text-white"
                                : "bg-[var(--bg-raised)] text-[var(--text-muted)]"
                            }`}
                          >
                            {done ? <CheckIcon size={13} weight="bold" /> : idx + 1}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {step.label}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              {step.sub}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 grid grid-cols-2 gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-xs">
                  <div>
                    <span className="text-[var(--text-muted)]">
                      {trackedOrder.identifierLabel || "Player / Account ID"}
                    </span>
                    <p className="mt-0.5 font-mono font-medium text-[var(--accent-ink)] break-all">
                      {trackedOrder.playerUid}
                    </p>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Customer</span>
                    <p className="mt-0.5 text-[var(--text-primary)]">
                      {trackedOrder.customerName}
                    </p>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Reference</span>
                    <p className="mt-0.5 font-mono text-[var(--text-secondary)] truncate">
                      {trackedOrder.transactionRef}
                    </p>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">WhatsApp</span>
                    <p className="mt-0.5 font-mono text-[var(--text-secondary)] tabular-nums">
                      {trackedOrder.whatsapp}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
                  <p className="text-xs font-medium text-[var(--text-secondary)] mb-2.5">
                    Activity
                  </p>
                  <div className="space-y-2">
                    {trackedOrder.statusHistory.map((ev, i) => (
                      <div
                        key={`${ev.timestamp}-${i}`}
                        className="flex items-start justify-between gap-3 text-xs border-l border-[var(--border-strong)] pl-3"
                      >
                        <p className="text-[var(--text-primary)]">{ev.note}</p>
                        <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                          {formatRelativeTime(ev.timestamp, nowMs)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
