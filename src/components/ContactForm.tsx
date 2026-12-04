"use client";
import { useState } from "react";
import { supabase } from "@/lib/account";

const TOPICS = [
  ["question", "Асуулт"],
  ["payment", "Төлбөр"],
  ["refund", "Төлбөр буцаалт"],
  ["complaint", "Гомдол"],
  ["other", "Бусад"],
] as const;

export default function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    try {
      const sb = await supabase();
      const token = sb ? (await sb.auth.getSession()).data.session?.access_token : undefined;
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch { /* guest */ }
    try {
      const res = await fetch("/api/contact", { method: "POST", headers, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Илгээж чадсангүй.");
      setConfirmed(Boolean(j.confirmed));
      setDone(j.ticketNo ?? "");
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  if (done !== null) {
    return (
      <div role="status" className="rounded-2xl bg-green-50 p-5 text-green-900 ring-1 ring-green-200">
        <p className="font-semibold">Хүсэлтийг хүлээн авлаа{done && <> — дугаар <b>{done}</b></>}.</p>
        <p className="mt-1 text-sm">
          {confirmed ? "Таны имэйл рүү баталгаажуулах захидал илгээлээ. " : "Энэ дугаарыг тэмдэглэж аваарай. "}
          Бид таны бичсэн имэйл хаягаар удахгүй хариу өгнө.
        </p>
      </div>
    );
  }

  const field = "mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm focus:border-[var(--brand)] focus:outline-none";
  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl bg-white p-5 ring-1 ring-neutral-200 sm:grid-cols-2">
      <label className="text-sm font-medium">Нэр *<input name="name" required maxLength={100} className={field} /></label>
      <label className="text-sm font-medium">Имэйл *<input name="email" type="email" required maxLength={200} className={field} /></label>
      <label className="text-sm font-medium">Утас<input name="phone" type="tel" maxLength={30} className={field} /></label>
      <label className="text-sm font-medium">Сэдэв *
        <select name="topic" required defaultValue="question" className={field}>
          {TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-2">Захиалгын дугаар (төлбөртэй холбоотой бол)
        <input name="orderNo" placeholder="UC-20261204-XXXXX" maxLength={40} className={field} />
      </label>
      <label className="text-sm font-medium sm:col-span-2">Агуулга *
        <textarea name="message" required maxLength={4000} rows={6} className={field} />
      </label>
      {/* Honeypot for bots; hidden from people. */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{err}</p>}
      <button disabled={busy} className="rounded-full bg-[var(--brand)] px-6 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 sm:col-span-2 sm:justify-self-start">
        {busy ? "Илгээж байна…" : "Илгээх"}
      </button>
    </form>
  );
}
