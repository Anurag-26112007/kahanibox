import type { Metadata, Viewport } from "next";
import { Kalam, Mukta, Rozha_One } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

// All three cover Latin and Devanagari. Other Indian scripts use the device's fonts.
const mukta = Mukta({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
});
const rozha = Rozha_One({
  subsets: ["latin", "devanagari"],
  weight: "400",
  variable: "--font-rozha",
});
const kalam = Kalam({
  subsets: ["latin", "devanagari"],
  weight: ["400", "700"],
  variable: "--font-kalam",
});

export const metadata: Metadata = {
  title: "KahaniBox | Family Storykeeper",
  description: "Call your family, keep their stories, hear them again.",
};

export const viewport: Viewport = {
  themeColor: "#f2e6cd",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${mukta.variable} ${rozha.variable} ${kalam.variable}`}>
      <body className="font-sans antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}