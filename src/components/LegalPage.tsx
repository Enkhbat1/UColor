import Link from "next/link";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { BUSINESS } from "@/lib/business";

/** Shared layout for the terms / privacy / refund / contact pages. */
export default function LegalPage({ title, intro, children, updated = true }: { title: string; intro?: React.ReactNode; children: React.ReactNode; updated?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main className="px-4 pb-20 pt-10 sm:px-6">
        <article className="legal mx-auto max-w-3xl">
          <p className="text-sm"><Link href="/" className="text-[var(--brand)] underline">← Нүүр хуудас</Link></p>
          <h1 className="font-display mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          {updated && <p className="mt-2 text-sm text-neutral-500">Сүүлд шинэчилсэн: {BUSINESS.legalUpdated}</p>}
          {intro && <div className="mt-5 text-neutral-700">{intro}</div>}
          <div className="mt-8 space-y-8 leading-relaxed text-neutral-700 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-neutral-900 [&_li]:mt-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-2 [&_ul]:list-disc [&_ul]:pl-6 [&_a]:text-[var(--brand)] [&_a]:underline">
            {children}
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

/** The merchant block shown at the end of each legal page. */
export function MerchantInfo() {
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-neutral-200">
      <h2>Үйлчилгээ үзүүлэгч</h2>
      <ul className="!list-none !pl-0 text-sm">
        <li>Нэр: <b>{BUSINESS.legalName}</b> ({BUSINESS.brand})</li>
        <li>Регистрийн дугаар: {BUSINESS.registerNo}</li>
        <li>Хаяг: {BUSINESS.address}</li>
        <li>Имэйл: <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a></li>
        {BUSINESS.phone && <li>Утас: <a href={`tel:${BUSINESS.phone.replace(/[^\d+]/g, "")}`}>{BUSINESS.phone}</a></li>}
        <li>Үйл ажиллагааны чиглэл: {BUSINESS.activity}</li>
      </ul>
    </section>
  );
}
