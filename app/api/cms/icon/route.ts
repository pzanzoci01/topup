import { NextResponse } from "next/server";
import sharp from "sharp";
import { readCmsBinaryFile, readCmsJsonFile } from "@/lib/serverGithub";
import type { PublicStoreConfig } from "@/lib/types";

const ALLOWED_SIZES = new Set([32, 64, 180, 192, 512]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawSize = Number(searchParams.get("size") || "192");
  const size = ALLOWED_SIZES.has(rawSize) ? rawSize : 192;
  const maskable = searchParams.get("maskable") === "1";

  let logoPath = "public/images/brand-logo.webp";
  try {
    const cfg = await readCmsJsonFile<Partial<PublicStoreConfig>>(
      "public/data/store-config.json"
    );
    const configured = cfg.data?.logoUrl?.trim();
    if (configured && configured.startsWith("/images/")) {
      logoPath = `public${configured}`;
    }
  } catch {
    // fallback to default logoPath
  }

  let source =
    (await readCmsBinaryFile(logoPath)) ||
    (await readCmsBinaryFile("public/images/brand-logo.webp")) ||
    (await readCmsBinaryFile("public/images/brand-logo.png")) ||
    (await readCmsBinaryFile("public/icons/icon-512.png"));

  if (!source) {
    source = await readCmsBinaryFile("public/images/default.jpg");
  }

  if (!source) {
    return NextResponse.json({ error: "Icon not found." }, { status: 404 });
  }

  try {
    const padRatio = maskable ? 0.16 : size <= 64 ? 0.04 : 0.08;
    const pad = Math.round(size * padRatio);
    const inner = Math.max(16, size - pad * 2);

    const resized = await sharp(source.buffer)
      .resize(inner, inner, {
        fit: "contain",
        background: { r: 12, g: 18, b: 32, alpha: 0 },
      })
      .png()
      .toBuffer();

    const finalPng = await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 12, g: 18, b: 32, alpha: 1 },
      },
    })
      .composite([{ input: resized, gravity: "center" }])
      .png()
      .toBuffer();

    return new NextResponse(new Uint8Array(finalPng), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch {
    return new NextResponse(new Uint8Array(source.buffer), {
      status: 200,
      headers: {
        "Content-Type": source.contentType,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  }
}
