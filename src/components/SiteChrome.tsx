import Link from "next/link";
import { BUSINESS, paymentsEnabled } from "@/lib/business";
import QPayLogo from "./QPayLogo";

/** Full UColor logo (mark + wordmark + tagline). Source art: public/logo.webp (1467×464 ratio). */
export function Logo({ className = "h-10" }: { className?: string }) {
  return (
    <Link href="/" className="flex shrink-0 items-center" aria-label="UColor — нүүр хуудас">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.webp" alt="UColor — Хувийн өнгө тодорхойлох" width={506} height={160} className={`w-auto ${className}`} />
    </Link>
  );
}

/** Just the ribbon "U" mark, for tight spaces. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-mark.webp" alt="" width={128} height={128} className={`object-contain ${className}`} aria-hidden />;
}

const NAV = [
  { href: "/#how", label: "Хэрхэн тодорхойлдог вэ" },
  { href: "/#seasons", label: "12 өнгөний төрөл" },
  { href: "/#privacy", label: "Нууцлал" },
  { href: "/#faq", label: "Түгээмэл асуулт" },
];

export function SiteHeader({ cta = true }: { cta?: boolean }) {
  const accounts = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/70 bg-[var(--bg)]/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-4 whitespace-nowrap text-sm text-neutral-600 min-[1100px]:flex xl:gap-6" aria-label="Үндсэн цэс">
          {NAV.map((n) => <a key={n.href} href={n.href} className="hover:text-neutral-900">{n.label}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          {accounts && (
            <Link href="/account" className="hidden whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-[var(--petal)] sm:block">
              Миний профайл
            </Link>
          )}
          {cta && (
            <Link href="/analyze" className="whitespace-nowrap rounded-full bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--brand-dark)]">
              <span className="sm:hidden">Эхлэх</span>
              <span className="hidden sm:inline">Өнгөө тодорхойлох</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-neutral-200 bg-white/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] sm:px-6">
        <div>
          <Logo className="h-12" />
          <p className="mt-4 max-w-xs text-sm text-neutral-600">
            Хувийн өнгөө тодорхойлох боломжийг хүн бүрт хялбар, найдвартайгаар хүргэдэг вэб сайт.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold">UColor</p>
          <ul className="mt-3 space-y-2 text-sm text-neutral-600">
            <li><Link href="/analyze" className="hover:text-neutral-900">Өнгөө тодорхойлох</Link></li>
            <li><a href="/#how" className="hover:text-neutral-900">Хэрхэн тодорхойлдог вэ</a></li>
            <li><a href="/#seasons" className="hover:text-neutral-900">12 өнгөний төрөл</a></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Мэдээлэл</p>
          <ul className="mt-3 space-y-2 text-sm text-neutral-600">
            <li><a href="/#faq" className="hover:text-neutral-900">Түгээмэл асуулт</a></li>
            <li><Link href="/terms" className="hover:text-neutral-900">Үйлчилгээний нөхцөл</Link></li>
            <li><Link href="/privacy" className="hover:text-neutral-900">Нууцлалын бодлого</Link></li>
            <li><Link href="/refund" className="hover:text-neutral-900">Төлбөр буцаалт</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Холбоо барих</p>
          <ul className="mt-3 space-y-2 text-sm text-neutral-600">
            <li><a href={`mailto:${BUSINESS.email}`} className="break-all hover:text-neutral-900">{BUSINESS.email}</a></li>
            {BUSINESS.phone && <li><a href={`tel:${BUSINESS.phone.replace(/[^\d+]/g, "")}`} className="hover:text-neutral-900">{BUSINESS.phone}</a></li>}
            <li><Link href="/contact" className="hover:text-neutral-900">Санал, гомдол илгээх</Link></li>
          </ul>
          {paymentsEnabled() && (
            <p className="mt-4 flex items-center gap-2 text-xs text-neutral-500">Төлбөр: <QPayLogo className="h-5" /></p>
          )}
        </div>
      </div>
      <div className="border-t border-neutral-200 px-4 py-5 text-center text-xs text-neutral-500">
        © {new Date().getFullYear()} UColor · Таны зураг таны төхөөрөмжөөс гарахгүй
      </div>
    </footer>
  );
}
