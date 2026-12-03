import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/serverAuth";
import {
  getServerCmsStatus,
  publishCmsFromServer,
} from "@/lib/serverGithub";
import type {
  ProductCategory,
  PublicStoreConfig,
  TopUpPackage,
} from "@/lib/types";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required. Sign in as admin or staff." },
      { status: 401 }
    );
  }

  const status = getServerCmsStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        ok: false,
        error: `Missing server environment variables: ${status.missingVars.join(
          ", "
        )}. Add them in Vercel → Settings → Environment Variables and redeploy.`,
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      packages?: TopUpPackage[];
      categories?: ProductCategory[];
      publicConfig?: PublicStoreConfig;
    };

    if (
      !Array.isArray(body.packages) ||
      !Array.isArray(body.categories) ||
      !body.publicConfig
    ) {
      return NextResponse.json(
        { error: "Missing products, categories, or settings payload." },
        { status: 400 }
      );
    }

    const result = await publishCmsFromServer(
      body.packages,
      body.categories,
      body.publicConfig,
      user.email,
      user.role
    );

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Remote sync failed.",
      },
      { status: 500 }
    );
  }
}
