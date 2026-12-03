import crypto from "crypto";
import type {
  ProductCategory,
  PublicStoreConfig,
  TeamRole,
  TopUpPackage,
} from "./types";

export interface ServerCmsStatus {
  configured: boolean;
  repoHint: string | null;
  branch: string;
}

function getServerGitHubEnv() {
  const owner = process.env.GITHUB_OWNER?.trim() || "";
  const repo = process.env.GITHUB_REPO?.trim() || "";
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  const token = process.env.GITHUB_TOKEN?.trim() || "";
  return { owner, repo, branch, token };
}

function getSigningSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  return "km-topup-local-dev-session-secret-change-in-production";
}

export function getServerCmsStatus(): ServerCmsStatus {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  const configured = Boolean(owner && repo && token);
  return {
    configured,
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
 * Commits a file to GitHub only when its content actually changed compared to
 * the existing file on the target branch (avoids redundant commits).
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
    // Skip commit when remote file bytes are identical
    const normalizedRemote = (existingData.content || "").replace(/\s+/g, "");
    const normalizedLocal = contentBase64.replace(/\s+/g, "");
    if (normalizedRemote && normalizedRemote === normalizedLocal) {
      return { committed: false };
    }
  } else if (existingRes.status !== 404) {
    const errText = await existingRes.text();
    throw new Error(
      `Remote lookup failed (${existingRes.status}): ${errText.slice(0, 140)}`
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

  // Cryptographic HMAC-SHA256 signature proving changes originated from an
  // authenticated Admin/Staff session on the server.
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

  // Write signed manifest only when at least one file actually changed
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
