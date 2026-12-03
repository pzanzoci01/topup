"use client";

import type { OrderStatus } from "@/lib/types";

const STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    dot: string;
    text: string;
    bg: string;
    border: string;
  }
> = {
  pending: {
    label: "Pending",
    dot: "bg-[#e5a93c]",
    text: "text-[#e5a93c]",
    bg: "bg-[#e5a93c]/10",
    border: "border-[#e5a93c]/20",
  },
  processing: {
    label: "Processing",
    dot: "bg-[#60a5fa]",
    text: "text-[#60a5fa]",
    bg: "bg-[#2563eb]/12",
    border: "border-[#2563eb]/25",
  },
  completed: {
    label: "Completed",
    dot: "bg-[#4cc38a]",
    text: "text-[#4cc38a]",
    bg: "bg-[#4cc38a]/10",
    border: "border-[#4cc38a]/20",
  },
  rejected: {
    label: "Rejected",
    dot: "bg-[#e5484d]",
    text: "text-[#e5484d]",
    bg: "bg-[#e5484d]/10",
    border: "border-[#e5484d]/20",
  },
};

export function StatusBadge({
  status,
  compact = false,
}: {
  status: OrderStatus;
  compact?: boolean;
}) {
  const meta = STATUS_META[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap ${meta.bg} ${meta.text} ${meta.border} ${
        compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}
