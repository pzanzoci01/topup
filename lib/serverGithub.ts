import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";
import type {
  ProductCategory,
  Promotion,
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

function computeGitBlobSha(buffer: Buffer): string {
  const header = Buffer.from(`blob ${buffer.length}\0`, "utf8");
  return crypto.createHash("sha1").update(header).update(buffer).digest("hex");
}

function buildGitHubHeaders(token: string, accept = "application/vnd.github+json") {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "km-topup-cms",
  };
}

async function formatGitHubError(
  res: Response,
  owner: string,
  repo: string,
  branch: string,
  context: string
): Promise<Error> {
  const errJson = (await res.json().catch(() => null)) as {
    message?: string;
  } | null;

  if (res.status === 401) {
    return new Error(
      "GitHub token is invalid or expired (401). Generate a new token and update GITHUB_TOKEN in your environment variables."
    );
  }
  if (res.status === 403) {
    return new Error(
      `GitHub token permission denied (403) on ${owner}/${repo}. Enable Repository permissions → Contents: Read and write on your Fine-Grained Token.`
    );
  }
  if (res.status === 404) {
    return new Error(
      `GitHub repository or branch not found (404): ${owner}/${repo} (branch: ${branch}). Check GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, and repo access.`
    );
  }
  if (res.status === 422 && context === "update branch ref") {
    return new Error(
      "Repository was updated while saving. Please click Save once more."
    );
  }
  return new Error(
    errJson?.message || `Remote sync failed (${res.status}) during ${context}`
  );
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
        headers: buildGitHubHeaders(token),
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
 * Reads a binary image from GitHub first (when configured) so newly uploaded or
 * replaced images (like Fonepay QR) appear immediately without redeploying or
 * modifying local git files; falls back to local `public/images/` disk.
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

  // 1. Prefer live GitHub content when CMS env vars are configured
  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (owner && repo && token) {
    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
        owner
      )}/${encodeURIComponent(repo)}/contents/${repoPath}?ref=${encodeURIComponent(
        branch
      )}`;
      const res = await fetch(apiUrl, {
        headers: buildGitHubHeaders(token, "application/vnd.github.raw+json"),
        cache: "no-store",
      });
      if (res.ok) {
        const arrBuf = await res.arrayBuffer();
        return { buffer: Buffer.from(arrBuf), contentType };
      }
    } catch {
      // fall back to local disk
    }
  }

  // 2. Fall back to bundled/local disk file
  try {
    const imgRel = repoPath.replace(/^public\/images\//, "");
    const abs = path.join(process.cwd(), "public", "images", imgRel);
    const buffer = await fs.readFile(abs);
    return { buffer, contentType };
  } catch {
    return null;
  }
}

/**
 * Commits a single file to GitHub only when its content actually changed
 * compared to the existing file on the target branch (used for config/team.json).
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

  const headers = buildGitHubHeaders(token);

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
    throw await formatGitHubError(
      existingRes,
      owner,
      repo,
      branch,
      `lookup ${repoPath}`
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
    throw await formatGitHubError(putRes, owner, repo, branch, repoPath);
  }

  return { committed: true };
}

interface PendingCommitFile {
  repoPath: string;
  base64: string;
  blobSha: string;
  isImage: boolean;
}

/**
 * Commits all changed CMS files directly to GitHub in ONE single atomic commit
 * (without touching local disk or dirtying local Git Source Control).
 */
export async function publishCmsFromServer(
  packages: TopUpPackage[],
  categories: ProductCategory[],
  publicConfig: PublicStoreConfig,
  promotions: Promotion[],
  actorEmail: string,
  actorRole: TeamRole
): Promise<{
  publishedPackages: TopUpPackage[];
  publishedCategories: ProductCategory[];
  publishedConfig: PublicStoreConfig;
  publishedPromotions: Promotion[];
  uploadedImagesCount: number;
  changedFilesCount: number;
  signature: string;
}> {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (!owner || !repo || !token) {
    throw new Error(
      "Server GitHub sync environment variables are not configured."
    );
  }

  const headers = buildGitHubHeaders(token);
  const repoApiBase = `https://api.github.com/repos/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}`;

  const candidates: PendingCommitFile[] = [];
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
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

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
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath: qrPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

      nextConfig = {
        ...nextConfig,
        fonepayQrUrl: `/images/fonepay-qr.${ext}`,
      };
    }
  }

  if (publicConfig.logoUrl && publicConfig.logoUrl.startsWith("data:image/")) {
    const base64 = publicConfig.logoUrl.split(",")[1];
    if (base64) {
      const ext = publicConfig.logoUrl.startsWith("data:image/webp")
        ? "webp"
        : "png";
      const logoPath = `public/images/brand-logo.${ext}`;
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath: logoPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

      nextConfig = {
        ...nextConfig,
        logoUrl: `/images/brand-logo.${ext}`,
      };

      // Automatically regenerate all PWA & Apple Touch PNG icons from the new logo
      try {
        const iconSpecs = [
          { path: "public/icons/icon-192.png", size: 192, pad: 16 },
          { path: "public/icons/icon-512.png", size: 512, pad: 42 },
          { path: "public/icons/icon-maskable-512.png", size: 512, pad: 84 },
          { path: "public/icons/apple-touch-icon.png", size: 180, pad: 14 },
        ];
        for (const spec of iconSpecs) {
          const inner = spec.size - spec.pad * 2;
          const resized = await sharp(buf)
            .resize(inner, inner, {
              fit: "contain",
              background: { r: 12, g: 18, b: 32, alpha: 0 },
            })
            .png()
            .toBuffer();
          const pngBuf = await sharp({
            create: {
              width: spec.size,
              height: spec.size,
              channels: 4,
              background: { r: 12, g: 18, b: 32, alpha: 1 },
            },
          })
            .composite([{ input: resized, gravity: "center" }])
            .png()
            .toBuffer();
          candidates.push({
            repoPath: spec.path,
            base64: pngBuf.toString("base64"),
            blobSha: computeGitBlobSha(pngBuf),
            isImage: true,
          });
        }
      } catch {
        // fallback gracefully if sharp fails
      }
    }
  }

  if (
    publicConfig.heroImageUrl &&
    publicConfig.heroImageUrl.startsWith("data:image/")
  ) {
    const base64 = publicConfig.heroImageUrl.split(",")[1];
    if (base64) {
      const ext = publicConfig.heroImageUrl.startsWith("data:image/webp")
        ? "webp"
        : "png";
      const heroPath = `public/images/hero-banner.${ext}`;
      const buf = Buffer.from(base64, "base64");

      candidates.push({
        repoPath: heroPath,
        base64,
        blobSha: computeGitBlobSha(buf),
        isImage: true,
      });

      nextConfig = {
        ...nextConfig,
        heroImageUrl: `/images/hero-banner.${ext}`,
      };
    }
  }

  if (Array.isArray(publicConfig.socialLinks)) {
    const nextSocialLinks = [];
    for (let i = 0; i < publicConfig.socialLinks.length; i += 1) {
      const link = publicConfig.socialLinks[i];
      if (link.iconUrl && link.iconUrl.startsWith("data:image/")) {
        const base64 = link.iconUrl.split(",")[1];
        if (base64) {
          const ext = link.iconUrl.startsWith("data:image/webp")
            ? "webp"
            : "png";
          const fileName = `${slugifyFileName(
            link.label || link.platform || "social"
          )}-${Date.now().toString(36)}-${i}.${ext}`;
          const repoPath = `public/images/social/${fileName}`;
          const buf = Buffer.from(base64, "base64");
          candidates.push({
            repoPath,
            base64,
            blobSha: computeGitBlobSha(buf),
            isImage: true,
          });
          nextSocialLinks.push({
            ...link,
            iconUrl: `/images/social/${fileName}`,
          });
          continue;
        }
      }
      nextSocialLinks.push(link);
    }
    nextConfig = {
      ...nextConfig,
      socialLinks: nextSocialLinks,
    };
  }

  const nextPromotions: Promotion[] = [];
  for (let i = 0; i < promotions.length; i += 1) {
    const promo = promotions[i];
    let desktopImage = promo.desktopImage || "";
    let mobileImage = promo.mobileImage || "";

    if (desktopImage.startsWith("data:image/")) {
      const base64 = desktopImage.split(",")[1];
      if (base64) {
        const ext = desktopImage.startsWith("data:image/webp") ? "webp" : "png";
        const fileName = `${slugifyFileName(promo.title || promo.id)}-desktop-${Date.now().toString(36)}-${i}.${ext}`;
        const repoPath = `public/images/promos/${fileName}`;
        const buf = Buffer.from(base64, "base64");
        candidates.push({
          repoPath,
          base64,
          blobSha: computeGitBlobSha(buf),
          isImage: true,
        });
        desktopImage = `/images/promos/${fileName}`;
      }
    }

    if (mobileImage.startsWith("data:image/")) {
      const base64 = mobileImage.split(",")[1];
      if (base64) {
        const ext = mobileImage.startsWith("data:image/webp") ? "webp" : "png";
        const fileName = `${slugifyFileName(promo.title || promo.id)}-mobile-${Date.now().toString(36)}-${i}.${ext}`;
        const repoPath = `public/images/promos/${fileName}`;
        const buf = Buffer.from(base64, "base64");
        candidates.push({
          repoPath,
          base64,
          blobSha: computeGitBlobSha(buf),
          isImage: true,
        });
        mobileImage = `/images/promos/${fileName}`;
      }
    }

    nextPromotions.push({
      ...promo,
      desktopImage: desktopImage || undefined,
      mobileImage: mobileImage || undefined,
    });
  }

  const nextCategories: ProductCategory[] = [];
  for (let i = 0; i < categories.length; i += 1) {
    const cat = categories[i];
    if (cat.image && cat.image.startsWith("data:image/")) {
      const base64 = cat.image.split(",")[1];
      if (base64) {
        const ext = cat.image.startsWith("data:image/webp") ? "webp" : "png";
        const fileName = `${slugifyFileName(cat.name || cat.id)}-${Date.now().toString(36)}-${i}.${ext}`;
        const repoPath = `public/images/categories/${fileName}`;
        const buf = Buffer.from(base64, "base64");
        candidates.push({
          repoPath,
          base64,
          blobSha: computeGitBlobSha(buf),
          isImage: true,
        });
        nextCategories.push({
          ...cat,
          image: `/images/categories/${fileName}`,
        });
        continue;
      }
    }
    nextCategories.push(cat);
  }

  const catalogJson = `${JSON.stringify(nextPackages, null, 2)}\n`;
  const categoriesJson = `${JSON.stringify(nextCategories, null, 2)}\n`;
  const configJson = `${JSON.stringify(nextConfig, null, 2)}\n`;
  const promotionsJson = `${JSON.stringify(nextPromotions, null, 2)}\n`;

  const jsonFiles: Array<{ repoPath: string; content: string }> = [
    { repoPath: "public/data/catalog.json", content: catalogJson },
    { repoPath: "public/data/categories.json", content: categoriesJson },
    { repoPath: "public/data/store-config.json", content: configJson },
    { repoPath: "public/data/promotions.json", content: promotionsJson },
  ];

  for (const jf of jsonFiles) {
    const buf = Buffer.from(jf.content, "utf8");
    candidates.push({
      repoPath: jf.repoPath,
      base64: buf.toString("base64"),
      blobSha: computeGitBlobSha(buf),
      isImage: false,
    });
  }

  const signedAt = new Date().toISOString();
  const payloadHash = crypto
    .createHash("sha256")
    .update(catalogJson)
    .update(categoriesJson)
    .update(configJson)
    .update(promotionsJson)
    .digest("hex");

  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`${payloadHash}:${actorEmail}:${actorRole}:${signedAt}`)
    .digest("hex");
  const sigShort = signature.slice(0, 12);

  // 1. Read current branch HEAD commit & full recursive tree in 3 lightweight calls
  const refRes = await fetch(
    `${repoApiBase}/git/ref/heads/${encodeURIComponent(branch)}`,
    { headers, cache: "no-store" }
  );
  if (!refRes.ok) {
    throw await formatGitHubError(refRes, owner, repo, branch, "read branch ref");
  }
  const refJson = (await refRes.json()) as { object?: { sha?: string } };
  const headCommitSha = refJson.object?.sha;
  if (!headCommitSha) {
    throw new Error(`Could not resolve HEAD commit on branch ${branch}.`);
  }

  const commitRes = await fetch(`${repoApiBase}/git/commits/${headCommitSha}`, {
    headers,
    cache: "no-store",
  });
  if (!commitRes.ok) {
    throw await formatGitHubError(
      commitRes,
      owner,
      repo,
      branch,
      "read head commit"
    );
  }
  const commitJson = (await commitRes.json()) as { tree?: { sha?: string } };
  const baseTreeSha = commitJson.tree?.sha;
  if (!baseTreeSha) {
    throw new Error("Could not resolve base tree SHA.");
  }

  const treeRes = await fetch(
    `${repoApiBase}/git/trees/${baseTreeSha}?recursive=1`,
    { headers, cache: "no-store" }
  );
  const remoteBlobShas = new Map<string, string>();
  if (treeRes.ok) {
    const treeJson = (await treeRes.json()) as {
      tree?: Array<{ path?: string; sha?: string; type?: string }>;
    };
    for (const item of treeJson.tree || []) {
      if (item.type === "blob" && item.path && item.sha) {
        remoteBlobShas.set(item.path, item.sha);
      }
    }
  }

  // 2. Keep only files whose Git blob SHA differs from origin
  const changedFiles = candidates.filter(
    (c) => remoteBlobShas.get(c.repoPath) !== c.blobSha
  );

  if (changedFiles.length === 0) {
    return {
      publishedPackages: nextPackages,
      publishedCategories: nextCategories,
      publishedConfig: nextConfig,
      publishedPromotions: nextPromotions,
      uploadedImagesCount: 0,
      changedFilesCount: 0,
      signature,
    };
  }

  const uploadedImagesCount = changedFiles.filter((f) => f.isImage).length;

  // Include signed manifest in the exact same atomic commit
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
  const manifestBuf = Buffer.from(manifestJson, "utf8");
  const filesToCommit: PendingCommitFile[] = [
    ...changedFiles,
    {
      repoPath: "public/data/cms-signature.json",
      base64: manifestBuf.toString("base64"),
      blobSha: computeGitBlobSha(manifestBuf),
      isImage: false,
    },
  ];

  // 3. Upload changed blobs in parallel
  const treeEntries = await Promise.all(
    filesToCommit.map(async (file) => {
      const blobRes = await fetch(`${repoApiBase}/git/blobs`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: file.base64,
          encoding: "base64",
        }),
      });
      if (!blobRes.ok) {
        throw await formatGitHubError(
          blobRes,
          owner,
          repo,
          branch,
          `upload ${file.repoPath}`
        );
      }
      const blobJson = (await blobRes.json()) as { sha?: string };
      if (!blobJson.sha) {
        throw new Error(`Missing blob SHA for ${file.repoPath}`);
      }
      return {
        path: file.repoPath,
        mode: "100644" as const,
        type: "blob" as const,
        sha: blobJson.sha,
      };
    })
  );

  // 4. Create new tree, single signed commit, and advance branch ref
  const newTreeRes = await fetch(`${repoApiBase}/git/trees`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });
  if (!newTreeRes.ok) {
    throw await formatGitHubError(
      newTreeRes,
      owner,
      repo,
      branch,
      "create git tree"
    );
  }
  const newTreeJson = (await newTreeRes.json()) as { sha?: string };
  if (!newTreeJson.sha) {
    throw new Error("Could not create new Git tree.");
  }

  const summaryNames = changedFiles
    .map((f) => path.posix.basename(f.repoPath))
    .slice(0, 4)
    .join(", ");
  const moreSuffix =
    changedFiles.length > 4 ? ` +${changedFiles.length - 4} more` : "";
  const commitMessage = `sync(${actorRole}:${actorEmail}): update ${summaryNames}${moreSuffix} [sig:${sigShort}]`;

  const newCommitRes = await fetch(`${repoApiBase}/git/commits`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: commitMessage,
      tree: newTreeJson.sha,
      parents: [headCommitSha],
    }),
  });
  if (!newCommitRes.ok) {
    throw await formatGitHubError(
      newCommitRes,
      owner,
      repo,
      branch,
      "create commit"
    );
  }
  const newCommitJson = (await newCommitRes.json()) as { sha?: string };
  if (!newCommitJson.sha) {
    throw new Error("Could not create Git commit.");
  }

  const updateRefRes = await fetch(
    `${repoApiBase}/git/refs/heads/${encodeURIComponent(branch)}`,
    {
      method: "PATCH",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sha: newCommitJson.sha,
        force: false,
      }),
    }
  );
  if (!updateRefRes.ok) {
    throw await formatGitHubError(
      updateRefRes,
      owner,
      repo,
      branch,
      "update branch ref"
    );
  }

  return {
    publishedPackages: nextPackages,
    publishedCategories: nextCategories,
    publishedConfig: nextConfig,
    publishedPromotions: nextPromotions,
    uploadedImagesCount,
    changedFilesCount: changedFiles.length,
    signature,
  };
}
