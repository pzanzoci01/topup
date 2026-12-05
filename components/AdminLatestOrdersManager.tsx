"use client";

import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { DEFAULT_STOREFRONT_ORDERS } from "@/lib/catalog";
import { formatNpr } from "@/lib/storage";
import type { Order, StorefrontOrderItem, StoreSettings } from "@/lib/types";

interface AdminLatestOrdersManagerProps {
  settings: StoreSettings;
  completedOrders: Order[];
  onChange: (nextSettings: StoreSettings) => void;
}

function createOrderItemId(): string {
  return `sf-ord-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

function toInitial(raw: string): string {
  const cleaned = raw.trim();
  return cleaned ? cleaned[0].toUpperCase() : "C";
}

export function AdminLatestOrdersManager({
  settings,
  completedOrders,
  onChange,
}: AdminLatestOrdersManagerProps) {
  const items = Array.isArray(settings.storefrontLatestOrders)
    ? settings.storefrontLatestOrders
    : DEFAULT_STOREFRONT_ORDERS;

  const [newName, setNewName] = useState("");
  const [newPkg, setNewPkg] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newTime, setNewTime] = useState("Just now");

  const applyItems = (next: StorefrontOrderItem[]) => {
    onChange({
      ...settings,
      storefrontLatestOrders: next,
    });
  };

  const handleAdd = () => {
    const pkgName = newPkg.trim();
    const amount = Number(newAmount);
    if (!pkgName || !Number.isFinite(amount) || amount <= 0) return;
    const created: StorefrontOrderItem = {
      id: createOrderItemId(),
      customerInitial: toInitial(newName || "S"),
      packageName: pkgName,
      amountNpr: Math.round(amount),
      timeLabel: newTime.trim() || "Just now",
    };
    applyItems([created, ...items]);
    setNewName("");
    setNewPkg("");
    setNewAmount("");
    setNewTime("Just now");
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    applyItems(next);
  };

  const handleUpdate = (id: string, patch: Partial<StorefrontOrderItem>) => {
    applyItems(
      items.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRemove = (id: string) => {
    applyItems(items.filter((item) => item.id !== id));
  };

  const handleImportRealOrder = (order: Order) => {
    if (items.some((i) => i.id === order.id)) return;
    const imported: StorefrontOrderItem = {
      id: order.id,
      customerInitial: toInitial(order.customerName),
      packageName: order.packageName,
      amountNpr: order.amountNpr,
      timeLabel: "Completed",
    };
    applyItems([imported, ...items]);
  };

  const unimportedCompleted = completedOrders.filter(
    (o) => !items.some((i) => i.id === o.id)
  );

  return (
    <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-medium text-[var(--text-primary)]">
          Storefront Latest Orders ({items.length})
        </h2>
        {items.length === 0 && (
          <button
            type="button"
            onClick={() => applyItems(DEFAULT_STOREFRONT_ORDERS)}
            className="h-8 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Load sample orders
          </button>
        )}
      </div>

      {/* Add Storefront Display Order Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Name / initial (e.g. S)"
          className="sm:col-span-2 h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        <input
          type="text"
          value={newPkg}
          onChange={(e) => setNewPkg(e.target.value)}
          placeholder="Package (e.g. 310 Diamonds)"
          className="sm:col-span-4 h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        <input
          type="number"
          min={1}
          value={newAmount}
          onChange={(e) => setNewAmount(e.target.value)}
          placeholder="Price (NPR)"
          className="sm:col-span-2 h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        <input
          type="text"
          value={newTime}
          onChange={(e) => setNewTime(e.target.value)}
          placeholder="Time (e.g. 5m ago)"
          className="sm:col-span-2 h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!newPkg.trim() || !newAmount}
          className="sm:col-span-2 inline-flex h-9 items-center justify-center gap-1 theme-control bg-[var(--accent)] px-3 text-xs font-semibold text-[#070a12] hover:opacity-90 disabled:opacity-45"
        >
          <PlusIcon size={13} weight="bold" />
          Add
        </button>
      </div>

      {/* Quick import from real completed orders */}
      {unimportedCompleted.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Add completed:</span>
          {unimportedCompleted.slice(0, 4).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => handleImportRealOrder(o)}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#4cc38a]/35 bg-[#4cc38a]/10 px-2.5 text-[11px] font-medium text-[#4cc38a] hover:bg-[#4cc38a]/15"
            >
              <PlusIcon size={11} weight="bold" />
              {toInitial(o.customerName)}*** · {o.packageName} (
              {formatNpr(o.amountNpr)})
            </button>
          ))}
        </div>
      )}

      {/* Reorderable Storefront Orders List */}
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--border-hairline)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
          No storefront orders listed.
        </p>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)]">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2 shrink-0">
                <span className="w-5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  aria-label="Customer initial"
                  maxLength={2}
                  value={item.customerInitial}
                  onChange={(e) =>
                    handleUpdate(item.id, {
                      customerInitial: toInitial(e.target.value),
                    })
                  }
                  className="h-8 w-11 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] text-center font-mono text-xs font-semibold text-[var(--text-primary)] uppercase focus:border-[var(--accent)] focus:outline-none"
                />
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  ***
                </span>
              </div>

              <input
                type="text"
                aria-label="Package name"
                value={item.packageName}
                onChange={(e) =>
                  handleUpdate(item.id, { packageName: e.target.value })
                }
                className="h-8 flex-1 min-w-0 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />

              <input
                type="number"
                aria-label="Amount NPR"
                min={1}
                value={item.amountNpr}
                onChange={(e) =>
                  handleUpdate(item.id, {
                    amountNpr: Math.max(1, Number(e.target.value) || 0),
                  })
                }
                className="h-8 sm:w-24 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 font-mono text-xs text-[var(--price-accent)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
              />

              <input
                type="text"
                aria-label="Time label"
                value={item.timeLabel}
                onChange={(e) =>
                  handleUpdate(item.id, { timeLabel: e.target.value })
                }
                className="h-8 sm:w-24 theme-control border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
              />

              <div className="flex items-center justify-end gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  aria-label={`Move ${item.packageName} up`}
                  className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                >
                  <ArrowUpIcon size={12} />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  aria-label={`Move ${item.packageName} down`}
                  className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                >
                  <ArrowDownIcon size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  aria-label={`Remove ${item.packageName}`}
                  className="flex h-8 w-8 items-center justify-center theme-control border border-[var(--border-hairline)] text-[var(--text-muted)] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                >
                  <TrashIcon size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
