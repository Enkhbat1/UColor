import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import StatusBoard from "@/components/StatusBoard";

export const metadata: Metadata = { title: "Системийн төлөв — UColor", robots: { index: false } };

export default function StatusPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
        <StatusBoard />
      </main>
      <SiteFooter />
    </>
  );
}
