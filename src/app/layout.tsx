import type { Metadata } from "next";
import { DM_Serif_Display, Manrope } from "next/font/google";
import "./globals.css";

const dmSerifDisplay = DM_Serif_Display({
  variable: "--font-dm-serif",
  subsets: ["latin"],
  display: "swap",
  weight: ["400"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://stuvvy.in'),
  title: "Stuvvy • Sit back and relax, let Stuvvy serve you. (stuvvy.in)",
  description: "Discover thoughtfully prepared everyday South Indian home-style meals and convenient meal subscriptions in Coimbatore, Tamil Nadu.",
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
    title: "Stuvvy • Healthy Eating. The Taste of Home.",
    description: "Sit back and relax, let Stuvvy serve you. Traditional home-style meals delivered daily in Coimbatore, Tamil Nadu.",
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
    <html lang="en" className={`${manrope.variable} ${dmSerifDisplay.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-[#F7F3E9] text-[#252820]">{children}</body>
    </html>
  );
}
