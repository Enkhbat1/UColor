import type { Metadata, Viewport } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";

// Self-hosted at build time; cyrillic-ext covers Mongolian Ө and Ү.
const inter = Inter({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-inter", display: "swap" });
const lora = Lora({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-lora", display: "swap" });

export const metadata: Metadata = {
  title: "UColor — Танд төгс зохирох өнгийг олоорой",
  description: "UColor таны арьс, нүд, үсний өнгөнд тулгуурлан хувийн өнгөний төрлийг тань тодорхойлж, хувцас, нүүр будалт, гоёл чимэглэлд тань хамгийн их зохирох өнгийг санал болгоно. Зураг тань төхөөрөмжөөс гарахгүй.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fdf6f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={`${inter.variable} ${lora.variable}`}>
      <body>
        <div className="flow-bg" aria-hidden>
          <span className="flow-blob b1" /><span className="flow-blob b2" /><span className="flow-blob b3" />
          <span className="flow-blob b4" /><span className="flow-blob b5" />
        </div>
        {children}
      </body>
    </html>
  );
}
