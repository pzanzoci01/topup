import type { Metadata, Viewport } from "next";
import {
  Geist,
  Geist_Mono,
  Outfit,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import { StoreProvider } from "@/components/StoreProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const viewport: Viewport = {
  themeColor: "#0c1220",
  width: "device-width",
  initialScale: 1,
};

function getMetadataBase(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    try {
      return new URL(explicit);
    } catch {
      // fall through
    }
  }
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prod) {
    return new URL(`https://${prod.replace(/^https?:\/\//, "")}`);
  }
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) {
    return new URL(`https://${vercel.replace(/^https?:\/\//, "")}`);
  }
  return new URL("https://kmtopup.vercel.app");
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    default: "KM TOPUP — Game Top-Up & Digital Currency in Nepal (NPR)",
    template: "%s | KM TOPUP",
  },
  description:
    "Direct Free Fire diamonds, Weekly & Monthly memberships, Level-Up Pass, PUBG UC, Mobile Legends diamonds, Valorant VP, and digital subscriptions in Nepal (NPR) with fast Fonepay QR verification.",
  keywords: [
    "KM TopUp",
    "Free Fire Diamonds Nepal",
    "Free Fire Top Up Nepal",
    "Weekly Membership Nepal",
    "Monthly Membership Nepal",
    "Level Up Pass Nepal",
    "PUBG UC Nepal",
    "Mobile Legends Diamonds Nepal",
    "Valorant VP Nepal",
    "Fonepay Game Top Up",
    "eSewa Khalti Top Up",
  ],
  applicationName: "KM TopUp",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_NP",
    url: "/",
    siteName: "KM TOPUP",
    title: "KM TOPUP — Game Top-Up & Digital Currency in Nepal (NPR)",
    description:
      "Fast game currency, passes, memberships & digital subscriptions in NPR via Fonepay QR, eSewa & Khalti.",
    images: [
      {
        url: "/api/cms/og",
        width: 1200,
        height: 630,
        alt: "KM TOPUP — Game Top-Up & Digital Currency Nepal",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "KM TOPUP — Game Top-Up & Digital Currency in Nepal (NPR)",
    description:
      "Direct Free Fire diamonds, memberships, PUBG UC, MLBB diamonds & subscriptions in NPR.",
    images: ["/api/cms/og"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "KM TopUp",
  },
  icons: {
    icon: [
      { url: "/api/cms/icon?size=64", sizes: "64x64", type: "image/png" },
      { url: "/api/cms/icon?size=192", sizes: "192x192", type: "image/png" },
      { url: "/api/cms/icon?size=512", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/api/cms/icon?size=64",
    apple: [
      { url: "/api/cms/icon?size=180", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="navy"
      data-radius="balanced"
      data-density="comfortable"
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} ${jakarta.variable} ${spaceGrotesk.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] selection:bg-[var(--accent)]/30 selection:text-[var(--text-primary)]">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
