import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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

export const metadata: Metadata = {
  title: "KM TopUp Nepal — Free Fire Diamonds in NPR",
  description:
    "Direct Free Fire diamond top-up in Nepal with manual Fonepay QR verification and live order tracking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0b0d14] text-[#eef0f5] selection:bg-[#2563eb]/35 selection:text-[#eef0f5]">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
