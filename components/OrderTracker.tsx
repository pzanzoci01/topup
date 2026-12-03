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
  { key: "completed", label: "Completed", sub: "Delivered to UID" },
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
        <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-6 sm:p-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-medium tracking-[-0.015em] text-[#eef0f5]">
              Track order
            </h2>
            <p className="mt-1.5 text-sm text-[#a3a9b8]">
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
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8296]"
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
                className="w-full h-11 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#0b0d14] pl-10 pr-4 font-mono text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg bg-[#eef0f5] px-5 text-sm font-medium text-[#0b0d14] transition-colors duration-150 hover:bg-white active:scale-[0.98]"
            >
              Check status
            </button>
          </form>

          {quickOrders.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#7a8296]">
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
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors duration-150 ${
                    trackedOrder?.id === o.id
                      ? "border-[#2563eb] bg-[#2563eb]/15 text-[#eef0f5]"
                      : "border-[rgba(238,240,245,0.08)] bg-[#0b0d14] text-[#a3a9b8] hover:border-[rgba(238,240,245,0.18)] hover:text-[#eef0f5]"
                  }`}
                >
                  {o.id}
                </button>
              ))}
            </div>
          )}

          {notFoundQuery && (
            <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-[#e5484d]/25 bg-[#e5484d]/10 p-3.5 text-sm text-[#e5484d] max-w-xl">
              <WarningCircleIcon size={18} className="shrink-0" />
              <span>
                No order found for{" "}
                <span className="font-mono">{notFoundQuery}</span>
              </span>
            </div>
          )}

          {trackedOrder && (
            <div className="mt-6 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(238,240,245,0.08)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-mono text-base font-medium text-[#eef0f5] tabular-nums">
                      {trackedOrder.id}
                    </h3>
                    <StatusBadge status={trackedOrder.status} />
                  </div>
                  <p className="mt-1 text-xs text-[#7a8296]">
                    {trackedOrder.packageName} · Updated{" "}
                    {formatRelativeTime(trackedOrder.updatedAt, nowMs)}
                  </p>
                </div>
                <p className="font-mono text-lg font-medium text-[#eef0f5] tabular-nums">
                  {formatNpr(trackedOrder.amountNpr)}
                </p>
              </div>

              {trackedOrder.status === "rejected" ? (
                <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#e5484d]/25 bg-[#e5484d]/10 p-4">
                  <div>
                    <p className="text-sm font-medium text-[#e5484d]">
                      Order rejected
                    </p>
                    <p className="mt-1 text-xs text-[#a3a9b8]">
                      {trackedOrder.statusNote ||
                        "Payment could not be verified."}
                    </p>
                  </div>
                  <a
                    href={`https://wa.me/${whatsappClean}?text=${encodeURIComponent(
                      `Hi KM TopUp Nepal, my order ${trackedOrder.id} was rejected. Please help verify my payment.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#4cc38a] px-4 py-2 text-xs font-medium text-[#07080d]"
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
                        className={`rounded-xl border p-3.5 ${
                          done
                            ? "border-[#4cc38a]/25 bg-[#4cc38a]/8"
                            : active
                            ? "border-[#2563eb]/40 bg-[#2563eb]/10"
                            : "border-[rgba(238,240,245,0.08)] bg-[#11141c]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-medium ${
                              done
                                ? "bg-[#4cc38a] text-[#07080d]"
                                : active
                                ? "bg-[#2563eb] text-[#eef0f5]"
                                : "bg-[#1a1e28] text-[#7a8296]"
                            }`}
                          >
                            {done ? <CheckIcon size={13} weight="bold" /> : idx + 1}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-[#eef0f5]">
                              {step.label}
                            </p>
                            <p className="text-xs text-[#7a8296]">{step.sub}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 grid grid-cols-2 gap-3 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-4 text-xs">
                  <div>
                    <span className="text-[#7a8296]">Free Fire UID</span>
                    <p className="mt-0.5 font-mono font-medium text-[#60a5fa] tabular-nums">
                      {trackedOrder.playerUid}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#7a8296]">Customer</span>
                    <p className="mt-0.5 text-[#eef0f5]">
                      {trackedOrder.customerName}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#7a8296]">Reference</span>
                    <p className="mt-0.5 font-mono text-[#a3a9b8] truncate">
                      {trackedOrder.transactionRef}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#7a8296]">WhatsApp</span>
                    <p className="mt-0.5 font-mono text-[#a3a9b8] tabular-nums">
                      {trackedOrder.whatsapp}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-4">
                  <p className="text-xs font-medium text-[#a3a9b8] mb-2.5">
                    Activity
                  </p>
                  <div className="space-y-2">
                    {trackedOrder.statusHistory.map((ev, i) => (
                      <div
                        key={`${ev.timestamp}-${i}`}
                        className="flex items-start justify-between gap-3 text-xs border-l border-[rgba(238,240,245,0.14)] pl-3"
                      >
                        <p className="text-[#eef0f5]">{ev.note}</p>
                        <span className="shrink-0 font-mono text-[11px] text-[#7a8296]">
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
