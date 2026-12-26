import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { LoginOverlay } from "@/components/LoginOverlay";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import { CapacitorNativeBridge } from "@/components/CapacitorNativeBridge";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700", "800"],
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
  metadataBase: new URL("https://stuvvy.in"),
  title: "Stuvvy • Healthy Eating. The Taste of Home. (stuvvy.in)",
  description:
    "Discover thoughtfully prepared everyday South Indian home-style meals and convenient meal subscriptions in Coimbatore, Tamil Nadu. FSSAI Reg: 22426558000927.",
  keywords: [
    "Stuvvy",
    "stuvvy.in",
    "home food delivery coimbatore",
    "coimbatore home meals",
    "homely food subscription",
    "south indian tiffin service",
    "healthy home cooked meals",
  ],
  authors: [{ name: "Stuvvy" }],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Stuvvy",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Stuvvy • Healthy Eating. The Taste of Home.",
    description:
      "Sit back and relax, let Stuvvy serve you. Traditional home-style meals delivered daily in Coimbatore, Tamil Nadu.",
    url: "https://stuvvy.in",
    siteName: "Stuvvy",
    images: [
      {
        url: "/stuvvy-logo-horizontal.png",
        width: 1200,
        height: 630,
        alt: "Stuvvy Homely Meals",
      },
    ],
    locale: "en_IN",
    type: "website",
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
    <html lang="en" className={`${inter.variable} ${jakarta.variable} ${jetbrainsMono.variable} min-h-full antialiased`}>
      <body className="min-h-dvh w-full max-w-full flex flex-col font-sans bg-[#FBF7EE] text-[#1A1F1C]">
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
