"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowSquareOutIcon,
  CheckCircleIcon,
  CopyIcon,
  DownloadSimpleIcon,
  EnvelopeSimpleIcon,
  ImageIcon,
  SpinnerGapIcon,
  UploadSimpleIcon,
  WhatsappLogoIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useStore } from "@/components/StoreProvider";
import { StatusBadge } from "@/components/StatusBadge";
import {
  convertImageToWebP,
  resolveCmsMediaUrl,
  sendOrderScreenshotToGmail,
} from "@/lib/githubCms";
import { formatNpr, generateOrderId } from "@/lib/storage";
import type { Order, TopUpPackage } from "@/lib/types";

interface OrderModalProps {
  selectedPackage: TopUpPackage;
  onClose: () => void;
  onOrderCreated: (order: Order) => void;
}

export function OrderModal({
  selectedPackage,
  onClose,
  onOrderCreated,
}: OrderModalProps) {
  const { packages, settings, placeOrder } = useStore();
  const [activePackage, setActivePackage] =
    useState<TopUpPackage>(selectedPackage);
  const [playerUid, setPlayerUid] = useState("");
  const [playerIgn, setPlayerIgn] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  // Kept only in React memory for preview & Gmail upload — never saved to the site/localStorage
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [processingImg, setProcessingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitNotice, setSubmitNotice] = useState("");
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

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
      const webp = await convertImageToWebP(file, 1200, 0.84);
      setScreenshotFile(webp.file);
      setScreenshotPreview(webp.dataUrl);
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
    const uidDigits = playerUid.replace(/\s+/g, "");
    if (!uidDigits || !/^\d{6,15}$/.test(uidDigits)) {
      next.playerUid = "Enter a valid Free Fire Player ID (6 to 15 digits).";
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
      next.screenshot = "Attach your payment screenshot to send to Gmail.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitNotice("");
    if (!validate() || !screenshotFile) return;

    setSubmitting(true);
    const orderId = generateOrderId();

    const gmailResult = await sendOrderScreenshotToGmail({
      recipientGmail: settings.orderGmail,
      optionalEmails: settings.optionalEmails,
      orderId,
      packageName: activePackage.name,
      amountNpr: activePackage.priceNpr,
      playerUid: playerUid.replace(/\s+/g, ""),
      playerIgn: playerIgn.trim() || undefined,
      customerName: customerName.trim(),
      whatsapp: whatsapp.trim(),
      transactionRef: transactionRef.trim(),
      screenshotFile,
    });

    const { order } = placeOrder({
      orderId,
      pkg: activePackage,
      playerUid: playerUid.replace(/\s+/g, ""),
      playerIgn,
      customerName,
      whatsapp,
      transactionRef,
      screenshotFileName: screenshotFile.name,
      gmailDeliveryStatus: gmailResult.status,
      gmailRecipient: settings.orderGmail || undefined,
    });

    // Clear screenshot from memory immediately after Gmail dispatch
    setScreenshotFile(null);
    setScreenshotPreview("");
    setSubmitting(false);

    if (!gmailResult.ok) {
      setSubmitNotice(gmailResult.message);
    }

    setCreatedOrder(order);
    onOrderCreated(order);
  };

  const copyOrderId = async () => {
    if (!createdOrder) return;
    try {
      await navigator.clipboard.writeText(createdOrder.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, "");
  const whatsappHref = createdOrder
    ? `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
        `Hi ${settings.brandName}, I placed order ${createdOrder.id} for ${createdOrder.packageName} (UID: ${createdOrder.playerUid}, Ref: ${createdOrder.transactionRef}).`
      )}`
    : `https://wa.me/${whatsappClean}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="relative my-auto w-full max-w-4xl rounded-2xl border border-[rgba(238,240,245,0.12)] bg-[#11141c] shadow-2xl shadow-black/60 overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(238,240,245,0.08)] bg-[#0b0d14] px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src={resolveCmsMediaUrl(activePackage.image)}
              alt={activePackage.name}
              className="h-9 w-9 rounded-lg object-cover border border-[rgba(238,240,245,0.1)]"
            />
            <div>
              <h2
                id="order-modal-title"
                className="text-base font-medium text-[#eef0f5]"
              >
                {createdOrder ? "Order received" : activePackage.name}
              </h2>
              <p className="text-xs text-[#7a8296]">
                {createdOrder
                  ? "Save your Order ID to track status"
                  : `${formatNpr(activePackage.priceNpr)} · Delivery ${activePackage.deliveryTime}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close checkout"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c] text-[#a3a9b8] transition-colors hover:border-[rgba(238,240,245,0.18)] hover:text-[#eef0f5]"
          >
            <XIcon size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6">
          {createdOrder ? (
            <div className="mx-auto max-w-lg py-4 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#4cc38a]/15 text-[#4cc38a]">
                <CheckCircleIcon size={26} weight="fill" />
              </div>
              <h3 className="text-xl font-medium text-[#eef0f5]">
                Order submitted
              </h3>
              <p className="mt-2 text-sm text-[#a3a9b8]">
                {createdOrder.gmailDeliveryStatus === "sent"
                  ? "Your payment screenshot was sent directly to our Gmail for manual verification."
                  : "Your order ID is ready. Send your screenshot on WhatsApp for fastest verification."}
              </p>

              {submitNotice && (
                <div className="mt-4 rounded-xl border border-[#e5a93c]/25 bg-[#e5a93c]/10 p-3 text-xs text-[#e5a93c]">
                  {submitNotice}
                </div>
              )}

              <div className="mt-6 rounded-xl border border-[rgba(238,240,245,0.1)] bg-[#0b0d14] p-5">
                <p className="text-xs text-[#7a8296]">Order ID</p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                  <span className="font-mono text-2xl font-medium text-[#60a5fa] tabular-nums">
                    {createdOrder.id}
                  </span>
                  <button
                    type="button"
                    onClick={copyOrderId}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-1.5 text-xs font-medium text-[#eef0f5] transition-colors hover:border-[#2563eb]"
                  >
                    <CopyIcon size={14} />
                    {copiedId ? "Copied" : "Copy"}
                  </button>
                </div>
                <div className="mt-3 flex justify-center">
                  <StatusBadge status={createdOrder.status} />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4 text-left text-xs">
                <div>
                  <span className="text-[#7a8296]">Package</span>
                  <p className="mt-0.5 font-medium text-[#eef0f5]">
                    {createdOrder.packageName}
                  </p>
                </div>
                <div>
                  <span className="text-[#7a8296]">Amount</span>
                  <p className="mt-0.5 font-mono font-medium text-[#eef0f5] tabular-nums">
                    {formatNpr(createdOrder.amountNpr)}
                  </p>
                </div>
                <div>
                  <span className="text-[#7a8296]">Free Fire UID</span>
                  <p className="mt-0.5 font-mono font-medium text-[#60a5fa] tabular-nums">
                    {createdOrder.playerUid}
                  </p>
                </div>
                <div>
                  <span className="text-[#7a8296]">Receipt delivery</span>
                  <p className="mt-0.5 font-medium text-[#eef0f5]">
                    {createdOrder.gmailDeliveryStatus === "sent"
                      ? "Sent to Gmail"
                      : "Pending via WhatsApp"}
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
                  className="w-full sm:w-auto inline-flex h-10 items-center justify-center rounded-lg bg-[#eef0f5] px-5 text-sm font-medium text-[#0b0d14] transition-colors hover:bg-white active:scale-[0.98]"
                >
                  Track order
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-5 text-sm font-medium text-[#eef0f5] transition-colors hover:border-[#4cc38a]/60"
                >
                  <WhatsappLogoIcon
                    size={16}
                    weight="fill"
                    className="text-[#4cc38a]"
                  />
                  Message on WhatsApp
                  <ArrowSquareOutIcon size={14} className="text-[#7a8296]" />
                </a>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
              noValidate
            >
              {/* Left: Package & Fonepay QR */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4">
                  <label
                    htmlFor="package-select"
                    className="block text-xs text-[#a3a9b8] mb-2"
                  >
                    Package
                  </label>
                  <select
                    id="package-select"
                    value={activePackage.id}
                    onChange={(e) => {
                      const found = packages.find(
                        (p) => p.id === e.target.value
                      );
                      if (found) setActivePackage(found);
                    }}
                    className="w-full rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-2 text-sm text-[#eef0f5] focus:border-[#2563eb] focus:outline-none"
                  >
                    {packages
                      .filter((p) => p.inStock)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatNpr(p.priceNpr)}
                        </option>
                      ))}
                  </select>

                  <div className="mt-3 flex items-baseline justify-between border-t border-[rgba(238,240,245,0.08)] pt-3">
                    <span className="text-xs text-[#7a8296]">Total payable</span>
                    <span className="font-mono text-lg font-medium text-[#eef0f5] tabular-nums">
                      {formatNpr(activePackage.priceNpr)}
                    </span>
                  </div>
                </div>

                {/* Fonepay QR Block */}
                <div className="rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-medium text-[#eef0f5]">
                      1. Scan Fonepay QR
                    </p>
                    <a
                      href={resolveCmsMediaUrl(settings.fonepayQrUrl)}
                      download="km-topup-fonepay-qr.webp"
                      className="inline-flex items-center gap-1 text-xs text-[#60a5fa] hover:underline"
                    >
                      <DownloadSimpleIcon size={14} />
                      Save QR
                    </a>
                  </div>

                  <div className="flex flex-col items-center rounded-lg bg-white p-3">
                    <img
                      src={resolveCmsMediaUrl(settings.fonepayQrUrl)}
                      alt={`${settings.brandName} Fonepay QR code`}
                      className="h-52 w-52 object-contain"
                    />
                    <p className="mt-2 text-xs font-medium text-[#111827]">
                      {settings.fonepayMerchantName}
                    </p>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#7a8296]">
                    {settings.fonepayMerchantHint}
                  </p>
                </div>
              </div>

              {/* Right: Customer Details & Gmail Screenshot Dispatch */}
              <div className="lg:col-span-7 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#0b0d14] p-5 space-y-4">
                <p className="text-xs font-medium text-[#eef0f5]">
                  2. Player and payment details
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ff-uid"
                      className="text-xs text-[#a3a9b8]"
                    >
                      Free Fire Player ID *
                    </label>
                    <input
                      id="ff-uid"
                      type="text"
                      inputMode="numeric"
                      value={playerUid}
                      onChange={(e) => setPlayerUid(e.target.value)}
                      placeholder="2849105732"
                      className="w-full rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-2.5 font-mono text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                    />
                    {errors.playerUid && (
                      <p className="text-xs text-[#e5484d]">
                        {errors.playerUid}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ff-ign"
                      className="text-xs text-[#a3a9b8]"
                    >
                      In-game name (optional)
                    </label>
                    <input
                      id="ff-ign"
                      type="text"
                      value={playerIgn}
                      onChange={(e) => setPlayerIgn(e.target.value)}
                      placeholder="NPxRohan"
                      className="w-full rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-2.5 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="customer-name"
                      className="text-xs text-[#a3a9b8]"
                    >
                      Full name *
                    </label>
                    <input
                      id="customer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Rohan Gurung"
                      className="w-full rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-2.5 text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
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
                      className="text-xs text-[#a3a9b8]"
                    >
                      WhatsApp number *
                    </label>
                    <input
                      id="customer-whatsapp"
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="000-0000"
                      className="w-full rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-2.5 font-mono text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
                    />
                    {errors.whatsapp && (
                      <p className="text-xs text-[#e5484d]">
                        {errors.whatsapp}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="tx-ref" className="text-xs text-[#a3a9b8]">
                    Transaction reference number *
                  </label>
                  <input
                    id="tx-ref"
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="FPN-88492014"
                    className="w-full rounded-lg border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] px-3 py-2.5 font-mono text-sm text-[#eef0f5] placeholder:text-[#7a8296] focus:border-[#2563eb] focus:outline-none"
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
                    className="text-xs text-[#a3a9b8]"
                  >
                    Payment screenshot (emailed directly to Gmail) *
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
                    <div className="flex items-center gap-4 rounded-xl border border-[rgba(238,240,245,0.12)] bg-[#1a1e28] p-3">
                      <img
                        src={screenshotPreview}
                        alt="Attached payment receipt"
                        className="h-16 w-16 rounded-lg object-cover border border-[rgba(238,240,245,0.1)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-[#eef0f5]">
                          {screenshotFile.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#4cc38a]">
                          <EnvelopeSimpleIcon size={13} />
                          Ready to email ·{" "}
                          {Math.max(1, Math.round(screenshotFile.size / 1024))}{" "}
                          KB WebP
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="rounded-md border border-[rgba(238,240,245,0.12)] px-2.5 py-1 text-xs text-[#a3a9b8] hover:text-[#eef0f5]"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setScreenshotFile(null);
                              setScreenshotPreview("");
                            }}
                            className="rounded-md border border-[#e5484d]/30 px-2.5 py-1 text-xs text-[#e5484d]"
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
                      className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[rgba(238,240,245,0.14)] bg-[#1a1e28]/60 px-4 py-5 text-center transition-colors hover:border-[#2563eb] hover:bg-[#1a1e28]"
                    >
                      {processingImg ? (
                        <ImageIcon size={20} className="text-[#a3a9b8]" />
                      ) : (
                        <UploadSimpleIcon size={20} className="text-[#a3a9b8]" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-[#eef0f5]">
                          {processingImg
                            ? "Converting screenshot to WebP..."
                            : "Attach payment screenshot"}
                        </p>
                        <p className="mt-0.5 text-xs text-[#7a8296]">
                          Sent directly to admin Gmail and not stored on the
                          site
                        </p>
                      </div>
                    </button>
                  )}
                  {errors.screenshot && (
                    <p className="text-xs text-[#e5484d]">
                      {errors.screenshot}
                    </p>
                  )}
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#a3a9b8]">
                    <WhatsappLogoIcon
                      size={14}
                      weight="fill"
                      className="text-[#4cc38a] shrink-0"
                    />
                    <span>You can also share the screenshot on WhatsApp at</span>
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

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting || processingImg}
                    className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-5 text-sm font-medium text-[#eef0f5] transition-colors duration-150 hover:bg-[#1d4ed8] disabled:opacity-60 active:scale-[0.99]"
                  >
                    {submitting ? (
                      <>
                        <SpinnerGapIcon size={16} className="animate-spin" />
                        Sending receipt to Gmail...
                      </>
                    ) : (
                      <>Submit order · {formatNpr(activePackage.priceNpr)}</>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
