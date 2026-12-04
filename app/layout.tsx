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

export const metadata: Metadata = {
  title: "KM TOPUP — Game Top-Up & Digital Currency in NPR",
  description:
    "Direct Free Fire diamonds, passes, PUBG UC, Mobile Legends diamonds, and subscriptions in Nepal with manual Fonepay QR verification.",
  applicationName: "KM TopUp",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "KM TopUp",
  },
  icons: {
    icon: [
      { url: "/api/cms/icon?size=64", sizes: "64x64", type: "image/png" },
      { url: "/api/cms/icon?size=192", sizes: "192x192", type: "image/png" },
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
