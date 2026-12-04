import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KM TopUp — Game Currency & Subscriptions Nepal",
    short_name: "KM TopUp",
    description:
      "Direct Free Fire diamonds, passes, PUBG UC, Mobile Legends diamonds, and digital subscriptions in Nepal (NPR) with Fonepay QR verification.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0c1220",
    theme_color: "#0c1220",
    categories: ["games", "shopping", "entertainment"],
    icons: [
      {
        src: "/api/cms/icon?size=192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/cms/icon?size=512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/cms/icon?size=512&maskable=1",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
