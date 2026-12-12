"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  accountsEnabled, useSession, signOut, listAnalyses, deleteAnalysis, listFavorites, setFavorite,
  listWardrobe, addWardrobe, removeWardrobe, deleteAllMyData, getConsent, setConsent,
  SavedAnalysis, WardrobeItem, listMyOrders, downloadPaidBook, MyOrder,
} from "@/lib/account";
import { mnt } from "@/lib/business";
import { SEASONS } from "@/lib/palettes";
import { colorName, textOn } from "@/lib/color";
import { matchColor, VERDICT_LABEL, Verdict } from "@/lib/match";
import { encodeShare } from "@/lib/share";
import SignIn from "./SignIn";

const CATEGORIES = ["Цамц", "Өмд / Юбка", "Пальто / Хүрэм", "Даашинз", "Ороолт", "Гутал", "Цүнх", "Бусад"];
const VERDICT_STYLE: Record<Verdict, string> = {
  great: "bg-green-100 text-green-800",
  good: "bg-emerald-50 text-emerald-700",
  neutral: "bg-neutral-100 text-neutral-600",
  avoid: "bg-red-50 text-red-700",
};

export default function Account() {
  const session = useSession();
  const [history, setHistory] = useState<SavedAnalysis[]>([]);
  const [favs, setFavs] = useState<string[]>([]);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [consent, setC] = useState(false);
  const [orders, setOrders] = useState<MyOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [h, f, w, c, o] = await Promise.all([listAnalyses(), listFavorites(), listWardrobe(), getConsent(), listMyOrders()]);
      setHistory(h); setFavs(f); setWardrobe(w); setC(c); setOrders(o); setLoaded(true);
    } catch (e) { setErr((e as Error).message); setLoaded(true); }
  }, []);
  useEffect(() => { if (session) refresh(); }, [session, refresh]);

  if (!accountsEnabled()) {
    return (
      <Box>
        <h1 className="text-2xl font-bold">Бүртгэл идэвхжээгүй байна</h1>
        <p className="mt-2 text-neutral-600">Энэ сервер дээр бүртгэлийн үйлчилгээ тохируулаагүй байна. Та зочин горимоор бүх шинжилгээг хийж, үр дүнгээ PNG картаар татаж болно.</p>
        <Link href="/" className="mt-4 inline-block font-semibold text-[var(--brand)] underline">← Нүүр хуудас</Link>
      </Box>
    );
  }
  if (session === undefined) return <p className="py-20 text-center text-neutral-500">Ачаалж байна…</p>;
  if (!session) {
    return (
      <Box>
        <h1 className="text-2xl font-bold">Нэвтрэх</h1>
        <p className="mb-5 mt-2 text-neutral-600">Нууц үггүй — имэйлээр ирэх кодоор нэвтэрнэ. Анх удаа бол бүртгэл автоматаар үүснэ.</p>
        <SignIn />
      </Box>
    );
  }

  const latest = history[0];
  const seasonId = latest?.season;

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-neutral-500">{session.user.email}</p>
          <h1 className="text-3xl font-bold tracking-tight">Миний профайл</h1>
          {latest && <p className="mt-1 text-neutral-600">Сүүлийн үр дүн: <b>{SEASONS[latest.season].name}</b></p>}
        </div>
        <div className="flex gap-2">
          <Link href="/analyze" className="rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white">Шинэ шинжилгээ</Link>
          <button onClick={() => signOut()} className="rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-semibold">Гарах</button>
        </div>
      </div>
      {err && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">{err}</p>}
      {!loaded && <p className="text-neutral-500">Ачаалж байна…</p>}

      {/* History */}
      <section>
        <h2 className="text-lg font-semibold">Шинжилгээний түүх</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">Хадгалсан шинжилгээ алга. Шинжилгээ хийсний дараа «Түүхэнд хадгалах» дээр дарна уу.</p>
        ) : (
          <ul className="mt-3 divide-y rounded-2xl bg-white ring-1 ring-neutral-200">
            {history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 p-3">
                <span className="h-9 w-9 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: h.skin_hex }} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{SEASONS[h.season].name}</p>
                  <p className="text-xs text-neutral-500">
                    {new Date(h.created_at).toLocaleDateString("mn-MN")} · {h.undertone} · {h.depth_label}
                    {h.confidence != null && ` · ${Math.round(h.confidence * 100)}%`}
                  </p>
                </div>
                <a href={encodeShare({ season: h.season, runnerUp: h.runner_up, skinHex: h.skin_hex, undertone: h.undertone, depthLabel: h.depth_label }).replace(location.origin + "/account", "/analyze")}
                  className="text-sm font-medium text-[var(--brand)] underline">Нээх</a>
                <button onClick={async () => { await deleteAnalysis(h.id); refresh(); }} className="text-sm text-neutral-400 hover:text-red-700" aria-label="Устгах">✕</button>
              </li>
            ))}
          </ul>
        )}
        <label className="mt-3 flex items-center gap-2 text-sm text-neutral-600">
          <input type="checkbox" checked={consent} className="h-4 w-4 accent-[var(--brand)]"
            onChange={async (e) => { const v = e.target.checked; setC(v); await setConsent(v).catch(() => setC(!v)); }} />
          Шинэ шинжилгээг түүхэнд хадгалахыг зөвшөөрөх
        </label>
      </section>

      {/* Favorites */}
      <section>
        <h2 className="text-lg font-semibold">Дуртай өнгө</h2>
        {favs.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">Үр дүнгийн хуудсанд өнгөний ☆ дээр дарж нэмнэ.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {favs.map((hex) => (
              <li key={hex} className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm ring-1 ring-neutral-200">
                <span className="h-7 w-7 rounded-full ring-1 ring-black/10" style={{ background: hex }} />
                <span>{colorName(hex)}</span>
                <button onClick={() => navigator.clipboard?.writeText(hex)} className="font-mono text-xs text-neutral-500" title="Хуулах">{hex}</button>
                <button onClick={async () => { await setFavorite(hex, false); refresh(); }} aria-label="Хасах" className="text-neutral-400 hover:text-red-700">✕</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Wardrobe */}
      <section>
        <h2 className="text-lg font-semibold">Хувцасны шүүгээ</h2>
        <p className="text-sm text-neutral-500">
          Өөрийн хувцасны өнгийг оруулахад {seasonId ? <b>{SEASONS[seasonId].name}</b> : "таны"} палитртай хэр тохирохыг ΔE2000-аар үнэлнэ.
        </p>
        <WardrobeForm onAdd={async (it) => { await addWardrobe(it); refresh(); }} />
        {wardrobe.length > 0 && (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {wardrobe.map((w) => {
              const m = seasonId ? matchColor(w.hex, seasonId) : null;
              return (
                <li key={w.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200">
                  <div className="relative h-20" style={{ background: w.hex }}>
                    <button onClick={async () => { await removeWardrobe(w.id); refresh(); }} aria-label="Устгах"
                      className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-white/85 text-xs">✕</button>
                    <span className="absolute bottom-2 left-2 font-mono text-[11px]" style={{ color: textOn(w.hex).color }}>{w.hex}</span>
                  </div>
                  <div className="p-3">
                    <p className="font-medium leading-tight">{w.name}</p>
                    <p className="text-xs text-neutral-500">{w.category} · {colorName(w.hex)}</p>
                    {m && (
                      <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${VERDICT_STYLE[m.verdict]}`}>
                        {VERDICT_LABEL[m.verdict]} · ΔE {m.dGood.toFixed(1)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {orders.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Миний худалдан авалт</h2>
          <ul className="mt-3 divide-y divide-neutral-200 rounded-2xl bg-white ring-1 ring-neutral-200">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Өнгөний ном — {SEASONS[o.season]?.name ?? o.season}</p>
                  <p className="text-xs text-neutral-500">
                    {o.order_no} · {mnt(o.amount)} · {new Date(o.paid_at ?? o.created_at).toLocaleDateString("mn-MN")}
                    {o.status === "refunded" && <span className="ml-1 font-semibold text-amber-700">· Буцаагдсан</span>}
                  </p>
                </div>
                {o.status === "paid" && (
                  <button onClick={async () => { try { await downloadPaidBook(o.id); } catch (e) { setErr((e as Error).message); } }}
                    className="rounded-full border border-neutral-300 px-4 py-1.5 text-xs font-semibold hover:bg-neutral-50">
                    PDF татах
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-neutral-500">
            Асуулт, буцаалтын хүсэлтээ захиалгын дугаартай нь <Link href="/contact" className="underline">энд</Link> илгээнэ үү.
          </p>
        </section>
      )}

      <section className="border-t pt-6">
        <h2 className="text-sm font-semibold text-neutral-700">Өгөгдөл ба нууцлал</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Бид таны зургийг хэзээ ч хадгалдаггүй. Доорх товч таны бүх түүх, дуртай өнгө, шүүгээ, тохиргоог бүрмөсөн устгана.
          Худалдан авалтын бүртгэлийг хуулийн дагуу хадгалах үүрэгтэй тул устгагдахгүй (<Link href="/privacy" className="underline">дэлгэрэнгүй</Link>).
        </p>
        <button
          onClick={async () => {
            if (!confirm("Таны бүх хадгалсан өгөгдөл бүрмөсөн устгагдана. Үргэлжлүүлэх үү?")) return;
            await deleteAllMyData(); refresh();
          }}
          className="mt-3 rounded-full border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
          Миний бүх мэдээллийг устгах
        </button>
      </section>
    </div>
  );
}

function Box({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-md rounded-3xl bg-white p-6 ring-1 ring-neutral-200">{children}</div>;
}

function WardrobeForm({ onAdd }: { onAdd: (it: { name: string; category: string; hex: string }) => Promise<void> }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [hex, setHex] = useState("#8E9FBC");
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try { await onAdd({ name: name.trim() || category, category, hex: hex.toUpperCase() }); setName(""); } finally { setBusy(false); }
      }}
      className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 ring-1 ring-neutral-200"
    >
      <input type="color" value={hex} onChange={(e) => setHex(e.target.value)} aria-label="Өнгө сонгох"
        className="h-10 w-12 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
      <input value={hex} onChange={(e) => /^#?[0-9a-fA-F]{0,6}$/.test(e.target.value) && setHex(e.target.value.startsWith("#") ? e.target.value : "#" + e.target.value)}
        aria-label="Hex код" className="w-24 rounded-full border border-neutral-300 px-3 py-2 font-mono text-sm" />
      <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Ангилал"
        className="rounded-full border border-neutral-300 bg-white px-3 py-2 text-sm">
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Нэр (жишээ: Цэнхэр пальто)" aria-label="Нэр"
        className="min-w-0 flex-1 rounded-full border border-neutral-300 px-4 py-2 text-sm" />
      <button disabled={busy || !/^#[0-9a-fA-F]{6}$/.test(hex)} className="rounded-full bg-[var(--brand)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">
        Нэмэх
      </button>
    </form>
  );
}
