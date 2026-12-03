import { NextResponse } from "next/server";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type {
  ProductCategory,
  Promotion,
  PublicStoreConfig,
  TopUpPackage,
} from "@/lib/types";

export async function GET(request: Request) {
  // Touch request.url so Cache Components treats this GET handler as dynamic/live
  void request.url;

  const [catalog, categories, config, promotions] = await Promise.all([
    readCmsJsonFile<TopUpPackage[]>("public/data/catalog.json"),
    readCmsJsonFile<ProductCategory[]>("public/data/categories.json"),
    readCmsJsonFile<Partial<PublicStoreConfig>>("public/data/store-config.json"),
    readCmsJsonFile<Promotion[]>("public/data/promotions.json"),
  ]);

  return NextResponse.json(
    {
      packages: Array.isArray(catalog.data) ? catalog.data : null,
      categories: Array.isArray(categories.data) ? categories.data : null,
      config: config.data || null,
      promotions: Array.isArray(promotions.data) ? promotions.data : [],
      source: catalog.source,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
