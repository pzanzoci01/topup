import { NextResponse } from "next/server";
import sharp, { type OverlayOptions } from "sharp";
import { readCmsBinaryFile, readCmsJsonFile } from "@/lib/serverGithub";
import type { PublicStoreConfig } from "@/lib/types";

const OG_W = 1200;
const OG_H = 630;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Dynamic 1200x630 OpenGraph social preview image built from live uploaded CMS
 * hero banner, brand logo, and site title so search & link previews always stay up to date.
 */
export async function GET() {
  let brandName = "KM TOPUP";
  let subtitle =
    "Direct game currency, passes & digital subscriptions in NPR";
  let heroPath = "public/images/hero-freefire.webp";
  let logoPath = "public/images/brand-logo.webp";

  try {
    const cfg = await readCmsJsonFile<Partial<PublicStoreConfig>>(
      "public/data/store-config.json"
    );
    if (cfg.data?.brandName?.trim()) brandName = cfg.data.brandName.trim();
    if (cfg.data?.heroSubtitle?.trim()) {
      subtitle = cfg.data.heroSubtitle.trim().slice(0, 96);
    }
    if (cfg.data?.heroImageUrl?.trim().startsWith("/images/")) {
      heroPath = `public${cfg.data.heroImageUrl.trim()}`;
    }
    if (cfg.data?.logoUrl?.trim().startsWith("/images/")) {
      logoPath = `public${cfg.data.logoUrl.trim()}`;
    }
  } catch {
    // use defaults
  }

  const [heroFile, logoFile] = await Promise.all([
    readCmsBinaryFile(heroPath).then(
      (f) => f || readCmsBinaryFile("public/images/hero-freefire.webp")
    ),
    readCmsBinaryFile(logoPath).then(
      (f) => f || readCmsBinaryFile("public/images/brand-logo.webp")
    ),
  ]);

  try {
    const composites: OverlayOptions[] = [];

    if (heroFile) {
      const bg = await sharp(heroFile.buffer)
        .resize(OG_W, OG_H, { fit: "cover", position: "right" })
        .png()
        .toBuffer();
      composites.push({ input: bg, left: 0, top: 0 });
    }

    const overlaySvg = Buffer.from(
      `<svg width="${OG_W}" height="${OG_H}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#0c1220" stop-opacity="0.96"/>
            <stop offset="58%" stop-color="#0c1220" stop-opacity="0.88"/>
            <stop offset="100%" stop-color="#0c1220" stop-opacity="0.45"/>
          </linearGradient>
        </defs>
        <rect width="${OG_W}" height="${OG_H}" fill="url(#g)"/>
        <rect x="72" y="458" width="170" height="40" rx="20" fill="#f59e0b"/>
        <text x="157" y="484" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#070a12">NEPAL · NPR</text>
        <text x="72" y="328" font-family="sans-serif" font-size="68" font-weight="800" fill="#ffffff">${escapeXml(
          brandName
        )}</text>
        <text x="72" y="392" font-family="sans-serif" font-size="26" font-weight="400" fill="#cbd5e1">${escapeXml(
          subtitle
        )}</text>
      </svg>`
    );
    composites.push({ input: overlaySvg, left: 0, top: 0 });

    if (logoFile) {
      const logoResized = await sharp(logoFile.buffer)
        .resize(112, 112, {
          fit: "contain",
          background: { r: 12, g: 18, b: 32, alpha: 0 },
        })
        .png()
        .toBuffer();
      composites.push({ input: logoResized, left: 72, top: 112 });
    }

    const out = await sharp({
      create: {
        width: OG_W,
        height: OG_H,
        channels: 4,
        background: { r: 12, g: 18, b: 32, alpha: 1 },
      },
    })
      .composite(composites)
      .png()
      .toBuffer();

    return new NextResponse(new Uint8Array(out), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch {
    if (heroFile) {
      return new NextResponse(new Uint8Array(heroFile.buffer), {
        status: 200,
        headers: {
          "Content-Type": heroFile.contentType,
          "Cache-Control": "no-store, max-age=0",
        },
      });
    }
    return NextResponse.json({ error: "OG image unavailable" }, { status: 404 });
  }
}
