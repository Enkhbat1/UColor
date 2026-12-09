import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import ContactForm from "@/components/ContactForm";
import { BUSINESS, REFUND } from "@/lib/business";

export const metadata = { title: "Холбоо барих — UColor" };

export default function ContactPage() {
  return (
    <LegalPage
      title="Холбоо барих"
      updated={false}
      intro={<p>Асуулт, санал, гомдол, төлбөр буцаалтын хүсэлтээ доорх сувгуудаар илгээнэ үү. Бид ажлын {BUSINESS.replyDays} өдөрт багтаан хүлээн авснаа мэдэгдэж, ажлын {REFUND.decideDays} өдөрт шийдвэрлэнэ.</p>}
    >
      <section className="grid gap-3 sm:grid-cols-3">
        <a href={`mailto:${BUSINESS.email}`} className="!no-underline rounded-2xl bg-white p-4 ring-1 ring-neutral-200 hover:ring-[var(--brand)]">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Имэйл</p>
          <p className="mt-1 break-all font-semibold text-neutral-900">{BUSINESS.email}</p>
        </a>
        {BUSINESS.phone && (
          <a href={`tel:${BUSINESS.phone.replace(/[^\d+]/g, "")}`} className="!no-underline rounded-2xl bg-white p-4 ring-1 ring-neutral-200 hover:ring-[var(--brand)]">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Утас</p>
            <p className="mt-1 font-semibold text-neutral-900">{BUSINESS.phone}</p>
          </a>
        )}
        {BUSINESS.facebook ? (
          <a href={BUSINESS.facebook} target="_blank" rel="noopener noreferrer" className="!no-underline rounded-2xl bg-white p-4 ring-1 ring-neutral-200 hover:ring-[var(--brand)]">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Facebook</p>
            <p className="mt-1 font-semibold text-neutral-900">Messenger-ээр бичих</p>
          </a>
        ) : (
          <div className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Хаяг</p>
            <p className="mt-1 text-sm font-semibold text-neutral-900">{BUSINESS.address}</p>
          </div>
        )}
      </section>

      <section>
        <h2>Хүсэлт илгээх</h2>
        <p className="text-sm">Төлбөртэй холбоотой бол захиалгын дугаараа заавал бичээрэй. Буцаалтын нөхцөлийг <Link href="/refund">энд</Link> үзнэ үү.</p>
        <div className="mt-4"><ContactForm /></div>
      </section>

      <section className="text-sm text-neutral-500">
        <p>{BUSINESS.legalName} · РД {BUSINESS.registerNo} · {BUSINESS.address}</p>
      </section>
    </LegalPage>
  );
}
