import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type {
  ProductCategory,
  PublicStoreConfig,
  TeamRole,
  TopUpPackage,
} from "./types";

export interface ServerCmsStatus {
  configured: boolean;
  missingVars: string[];
  repoHint: string | null;
  branch: string;
}

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "").trim();
}

export function getServerGitHubEnv() {
  let owner = cleanEnvValue(process.env.GITHUB_OWNER);
  let repo = cleanEnvValue(process.env.GITHUB_REPO);
  const branch = cleanEnvValue(process.env.GITHUB_BRANCH) || "main";
  const token = cleanEnvValue(process.env.GITHUB_TOKEN);

  // Auto-normalize if someone pasted a full GitHub URL or "owner/repo" into GITHUB_REPO
  repo = repo
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  if (repo.includes("/")) {
    const [urlOwner, urlRepo] = repo.split("/");
    if (!owner && urlOwner) owner = urlOwner;
    if (urlRepo) repo = urlRepo;
  }
  owner = owner
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/^\/+|\/+$/g, "");

  return { owner, repo, branch, token };
}

function getSigningSecret(): string {
  const fromEnv = cleanEnvValue(process.env.SESSION_SECRET);
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  return "km-topup-local-dev-session-secret-change-in-production";
}

export function getServerCmsStatus(): ServerCmsStatus {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  const missingVars: string[] = [];
  if (!owner) missingVars.push("GITHUB_OWNER");
  if (!repo) missingVars.push("GITHUB_REPO");
  if (!token) missingVars.push("GITHUB_TOKEN");

  const configured = missingVars.length === 0;
  return {
    configured,
    missingVars,
    repoHint: configured ? `${owner}/${repo}` : null,
    branch,
  };
}

function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "product"
  );
}

/**
 * Best-effort local disk write so local development (`npm run dev`) reflects
 * uploaded images and JSON files immediately without needing `git pull`.
 */
async function writeLocalPublicFile(
  repoPath: string,
  buffer: Buffer
): Promise<void> {
  if (process.env.NODE_ENV !== "development") return;
  if (!repoPath.startsWith("public/")) return;
  try {
    const rel = repoPath.slice("public/".length);
    const abs = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", rel);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, buffer);
  } catch {
    // ignore read-only filesystems
  }
}

/**
 * Reads a UTF-8 JSON file from GitHub first (when configured), falling back to
 * local `public/data/...` disk. Ensures every visitor sees live committed CMS data immediately.
 */
export async function readCmsJsonFile<T>(repoPath: string): Promise<{
  data: T | null;
  source: "github" | "local" | "none";
}> {
  const { owner, repo, branch, token } = getServerGitHubEnv();

  if (owner && repo && token) {
    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
        owner
      )}/${encodeURIComponent(repo)}/contents/${repoPath}?ref=${encodeURIComponent(
        branch
      )}`;
      const res = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "km-topup-cms",
        },
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { content?: string };
        if (json.content) {
          const decoded = Buffer.from(json.content, "base64").toString("utf8");
          return { data: JSON.parse(decoded) as T, source: "github" };
        }
      }
    } catch {
      // fall back to local disk
    }
  }

  try {
    const dataFile = repoPath.replace(/^public\/data\//, "");
    const abs = path.join(process.cwd(), "public", "data", dataFile);
    const raw = await fs.readFile(abs, "utf8");
    return { data: JSON.parse(raw) as T, source: "local" };
  } catch {
    return { data: null, source: "none" };
  }
}

/**
 * Reads a binary image from local disk first, then falls back to GitHub raw
 * content via GITHUB_TOKEN (works even on Private repos and before Vercel redeploys).
 */
export async function readCmsBinaryFile(repoPath: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  if (
    !repoPath.startsWith("public/images/") ||
    repoPath.includes("..") ||
    repoPath.includes("\\")
  ) {
    return null;
  }

  const ext = path.extname(repoPath).toLowerCase();
  const contentType =
    ext === ".webp"
      ? "image/webp"
      : ext === ".png"
      ? "image/png"
      : ext === ".jpg" || ext === ".jpeg"
      ? "image/jpeg"
      : ext === ".svg"
      ? "image/svg+xml"
      : "application/octet-stream";

  // 1. Try local disk first (fast path in dev or after redeploy)
  try {
    const imgRel = repoPath.replace(/^public\/images\//, "");
    const abs = path.join(process.cwd(), "public", "images", imgRel);
    const buffer = await fs.readFile(abs);
    return { buffer, contentType };
  } catch {
    // 2. Fetch live from GitHub API (handles newly committed images immediately!)
  }

  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (!owner || !repo || !token) return null;

  try {
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
      owner
    )}/${encodeURIComponent(repo)}/contents/${repoPath}?ref=${encodeURIComponent(
      branch
    )}`;
    const res = await fetch(apiUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github.raw+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "km-topup-cms",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const arrBuf = await res.arrayBuffer();
    return { buffer: Buffer.from(arrBuf), contentType };
  } catch {
    return null;
  }
}

/**
 * Commits a file to GitHub only when its content actually changed compared to
 * the existing file on the target branch.
 */
export async function commitFileToServerGitHub(
  repoPath: string,
  contentBase64: string,
  message: string
): Promise<{ committed: boolean }> {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (!owner || !repo || !token) {
    throw new Error(
      "Server GitHub sync environment variables are not configured."
    );
  }

  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}/contents/${repoPath}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "km-topup-cms",
  };

  let sha: string | undefined;
  const existingRes = await fetch(
    `${apiUrl}?ref=${encodeURIComponent(branch)}`,
    { headers, cache: "no-store" }
  );

  if (existingRes.ok) {
    const existingData = (await existingRes.json()) as {
      sha?: string;
      content?: string;
    };
    sha = existingData.sha;
    const normalizedRemote = (existingData.content || "").replace(/\s+/g, "");
    const normalizedLocal = contentBase64.replace(/\s+/g, "");
    if (normalizedRemote && normalizedRemote === normalizedLocal) {
      return { committed: false };
    }
  } else if (existingRes.status !== 404) {
    const errText = await existingRes.text();
    throw new Error(
      `GitHub lookup failed (${existingRes.status}): ${errText.slice(0, 140)}`
    );
  }

  const putRes = await fetch(apiUrl, {
    method: "PUT",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      content: contentBase64,
      branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errJson = (await putRes.json().catch(() => null)) as {
      message?: string;
    } | null;
    if (putRes.status === 401) {
      throw new Error(
        "GitHub token is invalid or expired (401). Generate a new token and update GITHUB_TOKEN in Vercel Environment Variables."
      );
    }
    if (putRes.status === 403) {
      throw new Error(
        `GitHub token permission denied (403) on ${owner}/${repo}. Edit your Fine-Grained Token and enable Repository permissions → Contents: Read and write.`
      );
    }
    if (putRes.status === 404) {
      throw new Error(
        `GitHub repository or branch not found (404): ${owner}/${repo} (branch: ${branch}). Check GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, and ensure the token has access to this repo.`
      );
    }
    throw new Error(
      errJson?.message || `Remote sync failed (${putRes.status}) on ${repoPath}`
    );
  }

  return { committed: true };
}

export async function publishCmsFromServer(
  packages: TopUpPackage[],
  categories: ProductCategory[],
  publicConfig: PublicStoreConfig,
  actorEmail: string,
  actorRole: TeamRole
): Promise<{
  publishedPackages: TopUpPackage[];
  publishedCategories: ProductCategory[];
  publishedConfig: PublicStoreConfig;
  uploadedImagesCount: number;
  changedFilesCount: number;
  signature: string;
}> {
  let uploadedImagesCount = 0;
  let changedFilesCount = 0;
  const nextPackages: TopUpPackage[] = [];

  for (const pkg of packages) {
    if (pkg.image.startsWith("data:image/")) {
      const base64 = pkg.image.split(",")[1];
      if (!base64) {
        nextPackages.push(pkg);
        continue;
      }
      const ext = pkg.image.startsWith("data:image/webp") ? "webp" : "png";
      const fileName = `${slugifyFileName(pkg.name)}-${Date.now().toString(36)}.${ext}`;
      const repoPath = `public/images/products/${fileName}`;

      await writeLocalPublicFile(repoPath, Buffer.from(base64, "base64"));
      const res = await commitFileToServerGitHub(
        repoPath,
        base64,
        `sync(${actorRole}:${actorEmail}): add product image ${fileName}`
      );
      if (res.committed) {
        uploadedImagesCount += 1;
        changedFilesCount += 1;
      }
      nextPackages.push({
        ...pkg,
        image: `/images/products/${fileName}`,
      });
    } else {
      nextPackages.push(pkg);
    }
  }

  let nextConfig = { ...publicConfig };
  if (publicConfig.fonepayQrUrl.startsWith("data:image/")) {
    const base64 = publicConfig.fonepayQrUrl.split(",")[1];
    if (base64) {
      const ext = publicConfig.fonepayQrUrl.startsWith("data:image/webp")
        ? "webp"
        : "png";
      const qrPath = `public/images/fonepay-qr.${ext}`;
      await writeLocalPublicFile(qrPath, Buffer.from(base64, "base64"));
      const res = await commitFileToServerGitHub(
        qrPath,
        base64,
        `sync(${actorRole}:${actorEmail}): update Fonepay QR`
      );
      if (res.committed) {
        uploadedImagesCount += 1;
        changedFilesCount += 1;
      }
      nextConfig = {
        ...nextConfig,
        fonepayQrUrl: `/images/fonepay-qr.${ext}`,
      };
    }
  }

  const catalogJson = `${JSON.stringify(nextPackages, null, 2)}\n`;
  const categoriesJson = `${JSON.stringify(categories, null, 2)}\n`;
  const configJson = `${JSON.stringify(nextConfig, null, 2)}\n`;

  // Also persist locally for instant dev reload
  await Promise.all([
    writeLocalPublicFile("public/data/catalog.json", Buffer.from(catalogJson, "utf8")),
    writeLocalPublicFile("public/data/categories.json", Buffer.from(categoriesJson, "utf8")),
    writeLocalPublicFile("public/data/store-config.json", Buffer.from(configJson, "utf8")),
  ]);

  const signedAt = new Date().toISOString();
  const payloadHash = crypto
    .createHash("sha256")
    .update(catalogJson)
    .update(categoriesJson)
    .update(configJson)
    .digest("hex");

  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`${payloadHash}:${actorEmail}:${actorRole}:${signedAt}`)
    .digest("hex");
  const sigShort = signature.slice(0, 12);

  const catRes = await commitFileToServerGitHub(
    "public/data/catalog.json",
    Buffer.from(catalogJson, "utf8").toString("base64"),
    `sync(${actorRole}:${actorEmail}): update products [sig:${sigShort}]`
  );
  if (catRes.committed) changedFilesCount += 1;

  const catsRes = await commitFileToServerGitHub(
    "public/data/categories.json",
    Buffer.from(categoriesJson, "utf8").toString("base64"),
    `sync(${actorRole}:${actorEmail}): update categories [sig:${sigShort}]`
  );
  if (catsRes.committed) changedFilesCount += 1;

  const cfgRes = await commitFileToServerGitHub(
    "public/data/store-config.json",
    Buffer.from(configJson, "utf8").toString("base64"),
    `sync(${actorRole}:${actorEmail}): update settings & theme [sig:${sigShort}]`
  );
  if (cfgRes.committed) changedFilesCount += 1;

  if (changedFilesCount > 0) {
    const manifestJson = `${JSON.stringify(
      {
        signedBy: actorEmail,
        role: actorRole,
        signedAt,
        payloadHash,
        signature,
      },
      null,
      2
    )}\n`;
    await writeLocalPublicFile(
      "public/data/cms-signature.json",
      Buffer.from(manifestJson, "utf8")
    );
    await commitFileToServerGitHub(
      "public/data/cms-signature.json",
      Buffer.from(manifestJson, "utf8").toString("base64"),
      `sync(${actorRole}:${actorEmail}): record signature [sig:${sigShort}]`
    );
  }

  return {
    publishedPackages: nextPackages,
    publishedCategories: categories,
    publishedConfig: nextConfig,
    uploadedImagesCount,
    changedFilesCount,
    signature,
  };
}
