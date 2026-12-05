"use client";

import Link from "next/link";
import { ArrowLeftIcon, WarningCircleIcon } from "@phosphor-icons/react";

interface NotFoundViewProps {
  isKillSwitch?: boolean;
}

export function NotFoundView({ isKillSwitch = false }: NotFoundViewProps) {
  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center bg-[var(--bg-page)] px-4 py-16 text-center text-[var(--text-primary)]">
      <div className="w-full max-w-md theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-10 shadow-2xl shadow-black/30">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-raised)] text-[var(--text-muted)]">
          <WarningCircleIcon size={24} weight="duotone" />
        </div>

        <p className="mt-5 font-mono text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
          404
        </p>
        <h1 className="mt-2 text-lg font-medium text-[var(--text-primary)]">
          Page not found
        </h1>
        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
          The page you are looking for does not exist, has been moved, or is
          currently unavailable.
        </p>

        {!isKillSwitch && (
          <div className="mt-7 flex justify-center">
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-2 theme-control bg-[var(--btn-primary-bg)] px-5 text-xs sm:text-sm font-medium text-[var(--btn-primary-text)] transition-opacity hover:opacity-90"
            >
              <ArrowLeftIcon size={15} />
              Back to home
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
