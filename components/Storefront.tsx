"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRightIcon,
  DiamondIcon,
  FacebookLogoIcon,
  PhoneIcon,
  TelegramLogoIcon,
  WhatsappLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import { FloatingWidgets } from "@/components/FloatingWidgets";
import { Navbar } from "@/components/Navbar";
import { OrderModal } from "@/components/OrderModal";
import { OrderTracker } from "@/components/OrderTracker";
import { StatusBadge } from "@/components/StatusBadge";
import { useStore } from "@/components/StoreProvider";
import {
  formatNpr,
  formatRelativeTime,
  maskCustomerName,
} from "@/lib/storage";
import type { Order, TopUpPackage } from "@/lib/types";

export function Storefront() {
  const { nowMs, packages, orders, myOrderIds, settings } = useStore();
  const [selectedPackage, setSelectedPackage] = useState<TopUpPackage | null>(
    null
  );
  const [trackedOrderId, setTrackedOrderId] = useState<string>("");

  const availablePackages = useMemo(
    () => packages.filter((p) => p.inStock),
    [packages]
  );

  const quickPackages = useMemo(
    () => availablePackages.slice(0, 4),
    [availablePackages]
  );

  const myLatestOrder: Order | undefined = useMemo(() => {
    if (myOrderIds.length === 0) return undefined;
    return orders.find((o) => o.id === myOrderIds[0]);
  }, [myOrderIds, orders]);

  const handleOrderCreated = (order: Order) => {
    setTrackedOrderId(order.id);
  };

  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, "");
  const phoneHref = `tel:${settings.phoneNumber.replace(/[^\d+]/g, "")}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0d14] text-[#eef0f5]">
      <Navbar onSelectOrderTrack={(id) => setTrackedOrderId(id)} />

      {/* Active Order Status Strip (only visible when customer has placed an order) */}
      {myLatestOrder && (
        <div className="border-b border-[rgba(238,240,245,0.08)] bg-[#11141c]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-[#a3a9b8] truncate">
                Order{" "}
                <span className="font-mono text-[#eef0f5] tabular-nums">
                  {myLatestOrder.id}
                </span>{" "}
                · {myLatestOrder.packageName}
              </span>
              <StatusBadge status={myLatestOrder.status} compact />
            </div>
            <button
              type="button"
              onClick={() => {
                setTrackedOrderId(myLatestOrder.id);
                document
                  .getElementById("track")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="inline-flex items-center gap-1 font-medium text-[#60a5fa] hover:underline whitespace-nowrap"
            >
              Track order
              <ArrowRightIcon size={13} />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {/* HERO — Calm Ink scene with product rate table on the right */}
        <section className="relative overflow-hidden border-b border-[rgba(238,240,245,0.08)]">
          {/* Scene visual blended softly into page background */}
          <div className="pointer-events-none absolute inset-0">
            <img
              src="/images/hero-freefire.webp"
              alt="Blue Free Fire diamonds on dark surface"
              className="h-full w-full object-cover object-right opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d14] via-[#0b0d14]/88 to-[#0b0d14]/45" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d14] via-transparent to-[#0b0d14]/40" />
          </div>

          <div className="relative z-10 mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center"
            >
              {/* Left: Clean Headline + Subhead + 2 Actions */}
              <div className="lg:col-span-7">
                <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-[-0.025em] leading-[1.06] text-[#eef0f5] max-w-xl">
                  Free Fire diamonds in NPR
                </h1>

                <p className="mt-5 max-w-md text-base sm:text-lg leading-relaxed text-[#a3a9b8]">
                  Direct UID top-up for Nepal players. Pay via Fonepay QR,
                  upload your receipt, and track delivery by Order ID.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#packages"
                    className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#eef0f5] px-5 text-sm font-medium text-[#0b0d14] transition-colors duration-150 hover:bg-white active:scale-[0.98]"
                  >
                    Browse packages
                    <ArrowRightIcon size={15} />
                  </a>
                  <a
                    href="#track"
                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-5 text-sm font-medium text-[#eef0f5] transition-colors duration-150 hover:border-[rgba(238,240,245,0.22)] active:scale-[0.98]"
                  >
                    Track order
                  </a>
                </div>
              </div>

              {/* Right: Clean Quick-Select Rate Ledger */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-[rgba(238,240,245,0.1)] bg-[#11141c]/95 p-4 backdrop-blur-sm">
                  <div className="flex items-center justify-between px-2 pb-3 border-b border-[rgba(238,240,245,0.08)]">
                    <span className="text-sm font-medium text-[#eef0f5]">
                      Quick top-up
                    </span>
                    <span className="font-mono text-xs text-[#7a8296]">
                      UID only
                    </span>
                  </div>

                  <div className="mt-2 divide-y divide-[rgba(238,240,245,0.06)]">
                    {quickPackages.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPackage(pkg)}
                        className="group flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-150 hover:bg-[#1a1e28]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={pkg.image}
                            alt={pkg.name}
                            width={40}
                            height={40}
                            className="h-10 w-10 shrink-0 rounded-lg object-cover border border-[rgba(238,240,245,0.08)]"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#eef0f5] truncate">
                              {pkg.name}
                            </p>
                            <p className="text-xs text-[#7a8296]">
                              {pkg.deliveryTime}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-sm font-medium text-[#eef0f5] tabular-nums">
                            {formatNpr(pkg.priceNpr)}
                          </span>
                          <ArrowRightIcon
                            size={14}
                            className="text-[#7a8296] transition-colors group-hover:text-[#eef0f5]"
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* DIAMOND PACKAGES — Only the 6 WebP diamond assets, no clutter */}
        <section id="packages" className="scroll-mt-20 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex items-baseline justify-between gap-4">
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#eef0f5]">
                Diamond packages
              </h2>
              <span className="font-mono text-xs text-[#7a8296] tabular-nums">
                {availablePackages.length} packs · NPR
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
              {availablePackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="group flex flex-col rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-3 sm:p-4 transition-colors duration-150 hover:border-[rgba(238,240,245,0.18)]"
                >
                  {/* WebP Diamond Product Image */}
                  <div className="relative overflow-hidden rounded-xl bg-[#07080d] aspect-square flex items-center justify-center border border-[rgba(238,240,245,0.06)]">
                    <img
                      src={pkg.image}
                      alt={pkg.name}
                      width={180}
                      height={175}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  {/* Details */}
                  <div className="mt-4 flex flex-1 flex-col justify-between px-1">
                    <div>
                      <h3 className="text-base font-medium text-[#eef0f5]">
                        {pkg.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#7a8296]">
                        {pkg.deliveryTime}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[rgba(238,240,245,0.08)] pt-3">
                      <span className="font-mono text-base sm:text-lg font-medium text-[#eef0f5] tabular-nums">
                        {formatNpr(pkg.priceNpr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedPackage(pkg)}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-[#2563eb] px-3.5 text-xs sm:text-sm font-medium text-[#eef0f5] transition-colors duration-150 hover:bg-[#1d4ed8] active:scale-[0.98]"
                      >
                        Buy
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS — Clean 3-column hairline strip */}
        <section className="border-y border-[rgba(238,240,245,0.08)] bg-[#07080d] py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-xl font-medium tracking-[-0.015em] text-[#eef0f5]">
              How it works
            </h2>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
              {[
                {
                  num: "01",
                  title: "Choose a diamond pack",
                  body: "Pick your Free Fire pack and enter your Player ID, name, and WhatsApp number.",
                },
                {
                  num: "02",
                  title: "Pay via Fonepay QR",
                  body: "Scan the QR using eSewa, Khalti, or mobile banking and copy your transaction reference.",
                },
                {
                  num: "03",
                  title: "Submit receipt and track",
                  body: "Upload your payment screenshot to get an Order ID and follow status from pending to completed.",
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="border-t border-[rgba(238,240,245,0.08)] pt-4"
                >
                  <span className="font-mono text-xs text-[#60a5fa] tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="mt-2 text-base font-medium text-[#eef0f5]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#a3a9b8]">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ORDER TRACKER */}
        <OrderTracker
          externalOrderId={trackedOrderId}
          onSelectOrderId={setTrackedOrderId}
        />

        {/* RECENT ORDERS FEED */}
        <section id="recent-orders" className="scroll-mt-20 pb-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="overflow-hidden rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141c]">
              <div className="flex items-center justify-between gap-4 border-b border-[rgba(238,240,245,0.08)] px-5 py-4 sm:px-6">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-[#4cc38a]" />
                  <h2 className="text-base font-medium text-[#eef0f5]">
                    Recent orders
                  </h2>
                </div>
                <span className="text-xs text-[#7a8296]">
                  Select a row to track
                </span>
              </div>

              <div className="divide-y divide-[rgba(238,240,245,0.06)]">
                {orders.slice(0, 6).map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => {
                      setTrackedOrderId(order.id);
                      document
                        .getElementById("track")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 sm:px-6 text-left transition-colors duration-150 hover:bg-[#1a1e28]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#eef0f5] truncate">
                          {maskCustomerName(order.customerName)}
                        </span>
                        <span className="font-mono text-xs text-[#7a8296] tabular-nums">
                          {order.id}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#a3a9b8]">
                        {order.packageName} ·{" "}
                        <span className="font-mono tabular-nums">
                          {formatNpr(order.amountNpr)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:inline font-mono text-xs text-[#7a8296]">
                        {formatRelativeTime(order.updatedAt, nowMs)}
                      </span>
                      <StatusBadge status={order.status} compact />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SUPPORT CHANNELS */}
        <section id="support" className="scroll-mt-20 pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141c] p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-xl font-medium tracking-[-0.015em] text-[#eef0f5]">
                    Support
                  </h2>
                  <p className="mt-1 text-sm text-[#a3a9b8]">
                    Reach our team for payment verification or order help.
                  </p>
                </div>
                <p className="font-mono text-xs text-[#7a8296]">
                  {settings.supportHours}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4 transition-colors duration-150 hover:border-[rgba(238,240,245,0.18)]"
                >
                  <WhatsappLogoIcon size={18} className="text-[#a3a9b8] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#eef0f5]">
                      WhatsApp
                    </p>
                    <p className="font-mono text-xs text-[#7a8296] truncate tabular-nums">
                      {settings.whatsappNumber}
                    </p>
                  </div>
                </a>

                <a
                  href={phoneHref}
                  className="flex items-center gap-3 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4 transition-colors duration-150 hover:border-[rgba(238,240,245,0.18)]"
                >
                  <PhoneIcon size={18} className="text-[#a3a9b8] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#eef0f5]">Phone</p>
                    <p className="font-mono text-xs text-[#7a8296] truncate tabular-nums">
                      {settings.phoneNumber}
                    </p>
                  </div>
                </a>

                <a
                  href={`https://t.me/${settings.telegramHandle.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4 transition-colors duration-150 hover:border-[rgba(238,240,245,0.18)]"
                >
                  <TelegramLogoIcon size={18} className="text-[#a3a9b8] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#eef0f5]">
                      Telegram
                    </p>
                    <p className="text-xs text-[#7a8296] truncate">
                      {settings.telegramHandle}
                    </p>
                  </div>
                </a>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4">
                  <span className="text-sm font-medium text-[#eef0f5]">
                    Social
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={settings.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Facebook"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]"
                    >
                      <FacebookLogoIcon size={16} />
                    </a>
                    <a
                      href={settings.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="YouTube"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]"
                    >
                      <YoutubeLogoIcon size={16} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER (no Admin link exposed) */}
      <footer className="border-t border-[rgba(238,240,245,0.08)] bg-[#07080d] py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 text-xs text-[#7a8296]">
          <div className="flex items-center gap-2 text-[#a3a9b8]">
            <DiamondIcon size={15} className="text-[#2563eb]" weight="fill" />
            <span className="font-medium text-[#eef0f5]">KM TopUp Nepal</span>
            <span>·</span>
            <span>{settings.supportHours}</span>
          </div>
          <p>
            © {nowMs ? new Date(nowMs).getFullYear() : 2026} KM TopUp Nepal.
            Manual Fonepay verification.
          </p>
        </div>
      </footer>

      {/* Floating Dev Shortcut (left, dev-only) & Need Help Phone/WhatsApp (right) */}
      <FloatingWidgets />

      {/* Order Checkout Modal */}
      {selectedPackage && (
        <OrderModal
          key={selectedPackage.id}
          selectedPackage={selectedPackage}
          onClose={() => setSelectedPackage(null)}
          onOrderCreated={handleOrderCreated}
        />
      )}
    </div>
  );
}
