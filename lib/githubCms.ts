import type { PublicStoreConfig, TopUpPackage } from "./types";

export interface WebPConversionResult {
  dataUrl: string;
  base64: string;
  blob: Blob;
  file: File;
  width: number;
  height: number;
}

/**
 * Converts any uploaded browser image file (PNG, JPG, WebP, etc.) into an
 * optimized WebP image directly in the browser using HTML5 Canvas.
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
 * Publishes packages, uploaded WebP images, and public store config via our
 * authenticated server route (/api/cms/publish). GitHub credentials stay strictly
 * in server environment variables and are never sent to the browser.
 */
export async function publishCatalogViaServerApi(
  packages: TopUpPackage[],
  publicConfig: PublicStoreConfig
): Promise<{
  publishedPackages: TopUpPackage[];
  publishedConfig: PublicStoreConfig;
  uploadedImagesCount: number;
}> {
  const res = await fetch("/api/cms/publish", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packages, publicConfig }),
  });

  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    publishedPackages?: TopUpPackage[];
    publishedConfig?: PublicStoreConfig;
    uploadedImagesCount?: number;
  } | null;

  if (!res.ok || !data?.ok || !data.publishedPackages || !data.publishedConfig) {
    throw new Error(
      data?.error || `Publish failed (${res.status}). Check server environment variables.`
    );
  }

  return {
    publishedPackages: data.publishedPackages,
    publishedConfig: data.publishedConfig,
    uploadedImagesCount: data.uploadedImagesCount || 0,
  };
}

export interface SendOrderToGmailInput {
  recipientGmail: string;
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
 * Sends order details and payment screenshot directly to the owner's Gmail via
 * FormSubmit multipart/form-data (zero database, image never stored on site).
 */
export async function sendOrderScreenshotToGmail(
  input: SendOrderToGmailInput
): Promise<{
  ok: boolean;
  status: "sent" | "not_configured" | "failed";
  message: string;
}> {
  const email = input.recipientGmail.trim();
  if (!email || !email.includes("@")) {
    return {
      ok: false,
      status: "not_configured",
      message:
        "Owner Gmail is not configured yet in /ad-min/control → QR & Gmail.",
    };
  }

  const formData = new FormData();
  formData.append(
    "_subject",
    `New KM TopUp Order ${input.orderId} — ${input.packageName}`
  );
  formData.append("_template", "table");
  formData.append("_captcha", "false");
  formData.append("Order ID", input.orderId);
  formData.append("Package", input.packageName);
  formData.append(
    "Amount (NPR)",
    `NPR ${input.amountNpr.toLocaleString("en-NP")}`
  );
  formData.append("Free Fire Player ID", input.playerUid);
  if (input.playerIgn) {
    formData.append("In-Game Name", input.playerIgn);
  }
  formData.append("Customer Name", input.customerName);
  formData.append("WhatsApp / Phone", input.whatsapp);
  formData.append("Transaction Ref", input.transactionRef);
  formData.append("attachment", input.screenshotFile, input.screenshotFile.name);

  try {
    const res = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(email)}`,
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
        message: "Order details and payment screenshot sent to Gmail.",
      };
    }

    return {
      ok: false,
      status: "failed",
      message:
        data?.message ||
        "Gmail delivery failed. Make sure the recipient Gmail was activated on FormSubmit.",
    };
  } catch {
    return {
      ok: false,
      status: "failed",
      message: "Network error while sending payment screenshot to Gmail.",
    };
  }
}
