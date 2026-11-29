import type { Metadata, Viewport } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";

// Self-hosted at build time; cyrillic-ext covers Mongolian Ө and Ү.
const inter = Inter({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-inter", display: "swap" });
const lora = Lora({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-lora", display: "swap" });

export const metadata: Metadata = {
  title: "UColor — Танд зохих өнгийг олоорой",
  description: "Арьс, нүд, үсний өнгөөр тань 12 улирлын өнгөний төрлийг тодорхойлж, хувцас, нүүр будалт, гоёлын өнгийг санал болгоно. Зураг тань төхөөрөмжөөс гарахгүй.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fdf6f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={`${inter.variable} ${lora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
