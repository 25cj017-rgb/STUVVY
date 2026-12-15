import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Outfit, Fraunces } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://stuvvy.in'),
  title: "Stuvvy • A Taste of Home, A Habit of Healthy Living (stuvvy.in)",
  description: "Fresh, healthy, traditional South Indian home-style meals and daily/monthly meal subscriptions delivered across Coimbatore, Tamil Nadu.",
  keywords: [
    "Stuvvy",
    "stuvvy.in",
    "home food delivery coimbatore",
    "coimbatore home meals",
    "homely food subscription",
    "south indian tiffin service",
    "healthy home cooked meals"
  ],
  authors: [{ name: "Stuvvy" }],
  openGraph: {
    title: "Stuvvy • A Taste of Home, A Habit of Healthy Living",
    description: "Healthy, traditional South Indian home-style meals delivered daily in Coimbatore, Tamil Nadu.",
    url: "https://stuvvy.in",
    siteName: "Stuvvy",
    images: [
      {
        url: "/stuvvy-logo-horizontal.png",
        width: 1200,
        height: 630,
        alt: "Stuvvy Homely Meals"
      }
    ],
    locale: "en_IN",
    type: "website"
  },
  icons: {
    icon: "/STUVVY-LOGO.jpeg",
    shortcut: "/STUVVY-LOGO.jpeg",
    apple: "/STUVVY-LOGO.jpeg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${fraunces.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans text-gray-900 bg-slate-900">{children}</body>
    </html>
  );
}
