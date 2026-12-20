import { Assistant } from "@/components/assistant/assistant";
import { BackgroundMusic } from "@/components/effects/background-music";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/lib/cart/cart";
import { AuthProvider } from "@/lib/auth";
import { Header } from "@/components/layout/header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Footer } from "@/components/layout/footer";
import { Tracker } from "@/components/tracking/tracker";
import { NativeBridge } from "@/components/native/native-bridge";
import { RefCapture } from "@/components/partners/ref-capture";
import { siteDescription, siteKeywords, siteUrl } from "@/lib/seo";
import { getChristmasTheme } from "@/lib/data/queries";

export const metadata: Metadata = {
  title: { default: "Compras online em Angola — Roque Santeiro Express", template: "%s · Roque Santeiro Express" },
  description: siteDescription,
  keywords: siteKeywords,
  applicationName: "Roque Santeiro Express",
  metadataBase: new URL(siteUrl("/")),
  verification: { google: "5yrihOSUa5cv8c-pT1hS-zgZ3Kks9ZK7JYx-A8DUW0c" },
};

export const viewport: Viewport = { themeColor: "#111113", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const christmas = await getChristmasTheme();
  return (
    <html lang="pt-AO">
      <body className="min-h-dvh">
        <AuthProvider>
          <CartProvider>
            <Header christmas={christmas} />
            <main className="mx-auto w-full max-w-7xl px-3 pb-28 sm:px-5 md:pb-12">{children}</main>
            <Footer />
            <BottomNav />
            <Assistant />
            <BackgroundMusic />
            <Tracker />
            <NativeBridge />
            <RefCapture />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
