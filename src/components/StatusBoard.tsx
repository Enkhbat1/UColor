"use client";
import { useCallback, useEffect, useState } from "react";
import { Mascot } from "./Mascot";

type Check = { ok: boolean; ms?: number; detail: string };
type Health = { status: "healthy" | "degraded"; time: string; checks: Record<string, Check> };

const LABEL: Record<string, string> = {
  website: "Вэбсайт",
  database: "Supabase өгөгдлийн сан",
  auth: "Supabase нэвтрэлт (Google)",
  email: "Имэйл илгээх (Resend)",
};

/** Live health board; refreshes every 30 s. */
export default function StatusBoard() {
  const [h, setH] = useState<Health | null>(null);
  const [down, setDown] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/health", { cache: "no-store" });
      setH(await r.json()); setDown(false);
    } catch { setDown(true); }
    setBusy(false);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const healthy = !down && h?.status === "healthy";
  return (
    <div>
      <div className="flex items-end gap-3">
        <Mascot pose={h || down ? (healthy ? "cheer" : "sad") : "search"} scarf="#C2456E" eager className="h-24" />
        <div className="mb-3">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Системийн төлөв</h1>
          <p className={`mt-1 font-semibold ${!h && !down ? "text-neutral-500" : healthy ? "text-green-700" : "text-red-700"}`}>
            {!h && !down ? "Шалгаж байна…" : healthy ? "● Бүх систем хэвийн ажиллаж байна" : "● Зарим хэсэгт асуудал байна"}
          </p>
        </div>
      </div>

      <ul className="mt-6 divide-y divide-neutral-200 rounded-3xl bg-white ring-1 ring-neutral-200">
        {down ? (
          <li className="p-4 text-sm text-red-700">Сервертэй холбогдож чадсангүй.</li>
        ) : (
          Object.entries(h?.checks ?? {}).map(([k, c]) => (
            <li key={k} className="flex items-center gap-3 p-4">
              <span className={`h-3 w-3 shrink-0 rounded-full ${c.ok ? "bg-green-500" : "bg-red-500"}`} aria-hidden />
              <div className="flex-1">
                <p className="font-medium">{LABEL[k] ?? k}</p>
                <p className="text-sm text-neutral-500">{c.detail}</p>
              </div>
              <span className={`text-sm font-semibold ${c.ok ? "text-green-700" : "text-red-700"}`}>
                {c.ok ? "Хэвийн" : "Алдаатай"}
              </span>
              {c.ms != null && <span className="w-14 text-right text-xs tabular-nums text-neutral-400">{c.ms} мс</span>}
            </li>
          ))
        )}
      </ul>

      <div className="mt-4 flex items-center justify-between text-xs text-neutral-500">
        <span>{h ? `Сүүлд шалгасан: ${new Date(h.time).toLocaleTimeString("mn-MN")} · 30 секунд тутамд шинэчлэгдэнэ` : ""}</span>
        <button onClick={load} disabled={busy} className="rounded-full px-3 py-1 font-semibold text-[var(--brand)] ring-1 ring-[var(--brand)]/30 disabled:opacity-40">
          {busy ? "…" : "Дахин шалгах"}
        </button>
      </div>
    </div>
  );
}
