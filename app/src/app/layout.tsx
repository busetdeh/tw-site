import type { Metadata } from "next";
import Script from "next/script";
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

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.throttlewarriors.com";
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID || "G-SYV19MZ1LS";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      "Throttle Warriors — FPV Drone Community, Marketplace & Streamer Gear Rental",
    template: "%s | Throttle Warriors",
  },
  description:
    "Indonesia's free-to-join FPV drone squadron. Trade verified member spareparts, gear up with official merch, or rent race-ready livestreaming kits for your next event.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: SITE_URL,
    siteName: "Throttle Warriors",
    title: "Throttle Warriors — FPV Drone Community & Marketplace",
    description:
      "Komunitas drone FPV gratis di Indonesia. Jual-beli sparepart & merch resmi, sewa alat streamer, direktori fly spots, dan jadwal event.",
    images: [
      {
        url: "/images/logo-throttle-warriors.jpg",
        width: 1200,
        height: 630,
        alt: "Throttle Warriors FPV Drone Community",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Throttle Warriors — FPV Drone Community & Marketplace",
    description:
      "Komunitas drone FPV gratis di Indonesia. Jual-beli sparepart & merch resmi, serta sewa alat streamer.",
    images: ["/images/logo-throttle-warriors.jpg"],
  },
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
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>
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
