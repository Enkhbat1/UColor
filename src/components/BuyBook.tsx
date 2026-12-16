"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { bookOrderStatus, createBookOrder, downloadPaidBook, useSession, PublicOrder } from "@/lib/account";
import { BOOK_LIST_PRICE, BOOK_PRICE, BUSINESS, REFUND, mnt, onSale, salePercent } from "@/lib/business";
import { SEASONS } from "@/lib/palettes";
import type { ResultPayload } from "@/lib/resultTypes";
import SignIn from "./SignIn";
import QPayLogo from "./QPayLogo";

/**
 * Checkout dialog for the paid result + PDF color book: sign in → accept terms → QPay QR / bank app → download.
 * The color type is never known here before payment: the order is made from the numbers and the server
 * works the season out; the season appears only on a paid order.
 */
export default function BuyBook({ payload, resume, onClose, onPaid }: {
  /** The numbers behind the result. Absent when the page was opened from a shared link (nothing to buy). */
  payload?: ResultPayload;
  /** What to restore after a sign-in redirect (the numeric payload as JSON, or a share link's hash). */
  resume: string;
  onClose: () => void;
  /** Called once the order is paid (the result page unlocks). */
  onPaid?: () => void;
}) {
  const session = useSession();
  const [accept, setAccept] = useState(false);
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const polls = useRef(0);
  const paidSeason = order?.status === "paid" && order.season ? SEASONS[order.season] : null;

  // Esc closes; a guest's result is parked so it reopens after the sign-in redirect.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    // Signed in without leaving the page (email code) → nothing to resume later.
    if (session === null) sessionStorage.setItem("ucolor:resume", resume);
    else if (session) sessionStorage.removeItem("ucolor:resume");
    // Closing the dialog drops it too. (A Google sign-in leaves the page without unmounting, so it survives that.)
    return () => sessionStorage.removeItem("ucolor:resume");
  }, [session, resume]);

  // While the invoice is open, read the order from our own database every 3 s (up to 15 min). QPay's callback
  // marks it paid there; QPay itself is only asked when the buyer presses the check button.
  useEffect(() => {
    if (order?.status !== "pending") return;
    polls.current = 0;
    const t = setInterval(async () => {
      if (++polls.current > 300) return clearInterval(t);
      try { const o = await bookOrderStatus(order.id); if (o.status !== "pending") setOrder(o); } catch { /* keep polling */ }
    }, 3000);
    return () => clearInterval(t);
  }, [order?.id, order?.status]);

  useEffect(() => {
    if (order?.status === "paid") onPaid?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.status]);

  const start = async () => {
    setBusy(true); setErr(null);
    if (!payload) { setBusy(false); return; }
    try { setOrder(await createBookOrder(payload)); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const checkNow = async () => {
    if (!order) return;
    setBusy(true); setErr(null);
    try {
      const o = await bookOrderStatus(order.id, true);
      setOrder(o);
      if (o.status === "pending") setErr("Төлбөр хараахан орж ирээгүй байна. Төлсөн бол хэдэн секунд хүлээгээд дахин шалгана уу.");
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const download = async () => {
    if (!order) return;
    setBusy(true); setErr(null);
    try { await downloadPaidBook(order.id); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="buybook-title" onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand)]">{paidSeason ? "Хувийн өнгөний ном · PDF" : "Үр дүн + өнгөний ном (PDF)"}</p>
            <h2 id="buybook-title" className="font-display mt-1 text-2xl font-semibold">{paidSeason ? paidSeason.name : "Таны өнгөний үр дүн"}</h2>
          </div>
          <button onClick={onClose} aria-label="Хаах" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl text-neutral-500 hover:bg-neutral-100">×</button>
        </div>

        {session === undefined ? (
          <p className="py-10 text-center text-sm text-neutral-400">Ачаалж байна…</p>
        ) : !session ? (
          <div className="mt-4">
            <p className="text-sm text-neutral-600">
              Худалдан авалтын баримт, номоо дахин татах эрхийг таны бүртгэлд хадгална. Тиймээс эхлээд нэвтэрнэ үү — таны үр дүн хадгалагдана.
            </p>
            <div className="mt-5"><SignIn compact next="/analyze" /></div>
          </div>
        ) : !order && !payload ? (
          <p className="mt-4 text-sm text-neutral-600">Төлбөр төлөгдөөгүй байна. Эхлээд өөрийн шинжилгээгээ хийж, дараа нь үр дүнгээ нээнэ үү.</p>
        ) : !order ? (
          <div className="mt-4">
            <ul className="space-y-1.5 text-sm text-neutral-700">
              <li>• Таны улирал, палитр, металл, зайлсхийх өнгө — сайт дээр шууд нээгдэнэ</li>
              <li>• 11 хуудас: палитр, хувцас, үс, нүүр будалт, хумс, хослол, халаасны карт</li>
              <li>• Таны нэр бичигдсэн, A4 хэвлэхэд бэлэн</li>
              <li>• Төлсний дараа шууд татаж авах + <b>{session.user.email}</b> руу имэйлээр</li>
              <li>• «Миний профайл»-аас хүссэн үедээ дахин татна</li>
            </ul>
            <div className="mt-5 flex items-baseline justify-between rounded-2xl bg-[var(--bg)] px-4 py-3">
              <span className="text-sm text-neutral-600">Үнэ</span>
              <span className="flex items-baseline gap-2">
                {onSale() && <>
                  <span className="rounded-full bg-[var(--brand)] px-2 py-0.5 text-xs font-semibold text-white">-{salePercent()}%</span>
                  <s className="text-sm text-neutral-400">{mnt(BOOK_LIST_PRICE)}</s>
                </>}
                <span className="text-2xl font-bold">{mnt(BOOK_PRICE)}</span>
              </span>
            </div>
            <label className="mt-4 flex items-start gap-3 text-sm text-neutral-700">
              <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />
              <span>
                <Link href="/terms" target="_blank" className="font-medium text-[var(--brand)] underline">Үйлчилгээний нөхцөл</Link>,{" "}
                <Link href="/refund" target="_blank" className="font-medium text-[var(--brand)] underline">төлбөр буцаалтын журам</Link>,{" "}
                <Link href="/privacy" target="_blank" className="font-medium text-[var(--brand)] underline">нууцлалын бодлого</Link>-той танилцаж, зөвшөөрч байна.
                Дижитал бүтээгдэхүүн тул татаж авсны дараа зөвхөн журамд заасан тохиолдолд ({REFUND.requestDays} хоногийн дотор) буцаана.
              </span>
            </label>
            <button disabled={!accept || busy} onClick={start}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40">
              {busy ? "Нэхэмжлэх үүсгэж байна…" : <>Төлөх · <span className="rounded bg-white px-1.5 py-0.5 text-[var(--fg)]"><QPayLogo className="h-4" /></span></>}
            </button>
          </div>
        ) : order.status === "paid" ? (
          <div className="mt-4 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-green-100 text-2xl">✓</div>
            <p className="mt-3 font-semibold">Төлбөр баталгаажлаа. Баярлалаа!</p>
            <p className="mt-1 text-sm text-neutral-600">Номыг баримтын хамт <b>{session.user.email}</b> руу илгээлээ.</p>
            <p className="mt-1 text-xs text-neutral-500">Захиалга: {order.orderNo} · {mnt(order.amount)}</p>
            <button disabled={busy} onClick={download}
              className="mt-5 w-full rounded-full bg-[var(--brand)] px-5 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
              {busy ? "Бэлтгэж байна…" : "Номоо татах (PDF)"}
            </button>
          </div>
        ) : order.status === "pending" && order.invoice ? (
          <div className="mt-4">
            <p className="text-sm text-neutral-600">Банкны аппаараа QR кодыг уншуулж, <b>{mnt(order.amount)}</b> төлнө үү. Төлбөр орж ирмэгц автоматаар шалгана.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/png;base64,${order.invoice.qrImage}`} alt="QPay QR код" className="mx-auto mt-4 h-56 w-56 rounded-xl ring-1 ring-neutral-200" />
            <p className="mt-2 flex items-center justify-center gap-2 text-xs text-neutral-500">
              <QPayLogo className="h-4" /> · Захиалга {order.orderNo}
            </p>
            {order.invoice.banks.length > 0 && (
              <>
                <p className="mt-5 text-sm font-semibold">Утсан дээрээ бол банкны аппаа сонгоно уу</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {order.invoice.banks.map((b) => (
                    <a key={b.name + b.link} href={b.link} className="flex flex-col items-center gap-1 rounded-xl p-2 text-center text-[11px] leading-tight text-neutral-700 hover:bg-neutral-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.logo} alt="" className="h-10 w-10 rounded-lg object-contain" loading="lazy" />
                      {b.name}
                    </a>
                  ))}
                </div>
              </>
            )}
            <button disabled={busy} onClick={checkNow}
              className="mt-5 w-full rounded-full border border-neutral-300 px-5 py-3 text-sm font-semibold hover:bg-neutral-50 disabled:opacity-50">
              {busy ? "Шалгаж байна…" : "Төлбөр шалгах"}
            </button>
          </div>
        ) : (
          <p className="mt-4 text-sm text-neutral-600">Энэ захиалга идэвхгүй болсон байна. Цонхоо хаагаад дахин оролдоно уу.</p>
        )}

        {err && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
        <p className="mt-5 text-center text-xs text-neutral-400">
          Асуудал гарвал: <Link href="/contact" className="underline">{BUSINESS.email}</Link>{BUSINESS.phone && ` · ${BUSINESS.phone}`}
        </p>
      </div>
    </div>
  );
}
