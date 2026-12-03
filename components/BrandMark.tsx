"use client";

import { DiamondIcon } from "@phosphor-icons/react";
import { resolveCmsMediaUrl } from "@/lib/githubCms";

interface BrandMarkProps {
  logoUrl?: string;
  brandName: string;
  size?: "sm" | "md" | "lg";
}

export function BrandMark({
  logoUrl,
  brandName,
  size = "md",
}: BrandMarkProps) {
  const dims =
    size === "sm"
      ? "h-7 w-7"
      : size === "lg"
      ? "h-10 w-10"
      : "h-8 w-8";
  const iconSize = size === "sm" ? 14 : size === "lg" ? 18 : 16;

  if (logoUrl && logoUrl.trim()) {
    return (
      <span
        className={`flex ${dims} shrink-0 items-center justify-center overflow-hidden theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)]`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolveCmsMediaUrl(logoUrl)}
          alt={`${brandName} logo`}
          className="h-full w-full object-contain p-0.5"
        />
      </span>
    );
  }

  return (
    <span
      className={`flex ${dims} shrink-0 items-center justify-center theme-control bg-[var(--accent)] text-white`}
    >
      <DiamondIcon size={iconSize} weight="bold" />
    </span>
  );
}
