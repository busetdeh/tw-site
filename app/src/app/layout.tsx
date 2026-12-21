import type { Metadata } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import { AuthProvider } from "@/components/auth/auth-context";
import { CartProvider } from "@/components/layout/cart-context";
import { CartDrawer } from "@/components/layout/cart-drawer";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Throttle Warriors — FPV Drone Community, Marketplace & Streamer Gear Rental",
  description:
    "Indonesia's free-to-join FPV drone squadron. Trade verified member spareparts, gear up with official merch, or rent race-ready livestreaming kits for your next event.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${barlowCondensed.variable} ${inter.variable}`}
    >
      <body className="bg-surface text-on-surface font-body antialiased selection:bg-primary selection:text-on-primary min-h-screen flex flex-col">
        <AuthProvider>
          <CartProvider>
            {children}
            <CartDrawer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
