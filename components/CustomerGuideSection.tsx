"use client";

import { useState } from "react";
import {
  BookOpenIcon,
  CaretDownIcon,
  CheckCircleIcon,
  ClockIcon,
  QrCodeIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";

interface CustomerGuideSectionProps {
  brandName: string;
  supportHours: string;
  compact?: boolean;
}

const GUIDE_STEPS = [
  {
    step: "01",
    title: "Select your game or pass",
    desc: "Click any game card to check its full NPR price list, or pick a Pass, Membership, or Subscription directly from the homepage.",
  },
  {
    step: "02",
    title: "Enter Player ID & WhatsApp",
    desc: "Double-check your Game UID (plus Zone ID for Mobile Legends) or Account Email for subscriptions, along with your WhatsApp number.",
  },
  {
    step: "03",
    title: "Scan Fonepay QR & pay",
    desc: "Scan our Fonepay QR using eSewa, Khalti, ConnectIPS, or any Nepal mobile banking app and pay the exact total in NPR.",
  },
  {
    step: "04",
    title: "Upload receipt & track",
    desc: "Enter your Fonepay transaction reference, attach your payment screenshot, and save your Order ID to track live delivery status.",
  },
];

const FAQ_ITEMS = [
  {
    q: "How long does top-up delivery take?",
    a: "Most diamond, UC, VP, and pass orders are verified and credited within 5–10 minutes during active support hours. Subscriptions typically activate within 10–20 minutes.",
  },
  {
    q: "How do Weekly, Monthly & Level-Up Passes work?",
    a: "Weekly and Monthly Memberships credit initial diamonds immediately plus daily claimable diamonds in-game. Level-Up Pass unlocks milestone diamonds as your account reaches each level (one-time per account).",
  },
  {
    q: "What if I enter the wrong Player ID?",
    a: "Please double-check your Player UID / Character ID before submitting. Once diamonds or passes are credited to an entered ID, top-ups cannot be reversed or refunded.",
  },
  {
    q: "How can I check my order status?",
    a: "Use your Order ID (e.g. KMT-...) in the Track Order section anytime. Your device also saves your recent orders and status notifications automatically.",
  },
];

export function CustomerGuideSection({
  brandName,
  supportHours,
  compact = false,
}: CustomerGuideSectionProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section
      id="guide"
      aria-label="Customer guide and store information"
      className={compact ? "space-y-4" : "scroll-mt-20 py-10"}
    >
      <div
        className={
          compact
            ? "space-y-4"
            : "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6"
        }
      >
        {/* About & Store Description */}
        <div className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.04em] text-[var(--text-primary)]">
                How {brandName} Works — Customer Guide
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-muted)]">
              <ClockIcon size={13} className="text-[var(--price-accent)]" />
              {supportHours}
            </span>
          </div>

          <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
            {brandName} provides direct game currency top-ups (Free Fire
            Diamonds, Weekly/Monthly Memberships, Level-Up Pass, PUBG UC,
            Mobile Legends Diamonds, Valorant VP) and digital subscriptions in{" "}
            <strong className="text-[var(--text-primary)]">
              Nepali Rupees (NPR)
            </strong>
            . Every payment is manually verified via Fonepay QR — no game
            password is ever required for UID top-ups.
          </p>

          {/* Trust Highlights */}
          <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
            {[
              { icon: QrCodeIcon, text: "eSewa, Khalti & Fonepay QR" },
              { icon: ShieldCheckIcon, text: "UID Only — No Password Needed" },
              { icon: CheckCircleIcon, text: "5–10 Min Verified Delivery" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <span
                  key={item.text}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-1 text-[var(--text-secondary)]"
                >
                  <Icon
                    size={13}
                    weight="fill"
                    className="text-[var(--price-accent)]"
                  />
                  {item.text}
                </span>
              );
            })}
          </div>

          {/* 4-Step Ordering Guide */}
          <div
            className={`mt-5 grid gap-3 ${
              compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {GUIDE_STEPS.map((item) => (
              <div
                key={item.step}
                className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5"
              >
                <span className="font-mono text-xs font-bold text-[var(--price-accent)] tabular-nums">
                  STEP {item.step}
                </span>
                <h3 className="mt-1 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Important Notes & FAQ Accordion */}
          <div className="mt-5 pt-4 border-t border-[var(--border-hairline)]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] mb-2.5">
              <BookOpenIcon size={14} className="text-[var(--accent)]" />
              Important Information &amp; FAQ
            </div>

            <div className="divide-y divide-[var(--border-hairline)] theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] overflow-hidden">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]/50"
                    >
                      <span>{item.q}</span>
                      <CaretDownIcon
                        size={13}
                        className={`shrink-0 text-[var(--text-muted)] transition-transform ${
                          isOpen ? "rotate-180 text-[var(--accent)]" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="px-3.5 pb-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
