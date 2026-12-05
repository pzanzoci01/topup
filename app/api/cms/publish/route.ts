import { NextResponse } from "next/server";
import { getSessionUser, isHiddenOperatorEmail } from "@/lib/serverAuth";
import {
  getServerCmsStatus,
  publishCmsFromServer,
  readCmsJsonFile,
} from "@/lib/serverGithub";
import type {
  ProductCategory,
  Promotion,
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
      promotions?: Promotion[];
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

    // Only the hidden operator account may change siteKillSwitch; preserve current server value for other admins
    let sanitizedConfig: PublicStoreConfig = body.publicConfig;
    if (!isHiddenOperatorEmail(user.email)) {
      const currentCfg = await readCmsJsonFile<Partial<PublicStoreConfig>>(
        "public/data/store-config.json"
      );
      sanitizedConfig = {
        ...body.publicConfig,
        siteKillSwitch: Boolean(currentCfg.data?.siteKillSwitch),
      };
    }

    const result = await publishCmsFromServer(
      body.packages,
      body.categories,
      sanitizedConfig,
      Array.isArray(body.promotions) ? body.promotions : [],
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
