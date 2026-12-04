"use client";

import { useEffect, useRef, useState } from "react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CrownIcon,
  DiamondIcon,
  FireIcon,
  LightningIcon,
  StarIcon,
} from "@phosphor-icons/react";

interface PromoBannerCarouselProps {
  brandName?: string;
  compact?: boolean;
  onSelectCategory?: (categoryId: string) => void;
}

const SLIDE_COUNT = 4;

export function PromoBannerCarousel({
  brandName = "KM TOPUP",
  compact = false,
  onSelectCategory,
}: PromoBannerCarouselProps) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDE_COUNT);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const goPrev = () =>
    setActive((prev) => (prev - 1 + SLIDE_COUNT) % SLIDE_COUNT);
  const goNext = () => setActive((prev) => (prev + 1) % SLIDE_COUNT);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    didSwipeRef.current = false;
    setPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    setPaused(false);
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      didSwipeRef.current = true;
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
      window.setTimeout(() => {
        didSwipeRef.current = false;
      }, 250);
    }
  };

  const handleSlideClick = (targetCat: string) => {
    if (didSwipeRef.current) return;
    if (onSelectCategory) {
      onSelectCategory(targetCat);
    } else {
      document
        .getElementById("products")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const heightCls = compact
    ? "min-h-[195px] sm:min-h-[220px]"
    : "min-h-[225px] sm:min-h-[268px]";

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartRef.current = null;
        setPaused(false);
      }}
      className="relative overflow-hidden theme-card border border-[var(--border-strong)] bg-[#0b1020] select-none touch-pan-y"
    >
      {/* Subtle architectural grid overlay matching reference banners */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* SLIDE 0: MEMBERSHIP NEPAL */}
      {active === 0 && (
        <div
          onClick={() => handleSlideClick("passes-memberships")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleSlideClick("passes-memberships");
            }
          }}
          className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
          style={{
            background:
              "radial-gradient(circle at 80% 30%, rgba(99,102,241,0.22), transparent 55%), radial-gradient(circle at 18% 80%, rgba(245,158,11,0.16), transparent 55%)",
          }}
        >
          <div className="md:col-span-6 space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4f6ef7] px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white">
              <DiamondIcon size={12} weight="fill" />
              Weekly &amp; Monthly
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.05] text-white">
              Membership
              <span className="block text-[#f59e0b]">Nepal</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/80">
              Claim daily diamonds directly to your UID in NPR.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-white/60">
              <span>Direct UID Top-Up · Nepal</span>
              <span>·</span>
              <span className="font-semibold text-[#f59e0b]">
                {brandName}
              </span>
            </div>
          </div>

          <div className="hidden md:block md:col-span-6">
            <div className="mx-auto max-w-sm overflow-hidden rounded-xl border border-[#f59e0b]/45 bg-[#121933]/90 shadow-xl">
              <div className="bg-[#f59e0b] px-4 py-1.5 text-center text-xs font-extrabold uppercase tracking-wider text-[#090d1a]">
                Membership Plans
              </div>
              <div className="divide-y divide-white/10 p-3 space-y-1.5">
                {[
                  {
                    name: "Weekly Pass",
                    sub: "Instant + daily diamonds",
                    val: "450",
                  },
                  {
                    name: "Monthly Pass",
                    sub: "30 days daily claim",
                    val: "2,600",
                  },
                  {
                    name: "Level-Up Pass",
                    sub: "Unlock milestone rewards",
                    val: "800",
                  },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-3 py-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-white">
                        {row.name}
                      </p>
                      <p className="text-[10px] text-white/55">{row.sub}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#f59e0b] tabular-nums">
                      = {row.val}
                      <DiamondIcon
                        size={12}
                        weight="fill"
                        className="text-[#38bdf8]"
                      />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SLIDE 1: DIAMOND TOP UP NEPAL */}
      {active === 1 && (
        <div
          onClick={() => handleSlideClick("free-fire-diamonds")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleSlideClick("free-fire-diamonds");
            }
          }}
          className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
          style={{
            background:
              "radial-gradient(circle at 78% 45%, rgba(245,158,11,0.24), transparent 55%), radial-gradient(circle at 15% 20%, rgba(234,88,12,0.16), transparent 50%)",
          }}
        >
          <div className="md:col-span-7 space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f59e0b] px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#090d1a]">
              <FireIcon size={12} weight="fill" />
              Fast Delivery · Nepal
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.05] text-white">
              Diamond
              <span className="block text-[#f59e0b]">Top Up</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/80">
              Best NPR rates · 100 – 5,600 Diamonds · Player UID only
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="rounded bg-[#16a34a] px-2 py-0.5 text-[10px] font-bold text-white">
                eSewa
              </span>
              <span className="rounded bg-[#7c3aed] px-2 py-0.5 text-[10px] font-bold text-white">
                Khalti
              </span>
              <span className="rounded bg-[#dc2626] px-2 py-0.5 text-[10px] font-bold text-white">
                Fonepay QR
              </span>
              <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white/90">
                Mobile Banking
              </span>
            </div>
          </div>

          <div className="hidden md:flex md:col-span-5 items-center justify-center">
            <div className="relative flex h-40 w-44 items-center justify-center">
              <div className="h-24 w-24 rotate-45 rounded-xl bg-gradient-to-br from-[#f59e0b] to-[#ea580c] shadow-2xl shadow-[#f59e0b]/25 flex items-center justify-center">
                <div className="h-9 w-9 rounded-sm bg-white/85" />
              </div>
              <div className="absolute right-1 top-2 h-11 w-11 rotate-45 rounded-lg bg-[#f59e0b]/60" />
              <div className="absolute bottom-2 right-5 h-7 w-7 rotate-45 rounded-md bg-[#ea580c]/70" />
            </div>
          </div>
        </div>
      )}

      {/* SLIDE 2: LEVEL UP PASS NEPAL */}
      {active === 2 && (
        <div
          onClick={() => handleSlideClick("passes-memberships")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleSlideClick("passes-memberships");
            }
          }}
          className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
          style={{
            background:
              "radial-gradient(circle at 75% 40%, rgba(234,179,8,0.22), transparent 55%), radial-gradient(circle at 20% 80%, rgba(161,98,7,0.2), transparent 50%)",
          }}
        >
          <div className="md:col-span-5 space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#facc15] px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#090d1a]">
              <StarIcon size={12} weight="fill" />
              Level Up Pass
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.05] text-white">
              Level Up
              <span className="block text-[#facc15]">Pass</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/80">
              Unlock milestone diamonds as your account levels up.
            </p>
            <p className="text-[11px] text-white/60">
              Nepal (NPR) · Fast UID Verification ·{" "}
              <span className="font-semibold text-[#facc15]">{brandName}</span>
            </p>
          </div>

          <div className="hidden md:block md:col-span-7">
            <div className="mx-auto max-w-md space-y-2.5">
              <div className="grid grid-cols-4 gap-2">
                {[
                  { lvl: "Level 6", dm: "120" },
                  { lvl: "Level 10", dm: "200" },
                  { lvl: "Level 20", dm: "200" },
                  { lvl: "Level 30", dm: "280" },
                ].map((tier) => (
                  <div
                    key={tier.lvl}
                    className="overflow-hidden rounded-lg border border-[#facc15]/40 bg-[#1a1508]/90 text-center"
                  >
                    <div className="bg-[#facc15] py-1 text-[10px] font-bold text-[#090d1a]">
                      {tier.lvl}
                    </div>
                    <div className="py-2.5 px-1">
                      <DiamondIcon
                        size={16}
                        weight="fill"
                        className="mx-auto text-[#38bdf8]"
                      />
                      <p className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                        {tier.dm}
                      </p>
                      <p className="text-[9px] text-white/60">Diamonds</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-center gap-1.5 rounded-lg bg-[#f59e0b] py-2 text-xs font-extrabold text-[#090d1a]">
                <CrownIcon size={14} weight="fill" />
                Total: 800+ Diamonds Value (NPR 540)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SLIDE 3: EVO ACCESS & GAME PASSES */}
      {active === 3 && (
        <div
          onClick={() => handleSlideClick("passes-memberships")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleSlideClick("passes-memberships");
            }
          }}
          className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
          style={{
            background:
              "radial-gradient(circle at 75% 45%, rgba(16,185,129,0.22), transparent 55%), radial-gradient(circle at 15% 70%, rgba(5,150,105,0.16), transparent 50%)",
          }}
        >
          <div className="md:col-span-6 space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10b981] px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#041811]">
              <LightningIcon size={12} weight="fill" />
              Passes &amp; VIP Access
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.05] text-white">
              EVO &amp; VIP
              <span className="block text-[#10b981]">Access Pass</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/80">
              Weekly, Monthly, and special game passes delivered fast in Nepal.
            </p>
            <p className="text-[11px] text-white/60">
              Verified via Fonepay QR ·{" "}
              <span className="font-semibold text-[#10b981]">{brandName}</span>
            </p>
          </div>

          <div className="hidden md:block md:col-span-6">
            <div className="mx-auto grid max-w-sm grid-cols-3 gap-2.5">
              {[
                { num: "3", unit: "Days", label: "Quick Pass" },
                { num: "7", unit: "Days", label: "Weekly Pass" },
                { num: "30", unit: "Days", label: "Monthly Pass" },
              ].map((card) => (
                <div
                  key={card.num}
                  className="rounded-xl border border-[#10b981]/45 bg-[#062018]/90 p-3.5 text-left"
                >
                  <p className="font-mono text-2xl font-extrabold text-white tabular-nums">
                    {card.num}
                  </p>
                  <p className="text-xs font-bold text-[#10b981]">
                    {card.unit}
                  </p>
                  <p className="mt-1 text-[10px] text-white/60">{card.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Left / Right Carousel Arrows (hidden on mobile) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          goPrev();
        }}
        aria-label="Previous banner"
        className="hidden sm:flex absolute left-2.5 top-1/2 z-20 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/85 backdrop-blur-xs transition-colors hover:bg-black/75"
      >
        <CaretLeftIcon size={15} weight="bold" />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          goNext();
        }}
        aria-label="Next banner"
        className="hidden sm:flex absolute right-2.5 top-1/2 z-20 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/85 backdrop-blur-xs transition-colors hover:bg-black/75"
      >
        <CaretRightIcon size={15} weight="bold" />
      </button>

      {/* Bottom Dots */}
      <div className="absolute bottom-2.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5">
        {Array.from({ length: SLIDE_COUNT }).map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActive(idx);
            }}
            aria-label={`Go to banner ${idx + 1}`}
            className={`h-1.5 rounded-full transition-all ${
              active === idx
                ? "w-5 bg-[#f59e0b]"
                : "w-1.5 bg-white/35 hover:bg-white/60"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
