import type {
  ProductCategory,
  PublicStoreConfig,
  TopUpPackage,
} from "./types";

/**
 * Resolves CMS-uploaded image paths (/images/products/... and /images/fonepay-qr.*)
 * through /api/cms/media so newly uploaded images display immediately from GitHub
 * (even on private repos or before a host rebuild finishes).
 */
export function resolveCmsMediaUrl(src: string | undefined | null): string {
  if (!src) return "/images/freefire-diamonds/100-diamonds.webp";
  if (
    src.startsWith("data:") ||
    src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("/api/")
  ) {
    return src;
  }
  if (
    src.startsWith("/images/products/") ||
    src.startsWith("/images/fonepay-qr.")
  ) {
    return `/api/cms/media?path=${encodeURIComponent(src)}`;
  }
  return src;
}

export interface WebPConversionResult {
  dataUrl: string;
  base64: string;
  blob: Blob;
  file: File;
  width: number;
  height: number;
}

/**
 * Converts any uploaded image file into an optimized WebP image in the browser.
 */
export function convertImageToWebP(
  file: File,
  maxDimension = 640,
  quality = 0.88
): Promise<WebPConversionResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/webp", quality);
        const base64 = dataUrl.split(",")[1] || "";

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("WebP encoding failed in this browser."));
              return;
            }
            const cleanBase =
              file.name
                .replace(/\.[^.]+$/, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "") || "image";
            const webpFile = new File([blob], `${cleanBase}.webp`, {
              type: "image/webp",
            });
            resolve({
              dataUrl,
              base64,
              blob,
              file: webpFile,
              width,
              height,
            });
          },
          "image/webp",
          quality
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Sends batched local changes to the authenticated server sync endpoint
 * (/api/cms/publish). Supports keepalive for reliable flush when closing the site.
 */
export async function syncStoreViaServerApi(
  packages: TopUpPackage[],
  categories: ProductCategory[],
  publicConfig: PublicStoreConfig,
  options?: { keepalive?: boolean }
): Promise<{
  ok: boolean;
  skipped?: boolean;
  publishedPackages?: TopUpPackage[];
  publishedCategories?: ProductCategory[];
  publishedConfig?: PublicStoreConfig;
  changedFilesCount?: number;
}> {
  const res = await fetch("/api/cms/publish", {
    method: "POST",
    credentials: "same-origin",
    keepalive: Boolean(options?.keepalive),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packages, categories, publicConfig }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(err?.error || `Sync failed (${res.status})`);
  }

  return (await res.json()) as {
    ok: boolean;
    skipped?: boolean;
    publishedPackages?: TopUpPackage[];
    publishedCategories?: ProductCategory[];
    publishedConfig?: PublicStoreConfig;
    changedFilesCount?: number;
  };
}

export interface SendOrderToGmailInput {
  recipientGmail: string;
  optionalEmails?: string;
  orderId: string;
  packageName: string;
  amountNpr: number;
  playerUid: string;
  playerIgn?: string;
  customerName: string;
  whatsapp: string;
  transactionRef: string;
  screenshotFile: File;
}

/**
 * Sends order details and payment screenshot directly to the primary Gmail plus
 * any optional CC emails via FormSubmit multipart/form-data.
 */
export async function sendOrderScreenshotToGmail(
  input: SendOrderToGmailInput
): Promise<{
  ok: boolean;
  status: "sent" | "not_configured" | "failed";
  message: string;
}> {
  const rawTarget = input.recipientGmail
    .trim()
    .replace(/^https?:\/\/formsubmit\.co\/(ajax\/)?/i, "")
    .replace(/^\/+|\/+$/g, "");
  const isFormSubmitToken = /^[a-f0-9]{16,64}$/i.test(rawTarget);
  const isEmail = rawTarget.includes("@");

  if (!rawTarget || (!isFormSubmitToken && !isEmail)) {
    return {
      ok: false,
      status: "not_configured",
      message:
        "Primary receiving email or FormSubmit token is not configured yet in /ad-min/control → QR & Email.",
    };
  }

  const formData = new FormData();
  formData.append(
    "_subject",
    `New KM TOPUP Order ${input.orderId} — ${input.packageName}`
  );
  formData.append("_template", "table");
  formData.append("_captcha", "false");

  // Forward copies to optional CC email addresses when configured
  const ccList = (input.optionalEmails || "")
    .split(/[,\n;]+/)
    .map((e) => e.trim())
    .filter(
      (e) =>
        e.includes("@") &&
        (!isEmail || e.toLowerCase() !== rawTarget.toLowerCase())
    );
  if (ccList.length > 0) {
    formData.append("_cc", ccList.join(","));
  }

  formData.append("Order ID", input.orderId);
  formData.append("Product", input.packageName);
  formData.append(
    "Amount (NPR)",
    `NPR ${input.amountNpr.toLocaleString("en-NP")}`
  );
  formData.append("Player ID", input.playerUid);
  if (input.playerIgn) {
    formData.append("In-Game Name", input.playerIgn);
  }
  formData.append("Customer Name", input.customerName);
  formData.append("WhatsApp / Phone", input.whatsapp);
  formData.append("Transaction Ref", input.transactionRef);
  formData.append("attachment", input.screenshotFile, input.screenshotFile.name);

  try {
    const res = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(rawTarget)}`,
      {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
        },
      }
    );

    const data = (await res.json().catch(() => null)) as {
      success?: string | boolean;
      message?: string;
    } | null;

    if (res.ok && (data?.success === "true" || data?.success === true)) {
      return {
        ok: true,
        status: "sent",
        message: "Order details and payment screenshot sent to email.",
      };
    }

    return {
      ok: false,
      status: "failed",
      message:
        data?.message ||
        "Email delivery failed. Verify your Gmail was activated on FormSubmit.",
    };
  } catch {
    return {
      ok: false,
      status: "failed",
      message: "Network error while sending payment screenshot to email.",
    };
  }
}
