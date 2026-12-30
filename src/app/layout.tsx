import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Fraunces, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { LoginOverlay } from "@/components/LoginOverlay";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import { CapacitorNativeBridge } from "@/components/CapacitorNativeBridge";
import { JsonLd } from "@/components/JsonLd";
import {
  GLOBAL_SEO_KEYWORDS,
  SEO_BASE_URL,
  getOrganizationFoodSchema,
} from "@/config/seoConfig";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B261A",
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(SEO_BASE_URL),
  title: {
    default: "Stuvvy • Healthy Eating. The Taste of Home. | Coimbatore Meal Subscriptions",
    template: "%s | Stuvvy.in Coimbatore",
  },
  description:
    "Stuvvy.in Cloud Kitchen delivers traditional South Indian home-style meal & tiffin subscriptions in Coimbatore starting ₹1,399/month. Daily, Weekly, Monthly, Protein Bowls & 3+1 Pass across 8 Coimbatore zones. FSSAI: 22426558000927.",
  keywords: GLOBAL_SEO_KEYWORDS,
  authors: [{ name: "Stuvvy.in (Stuvvy Cloud Kitchen)", url: SEO_BASE_URL }],
  creator: "Stuvvy.in",
  publisher: "Stuvvy.in",
  category: "Food & Drink",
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
      "max-video-preview": -1,
    },
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Stuvvy",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Stuvvy.in • Traditional South Indian Home-Style Meal Subscriptions in Coimbatore",
    description:
      "Sit back and relax, let Stuvvy serve you. Freshly cooked Breakfast, Lunch, Dinner & Protein Bowls delivered daily across Coimbatore starting ₹1,399/month.",
    url: SEO_BASE_URL,
    siteName: "Stuvvy.in",
    images: [
      {
        url: "/stuvvy-logo-horizontal.png",
        width: 1200,
        height: 630,
        alt: "Stuvvy.in Coimbatore Home-Style Meal Subscriptions",
      },
      {
        url: "/landing_page.png",
        width: 1200,
        height: 630,
        alt: "Stuvvy Traditional South Indian Tiffin & Meal Subscriptions",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Stuvvy.in • Healthy Eating. The Taste of Home. (Coimbatore)",
    description:
      "Fresh home-cooked South Indian Breakfast, Lunch, Dinner & Protein Bowls in Coimbatore from ₹1,399/mo with meal-wise pause flexibility.",
    images: ["/stuvvy-logo-horizontal.png"],
    creator: "@stuvvy.in",
  },
  other: {
    "geo.region": "IN-TN",
    "geo.placename": "Coimbatore, Tamil Nadu",
    "geo.position": "11.0168;76.9558",
    ICBM: "11.0168, 76.9558",
  },
  icons: {
    icon: "/icons/icon-192.png",
    shortcut: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${fraunces.variable} ${jetbrainsMono.variable} min-h-full antialiased`}>
      <body className="min-h-dvh w-full max-w-full flex flex-col font-sans bg-[#FBF7EE] text-[#1A1F1C]">
        <JsonLd data={getOrganizationFoodSchema()} />
        <CapacitorNativeBridge />
        <AuthProvider>
          {children}
          <LoginOverlay />
          <PwaInstallBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
