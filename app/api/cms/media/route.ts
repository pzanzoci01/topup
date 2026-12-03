import { NextResponse } from "next/server";
import { readCmsBinaryFile } from "@/lib/serverGithub";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawPath = (searchParams.get("path") || "").trim();

  // Strictly scope reads to public/images/
  const normalized = rawPath.startsWith("/images/")
    ? `public${rawPath}`
    : rawPath.startsWith("images/")
    ? `public/${rawPath}`
    : rawPath;

  if (
    !normalized.startsWith("public/images/") ||
    normalized.includes("..") ||
    normalized.includes("\\")
  ) {
    return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
  }

  const file = await readCmsBinaryFile(normalized);
  if (!file) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const isMutableAsset =
    /^public\/images\/(fonepay-qr|brand-logo|hero-banner)\./i.test(normalized);

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": isMutableAsset
        ? "no-store, max-age=0"
        : "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
