import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/serverAuth";
import {
  getServerCmsStatus,
  publishCmsFromServer,
} from "@/lib/serverGithub";
import type { PublicStoreConfig, TopUpPackage } from "@/lib/types";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required. Sign in at /ad-min/control." },
      { status: 401 }
    );
  }

  if (!getServerCmsStatus().configured) {
    return NextResponse.json(
      {
        error:
          "GitHub CMS environment variables (GITHUB_OWNER, GITHUB_REPO, GITHUB_TOKEN) are not configured on the server.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      packages?: TopUpPackage[];
      publicConfig?: PublicStoreConfig;
    };

    if (!Array.isArray(body.packages) || !body.publicConfig) {
      return NextResponse.json(
        { error: "Missing packages or publicConfig payload." },
        { status: 400 }
      );
    }

    const result = await publishCmsFromServer(
      body.packages,
      body.publicConfig,
      user.email
    );

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to publish catalog to GitHub.",
      },
      { status: 500 }
    );
  }
}
