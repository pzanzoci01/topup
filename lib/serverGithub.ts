import type { PublicStoreConfig, TopUpPackage } from "./types";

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

export async function commitFileToServerGitHub(
  repoPath: string,
  contentBase64: string,
  message: string
): Promise<void> {
  const { owner, repo, branch, token } = getServerGitHubEnv();
  if (!owner || !repo || !token) {
    throw new Error(
      "GitHub CMS is not configured in server environment variables (GITHUB_OWNER, GITHUB_REPO, GITHUB_TOKEN)."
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
    const existingData = (await existingRes.json()) as { sha?: string };
    sha = existingData.sha;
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
    throw new Error(
      errJson?.message || `GitHub commit failed (${putRes.status}) on ${repoPath}`
    );
  }
}

export async function publishCmsFromServer(
  packages: TopUpPackage[],
  publicConfig: PublicStoreConfig,
  actorEmail: string
): Promise<{
  publishedPackages: TopUpPackage[];
  publishedConfig: PublicStoreConfig;
  uploadedImagesCount: number;
}> {
  let uploadedImagesCount = 0;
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

      await commitFileToServerGitHub(
        repoPath,
        base64,
        `cms(${actorEmail}): upload product image ${fileName}`
      );
      uploadedImagesCount += 1;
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
      await commitFileToServerGitHub(
        qrPath,
        base64,
        `cms(${actorEmail}): update Fonepay QR image`
      );
      uploadedImagesCount += 1;
      nextConfig = {
        ...nextConfig,
        fonepayQrUrl: `/images/fonepay-qr.${ext}`,
      };
    }
  }

  await commitFileToServerGitHub(
    "public/data/catalog.json",
    Buffer.from(`${JSON.stringify(nextPackages, null, 2)}\n`, "utf8").toString(
      "base64"
    ),
    `cms(${actorEmail}): update catalog (${nextPackages.length} products)`
  );

  await commitFileToServerGitHub(
    "public/data/store-config.json",
    Buffer.from(`${JSON.stringify(nextConfig, null, 2)}\n`, "utf8").toString(
      "base64"
    ),
    `cms(${actorEmail}): update store settings`
  );

  return {
    publishedPackages: nextPackages,
    publishedConfig: nextConfig,
    uploadedImagesCount,
  };
}
