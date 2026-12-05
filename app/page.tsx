import { Suspense } from "react";
import { NotFoundView } from "@/components/NotFoundView";
import { Storefront } from "@/components/Storefront";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type { PublicStoreConfig } from "@/lib/types";

async function StorefrontGate() {
  let killSwitch = false;
  try {
    const cfg = await readCmsJsonFile<Partial<PublicStoreConfig>>(
      "public/data/store-config.json"
    );
    killSwitch = Boolean(cfg.data?.siteKillSwitch);
  } catch {
    // fallback to normal storefront if config cannot be read
  }

  if (killSwitch) {
    return <NotFoundView isKillSwitch />;
  }

  return <Storefront />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}
    >
      <StorefrontGate />
    </Suspense>
  );
}
