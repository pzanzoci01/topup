"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowSquareOutIcon,
  CheckCircleIcon,
  CopyIcon,
  CrownIcon,
  DiamondIcon,
  DownloadSimpleIcon,
  ImageIcon,
  LightningIcon,
  MinusIcon,
  PlusIcon,
  SparkleIcon,
  UploadSimpleIcon,
  WhatsappLogoIcon,
  XIcon,
} from "@phosphor-icons/react";
import { toast } from "@heroui/react";
import { CircleCheckFill } from "@gravity-ui/icons";
import { useStore } from "@/components/StoreProvider";
import { StatusBadge } from "@/components/StatusBadge";
import {
  convertImageToJpeg,
  resolveCmsMediaUrl,
  sendOrderScreenshotToGmail,
} from "@/lib/githubCms";
import {
  resolveCategoryCoverImage,
  resolveCheckoutFieldConfig,
  sortCategoriesForDisplay,
} from "@/lib/promotions";
import { formatNpr, generateOrderId } from "@/lib/storage";
import type { Order, TopUpPackage } from "@/lib/types";

interface OrderModalProps {
  selectedPackage: TopUpPackage;
  initialShowPriceList?: boolean;
  onClose: () => void;
  onOrderCreated: (order: Order) => void;
}

function PackageTileIcon({ pkg }: { pkg: TopUpPackage }) {
  const lower = `${pkg.category} ${pkg.name}`.toLowerCase();
  if (
    lower.includes("pass") ||
    lower.includes("member") ||
    lower.includes("weekly") ||
    lower.includes("monthly") ||
    lower.includes("vip")
  ) {
    return (
      <CrownIcon
        size={14}
        weight="fill"
        className="shrink-0 text-[var(--price-accent)]"
      />
    );
  }
  if (
    lower.includes("sub") ||
    lower.includes("netflix") ||
    lower.includes("spotify") ||
    lower.includes("gemini") ||
    lower.includes("pro") ||
    lower.includes("youtube")
  ) {
    return (
      <SparkleIcon
        size={14}
        weight="fill"
        className="shrink-0 text-[var(--accent-ink)]"
      />
    );
  }
  return (
    <DiamondIcon
      size={14}
      weight="fill"
      className="shrink-0 text-[#38bdf8]"
    />
  );
}

export function OrderModal({
  selectedPackage,
  initialShowPriceList = false,
  onClose,
  onOrderCreated,
}: OrderModalProps) {
  const {
    packages,
    categories,
    orders,
    settings,
    placeOrder,
    setOrderGmailDelivery,
  } = useStore();

  const [activePackage, setActivePackage] =
    useState<TopUpPackage>(selectedPackage);
  const [quantity, setQuantity] = useState(1);
  const [showPackagePicker, setShowPackagePicker] = useState(
    Boolean(initialShowPriceList)
  );
  const [playerUid, setPlayerUid] = useState("");
  const [playerIgn, setPlayerIgn] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  // Kept only in React memory for preview & silent upload — never stored on the site
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [processingImg, setProcessingImg] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderFallback, setCreatedOrderFallback] =
    useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const inStockPackages = useMemo(
    () => packages.filter((p) => p.inStock),
    [packages]
  );

  const categoriesWithStock = useMemo(
    () =>
      sortCategoriesForDisplay(categories).filter((c) =>
        inStockPackages.some((p) => p.category === c.id)
      ),
    [categories, inStockPackages]
  );

  const categoryPackages = useMemo(() => {
    const sameCat = inStockPackages.filter(
      (p) => p.category === activePackage.category
    );
    return sameCat.length > 0 ? sameCat : inStockPackages;
  }, [inStockPackages, activePackage.category]);

  const activeCategory = categories.find(
    (c) => c.id === activePackage.category
  );

  const bannerCoverImage = useMemo(
    () =>
      initialShowPriceList
        ? resolveCategoryCoverImage(activeCategory, categoryPackages)
        : activePackage.image,
    [initialShowPriceList, activeCategory, categoryPackages, activePackage.image]
  );

  const lowestCategoryPrice = useMemo(
    () =>
      categoryPackages.reduce(
        (min, pkg) => (pkg.priceNpr < min ? pkg.priceNpr : min),
        activePackage.priceNpr
      ),
    [categoryPackages, activePackage.priceNpr]
  );

  const fieldConfig = resolveCheckoutFieldConfig(
    activePackage.category,
    activeCategory,
    activePackage.name
  );

  const createdOrder: Order | null = createdOrderId
    ? orders.find((o) => o.id === createdOrderId) || createdOrderFallback
    : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrors((prev) => ({
        ...prev,
        screenshot: "Upload an image file (JPG, PNG, or WebP).",
      }));
      return;
    }
    setProcessingImg(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.screenshot;
      return next;
    });
    try {
      const jpg = await convertImageToJpeg(file, 1280, 0.86);
      setScreenshotFile(jpg.file);
      setScreenshotPreview(jpg.dataUrl);
    } catch {
      setErrors((prev) => ({
        ...prev,
        screenshot: "Could not read screenshot. Try another image.",
      }));
    } finally {
      setProcessingImg(false);
    }
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    const trimmedPrimary = fieldConfig.primaryNumericOnly
      ? playerUid.replace(/\s+/g, "")
      : playerUid.trim();

    if (fieldConfig.primaryNumericOnly) {
      const pattern = new RegExp(
        `^\\d{${fieldConfig.primaryMinLen},${fieldConfig.primaryMaxLen}}$`
      );
      if (!trimmedPrimary || !pattern.test(trimmedPrimary)) {
        next.playerUid = fieldConfig.primaryErrorMsg;
      }
    } else if (
      trimmedPrimary.length < fieldConfig.primaryMinLen ||
      trimmedPrimary.length > fieldConfig.primaryMaxLen
    ) {
      next.playerUid = fieldConfig.primaryErrorMsg;
    }

    if (fieldConfig.secondaryRequired && !playerIgn.trim()) {
      next.playerIgn =
        fieldConfig.secondaryErrorMsg || `Enter ${fieldConfig.secondaryLabel}.`;
    }

    if (customerName.trim().length < 2) {
      next.customerName = "Enter your full name.";
    }
    const phoneDigits = whatsapp.replace(/[^\d+]/g, "");
    if (phoneDigits.length < 7) {
      next.whatsapp = "Enter a valid WhatsApp or phone number.";
    }
    if (transactionRef.trim().length < 4) {
      next.transactionRef = "Enter the Fonepay transaction reference number.";
    }
    if (!screenshotFile) {
      next.screenshot = "Attach your payment screenshot for verification.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !screenshotFile) return;

    const orderId = generateOrderId();
    const cleanedPrimary = fieldConfig.primaryNumericOnly
      ? playerUid.replace(/\s+/g, "")
      : playerUid.trim();
    const cleanedSecondary = playerIgn.trim();
    const formattedIdentifier =
      fieldConfig.preset === "mlbb" && cleanedSecondary
        ? `${cleanedPrimary} (Zone ${cleanedSecondary})`
        : cleanedPrimary;

    const fileToSend = screenshotFile;
    const pkgSnapshot = activePackage;
    const qtySnapshot = Math.max(1, Math.min(99, quantity));
    const totalNprSnapshot = pkgSnapshot.priceNpr * qtySnapshot;
    const recipientSnapshot = settings.orderGmail;
    const ccSnapshot = settings.optionalEmails;
    const customerSnapshot = customerName.trim();
    const whatsappSnapshot = whatsapp.trim();
    const txRefSnapshot = transactionRef.trim();
    const idLabelSnapshot = fieldConfig.primaryLabel;
    const secondaryLabelSnapshot = fieldConfig.secondaryLabel.replace(
      /\s*\(optional\)$/i,
      ""
    );

    const { order } = placeOrder({
      orderId,
      pkg: pkgSnapshot,
      quantity: qtySnapshot,
      playerUid: formattedIdentifier,
      playerIgn: cleanedSecondary || undefined,
      identifierLabel: idLabelSnapshot,
      customerName: customerSnapshot,
      whatsapp: whatsappSnapshot,
      transactionRef: txRefSnapshot,
      screenshotFileName: fileToSend.name,
      gmailDeliveryStatus: "sending",
      gmailRecipient: recipientSnapshot || undefined,
    });

    setScreenshotFile(null);
    setScreenshotPreview("");
    setCreatedOrderId(order.id);
    setCreatedOrderFallback(order);
    onOrderCreated(order);

    toast.success(`Order ${order.id} placed`, {
      description: "Save your tracking number to follow status updates.",
      indicator: <CircleCheckFill className="h-4 w-4 text-[#4cc38a]" />,
    });

    // Silent background submission
    void sendOrderScreenshotToGmail({
      recipientGmail: recipientSnapshot,
      optionalEmails: ccSnapshot,
      orderId: order.id,
      packageName: pkgSnapshot.name,
      quantity: qtySnapshot,
      amountNpr: totalNprSnapshot,
      playerUid: formattedIdentifier,
      playerIgn: cleanedSecondary || undefined,
      identifierLabel: idLabelSnapshot,
      secondaryLabel: secondaryLabelSnapshot,
      customerName: customerSnapshot,
      whatsapp: whatsappSnapshot,
      transactionRef: txRefSnapshot,
      screenshotFile: fileToSend,
    }).then((gmailResult) => {
      setOrderGmailDelivery(order.id, gmailResult.status);
    });
  };

  const copyOrderId = async () => {
    if (!createdOrder) return;
    try {
      await navigator.clipboard.writeText(createdOrder.id);
      setCopiedId(true);
      toast.success("Tracking number copied", {
        description: createdOrder.id,
      });
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const totalNpr = activePackage.priceNpr * quantity;

  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, "");
  const whatsappHref = createdOrder
    ? `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
        `Hi ${settings.brandName}, I placed order ${createdOrder.id} for ${createdOrder.packageName} (${createdOrder.playerUid}, Ref: ${createdOrder.transactionRef}).`
      )}`
    : `https://wa.me/${whatsappClean}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:p-4 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl rounded-t-2xl sm:rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-2xl shadow-black/60 overflow-hidden max-h-[94dvh] flex flex-col">
        {/* Top Game / Category Hero Banner */}
        <div className="relative shrink-0 overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-deep)] px-5 py-4 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveCmsMediaUrl(bannerCoverImage)}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 blur-md scale-110"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, var(--bg-deep) 20%, color-mix(in srgb, var(--bg-deep) 72%, transparent) 100%)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveCmsMediaUrl(bannerCoverImage)}
                alt={
                  initialShowPriceList
                    ? activeCategory?.name || activePackage.name
                    : activePackage.name
                }
                className="h-12 w-12 shrink-0 rounded-xl object-cover border border-[var(--border-strong)] bg-[var(--bg-card)]"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--price-accent)] truncate">
                  {initialShowPriceList
                    ? settings.brandName
                    : activeCategory?.name || settings.brandName}
                </p>
                <h2
                  id="order-modal-title"
                  className="text-base sm:text-lg font-semibold text-[var(--text-primary)] truncate"
                >
                  {createdOrder
                    ? "Order received"
                    : initialShowPriceList
                      ? activeCategory?.name || activePackage.name
                      : activePackage.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-2 py-0.5">
                    <LightningIcon
                      size={11}
                      weight="fill"
                      className="text-[var(--price-accent)]"
                    />
                    {activePackage.deliveryTime}
                  </span>
                  {initialShowPriceList && categoryPackages.length > 1 && (
                    <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-2 py-0.5 tabular-nums">
                      {categoryPackages.length} packages · From{" "}
                      {formatNpr(lowestCategoryPrice)}
                    </span>
                  )}
                  <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-2 py-0.5 font-mono text-[var(--price-accent)] tabular-nums">
                    {formatNpr(totalNpr)}
                    {quantity > 1 ? ` (×${quantity})` : ""}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)]/90 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <XIcon size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
          {createdOrder ? (
            <div className="mx-auto max-w-lg py-4 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#4cc38a]/15 text-[#4cc38a]">
                <CheckCircleIcon size={26} weight="fill" />
              </div>
              <h3 className="text-xl font-medium text-[var(--text-primary)]">
                Order submitted
              </h3>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Your order has been received for verification. Save your
                tracking number below to check live status anytime.
              </p>

              <div className="mt-6 theme-inner border border-[var(--border-strong)] bg-[var(--bg-page)] p-5">
                <p className="text-xs text-[var(--text-muted)]">
                  Tracking Number (Order ID)
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                  <span className="font-mono text-2xl font-semibold text-[var(--price-accent)] tabular-nums">
                    {createdOrder.id}
                  </span>
                  <button
                    type="button"
                    onClick={copyOrderId}
                    className="inline-flex items-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                  >
                    <CopyIcon size={14} />
                    {copiedId ? "Copied" : "Copy"}
                  </button>
                </div>
                <div className="mt-3 flex justify-center">
                  <StatusBadge status={createdOrder.status} />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 text-left text-xs">
                <div>
                  <span className="text-[var(--text-muted)]">Product</span>
                  <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                    {createdOrder.packageName}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Amount</span>
                  <p className="mt-0.5 font-mono font-semibold text-[var(--price-accent)] tabular-nums">
                    {formatNpr(createdOrder.amountNpr)}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">
                    {createdOrder.identifierLabel || fieldConfig.primaryLabel}
                  </span>
                  <p className="mt-0.5 font-mono font-medium text-[var(--accent-ink)] break-all">
                    {createdOrder.playerUid}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">
                    Transaction ref
                  </span>
                  <p className="mt-0.5 font-mono font-medium text-[var(--text-primary)] truncate">
                    {createdOrder.transactionRef}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    document
                      .getElementById("track")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="w-full sm:w-auto inline-flex h-10 items-center justify-center theme-control bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] transition-opacity hover:opacity-90"
                >
                  Track order
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex h-10 items-center justify-center gap-2 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[#4cc38a]/60"
                >
                  <WhatsappLogoIcon
                    size={16}
                    weight="fill"
                    className="text-[#4cc38a]"
                  />
                  Message on WhatsApp
                  <ArrowSquareOutIcon
                    size={14}
                    className="text-[var(--text-muted)]"
                  />
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* FULL GAME PRICE LIST (when opened by clicking a Game Card) */}
              {initialShowPriceList ? (
                <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-bold text-[#070a12]">
                        1
                      </span>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        Select Package
                      </h3>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {categoryPackages.length}{" "}
                      {categoryPackages.length === 1 ? "option" : "options"} · NPR
                    </span>
                  </div>

                  {/* Quick Game Switcher so customers can compare different games' price lists */}
                  {categoriesWithStock.length > 1 && (
                    <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {categoriesWithStock.map((cat) => {
                        const isCatActive = cat.id === activePackage.category;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              const firstInCat = inStockPackages.find(
                                (p) => p.category === cat.id
                              );
                              if (firstInCat) {
                                setActivePackage(firstInCat);
                                setQuantity(1);
                              }
                            }}
                            className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              isCatActive
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                                : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {cat.name}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Selectable Price List Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {categoryPackages.map((pkg) => {
                      const selected = pkg.id === activePackage.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setActivePackage(pkg)}
                          className={`relative flex flex-col items-center justify-center gap-1 theme-inner border px-3 py-3 text-center transition-all active:scale-[0.98] ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--accent)]/12 ring-1 ring-[var(--accent)]/40"
                              : "border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          {selected && (
                            <CheckCircleIcon
                              size={14}
                              weight="fill"
                              className="absolute right-2 top-2 text-[var(--accent)]"
                            />
                          )}
                          <div className="flex items-center justify-center gap-1.5 max-w-full px-3">
                            <PackageTileIcon pkg={pkg} />
                            <span className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)] leading-tight line-clamp-2">
                              {pkg.name}
                            </span>
                          </div>
                          <span className="font-mono text-xs sm:text-sm font-bold text-[var(--price-accent)] tabular-nums">
                            {formatNpr(pkg.priceNpr)}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {pkg.deliveryTime}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Package + Quantity Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <PackageTileIcon pkg={activePackage} />
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {activePackage.name}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="font-mono font-semibold text-[var(--price-accent)] tabular-nums shrink-0">
                        {formatNpr(totalNpr)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Qty
                      </span>
                      <div className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity((q) => Math.max(1, q - 1))
                          }
                          disabled={quantity <= 1}
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
                        >
                          <MinusIcon size={12} weight="bold" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          aria-label="Quantity"
                          value={quantity}
                          onChange={(e) => {
                            const parsed = Number.parseInt(e.target.value, 10);
                            if (Number.isFinite(parsed)) {
                              setQuantity(Math.max(1, Math.min(99, parsed)));
                            } else if (e.target.value === "") {
                              setQuantity(1);
                            }
                          }}
                          className="h-7 w-9 bg-transparent text-center font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity((q) => Math.min(99, q + 1))
                          }
                          disabled={quantity >= 99}
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
                        >
                          <PlusIcon size={12} weight="bold" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Compact Selected Product + Quantity Stepper Row (when opened from a specific product) */
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <PackageTileIcon pkg={activePackage} />
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {activePackage.name}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="font-mono font-semibold text-[var(--price-accent)] tabular-nums shrink-0">
                        {formatNpr(activePackage.priceNpr)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Qty
                        </span>
                        <div className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setQuantity((q) => Math.max(1, q - 1))
                            }
                            disabled={quantity <= 1}
                            aria-label="Decrease quantity"
                            className="flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
                          >
                            <MinusIcon size={12} weight="bold" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={99}
                            aria-label="Quantity"
                            value={quantity}
                            onChange={(e) => {
                              const parsed = Number.parseInt(
                                e.target.value,
                                10
                              );
                              if (Number.isFinite(parsed)) {
                                setQuantity(Math.max(1, Math.min(99, parsed)));
                              } else if (e.target.value === "") {
                                setQuantity(1);
                              }
                            }}
                            className="h-7 w-9 bg-transparent text-center font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setQuantity((q) => Math.min(99, q + 1))
                            }
                            disabled={quantity >= 99}
                            aria-label="Increase quantity"
                            className="flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-40"
                          >
                            <PlusIcon size={12} weight="bold" />
                          </button>
                        </div>
                      </div>

                      {categoryPackages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setShowPackagePicker((v) => !v)}
                          className="font-medium text-[var(--accent-ink)] hover:underline"
                        >
                          {showPackagePicker ? "Done" : "Change"}
                        </button>
                      )}
                    </div>
                  </div>

                  {showPackagePicker && categoryPackages.length > 1 && (
                    <div className="theme-inner border border-[var(--border-strong)] bg-[var(--bg-page)] p-3.5 space-y-3">
                      {categoriesWithStock.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {categoriesWithStock.map((cat) => {
                            const isCatActive =
                              cat.id === activePackage.category;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => {
                                  const firstInCat = inStockPackages.find(
                                    (p) => p.category === cat.id
                                  );
                                  if (firstInCat) setActivePackage(firstInCat);
                                }}
                                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                  isCatActive
                                    ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                                    : "border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                }`}
                              >
                                {cat.name}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {categoryPackages.map((pkg) => {
                          const selected = pkg.id === activePackage.id;
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => {
                                setActivePackage(pkg);
                                setShowPackagePicker(false);
                              }}
                              className={`flex flex-col items-center justify-center gap-0.5 theme-inner border px-2.5 py-2.5 text-center transition-all ${
                                selected
                                  ? "border-[var(--accent)] bg-[var(--accent)]/12 ring-1 ring-[var(--accent)]/40"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
                              }`}
                            >
                              <div className="flex items-center justify-center gap-1.5 max-w-full">
                                <PackageTileIcon pkg={pkg} />
                                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                  {pkg.name}
                                </span>
                              </div>
                              <span className="font-mono text-xs font-semibold text-[var(--price-accent)] tabular-nums">
                                {formatNpr(pkg.priceNpr)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP: DYNAMIC ACCOUNT / GAME INFO */}
              <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-bold text-[#070a12]">
                    {initialShowPriceList ? "2" : "1"}
                  </span>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {fieldConfig.formHeading}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="account-primary-id"
                      className="text-xs text-[var(--text-secondary)]"
                    >
                      {fieldConfig.primaryLabel} *
                    </label>
                    <input
                      id="account-primary-id"
                      type="text"
                      inputMode={fieldConfig.primaryInputMode}
                      value={playerUid}
                      onChange={(e) => setPlayerUid(e.target.value)}
                      placeholder={fieldConfig.primaryPlaceholder}
                      className={`w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none ${
                        fieldConfig.primaryNumericOnly ? "font-mono" : ""
                      }`}
                    />
                    {fieldConfig.primaryHelper && !errors.playerUid && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {fieldConfig.primaryHelper}
                      </p>
                    )}
                    {errors.playerUid && (
                      <p className="text-xs text-[#e5484d]">
                        {errors.playerUid}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="account-secondary-id"
                      className="text-xs text-[var(--text-secondary)]"
                    >
                      {fieldConfig.secondaryLabel}
                      {fieldConfig.secondaryRequired ? " *" : ""}
                    </label>
                    <input
                      id="account-secondary-id"
                      type="text"
                      value={playerIgn}
                      onChange={(e) => setPlayerIgn(e.target.value)}
                      placeholder={fieldConfig.secondaryPlaceholder}
                      className="w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    {errors.playerIgn && (
                      <p className="text-xs text-[#e5484d]">
                        {errors.playerIgn}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="customer-name"
                      className="text-xs text-[var(--text-secondary)]"
                    >
                      Full name *
                    </label>
                    <input
                      id="customer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Rohan Gurung"
                      className="w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    {errors.customerName && (
                      <p className="text-xs text-[#e5484d]">
                        {errors.customerName}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="customer-whatsapp"
                      className="text-xs text-[var(--text-secondary)]"
                    >
                      WhatsApp number *
                    </label>
                    <input
                      id="customer-whatsapp"
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="000-0000"
                      className="w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    {errors.whatsapp && (
                      <p className="text-xs text-[#e5484d]">
                        {errors.whatsapp}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* STEP: FONEPAY QR & RECEIPT */}
              <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-bold text-[#070a12]">
                      {initialShowPriceList ? "3" : "2"}
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Pay via Fonepay QR &amp; upload receipt
                    </h3>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[var(--price-accent)] tabular-nums">
                    Total: {formatNpr(totalNpr)}
                    {quantity > 1 ? ` (${quantity} × ${formatNpr(activePackage.priceNpr)})` : ""}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left: QR Code */}
                  <div className="lg:col-span-5 flex flex-col items-center theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
                    <div className="w-full flex items-center justify-between mb-2.5">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        {settings.fonepayMerchantName}
                      </span>
                      <a
                        href={resolveCmsMediaUrl(settings.fonepayQrUrl)}
                        download="km-topup-fonepay-qr.webp"
                        className="inline-flex items-center gap-1 text-xs text-[var(--accent-ink)] hover:underline"
                      >
                        <DownloadSimpleIcon size={13} />
                        Save QR
                      </a>
                    </div>
                    <div className="rounded-lg bg-white p-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveCmsMediaUrl(settings.fonepayQrUrl)}
                        alt={`${settings.brandName} Fonepay QR code`}
                        className="h-44 w-44 object-contain"
                      />
                    </div>
                    <p className="mt-2.5 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {settings.fonepayMerchantHint}
                    </p>
                  </div>

                  {/* Right: Transaction Ref + Screenshot + Submit */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="tx-ref"
                        className="text-xs text-[var(--text-secondary)]"
                      >
                        Transaction reference number *
                      </label>
                      <input
                        id="tx-ref"
                        type="text"
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder="FPN-88492014"
                        className="w-full h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      {errors.transactionRef && (
                        <p className="text-xs text-[#e5484d]">
                          {errors.transactionRef}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="payment-screenshot"
                        className="text-xs text-[var(--text-secondary)]"
                      >
                        Payment screenshot *
                      </label>
                      <input
                        ref={fileInputRef}
                        id="payment-screenshot"
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileChange(e.target.files?.[0])}
                        className="sr-only"
                      />

                      {screenshotPreview && screenshotFile ? (
                        <div className="flex items-center gap-3.5 theme-inner border border-[var(--border-strong)] bg-[var(--bg-raised)] p-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={screenshotPreview}
                            alt="Attached payment receipt"
                            className="h-14 w-14 rounded-lg object-cover border border-[var(--border-hairline)] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                              {screenshotFile.name}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#4cc38a]">
                              <CheckCircleIcon size={13} weight="fill" />
                              Receipt attached ·{" "}
                              {Math.max(
                                1,
                                Math.round(screenshotFile.size / 1024)
                              )}{" "}
                              KB
                            </p>
                            <div className="mt-1.5 flex gap-2">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setScreenshotFile(null);
                                  setScreenshotPreview("");
                                }}
                                className="rounded border border-[#e5484d]/30 px-2 py-0.5 text-[11px] text-[#e5484d]"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={processingImg}
                          className="flex flex-col items-center justify-center gap-1.5 theme-inner border border-dashed border-[var(--border-strong)] bg-[var(--bg-raised)]/60 px-4 py-4 text-center transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-raised)]"
                        >
                          {processingImg ? (
                            <ImageIcon
                              size={18}
                              className="text-[var(--text-secondary)]"
                            />
                          ) : (
                            <UploadSimpleIcon
                              size={18}
                              className="text-[var(--text-secondary)]"
                            />
                          )}
                          <div>
                            <p className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">
                              {processingImg
                                ? "Processing screenshot..."
                                : "Attach payment screenshot"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                              Upload a clear screenshot of your Fonepay payment
                              receipt
                            </p>
                          </div>
                        </button>
                      )}
                      {errors.screenshot && (
                        <p className="text-xs text-[#e5484d]">
                          {errors.screenshot}
                        </p>
                      )}
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <WhatsappLogoIcon
                          size={14}
                          weight="fill"
                          className="text-[#4cc38a] shrink-0"
                        />
                        <span>
                          You can also share the screenshot on WhatsApp at
                        </span>
                        <a
                          href={`https://wa.me/${whatsappClean}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-medium text-[#4cc38a] hover:underline tabular-nums"
                        >
                          {settings.whatsappNumber}
                        </a>
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={processingImg}
                      className="w-full h-11 inline-flex items-center justify-center gap-2 theme-control bg-[var(--accent)] px-5 text-sm font-semibold text-[#070a12] transition-opacity hover:opacity-90 disabled:opacity-60 active:scale-[0.99]"
                    >
                      Submit order · {formatNpr(totalNpr)}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
