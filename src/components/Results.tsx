"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Products from "./Products";
import SavePanel from "./SavePanel";
import EmailStatus from "./EmailStatus";
import BuyBook from "./BuyBook";
import { BOOK_LIST_PRICE, BOOK_PRICE, mnt, onSale, paymentsEnabled } from "@/lib/business";
import { Mascot } from "./Mascot";
import { downloadSeasonBook, listFavorites, listMyOrders, setFavorite, useSession } from "@/lib/account";
import type { Session } from "@supabase/supabase-js";
import { SEASONS, METALS, SeasonId } from "@/lib/palettes";
import { colorName, textOn } from "@/lib/color";
import type { AnalysisResult } from "@/lib/analyze";
import { encodeShare } from "@/lib/share";
import type { ResultPayload } from "@/lib/resultTypes";
import { exportPaletteCard } from "@/lib/exportCard";

/** The photo's measurements with the server's verdict on top (traits here are the photo blended with the quiz). */
export interface ResultAnalysis extends AnalysisResult {
  confidence: number;
  quiz: { answered: number; photoSeason: SeasonId };
}

/** An unlocked result. It exists in the browser only after /api/result said so (or a share link carried it). */
export interface ResultView {
  season: SeasonId;
  runnerUp: SeasonId;
  skinHex: string;
  undertone: string;
  depthLabel: string;
  analysis?: ResultAnalysis; // absent when opened from a share link
  /** /api/result unlocked this one, so the order list needs no second check. */
  verified?: boolean;
}

/** A result that is still locked. By design it has no season, runner-up, traits or colors, so none can leak. */
export interface LockedView {
  locked: true;
  /** The numbers to buy with. Absent for a shared link. */
  payload?: ResultPayload;
  /** What BuyBook parks in sessionStorage for the sign-in round-trip. */
  resume: string;
}

export default function Results({ view, portrait, onRestart, onDeletePhoto, onPaid }: {
  view: ResultView | LockedView;
  portrait: string | null;
  onRestart: () => void;
  onDeletePhoto: () => void;
  /** Called when a purchase completes: the page asks the server for the unlocked result. */
  onPaid: () => void;
}) {
  if ("locked" in view) {
    return <Locked view={view} portrait={portrait} checking={false} onRestart={onRestart} onDeletePhoto={onDeletePhoto} onPaid={onPaid} />;
  }
  return <ResultsOpen view={view} portrait={portrait} onRestart={onRestart} onDeletePhoto={onDeletePhoto} onPaid={onPaid} />;
}

function ResultsOpen({ view, portrait, onRestart, onDeletePhoto, onPaid }: {
  view: ResultView;
  portrait: string | null;
  onRestart: () => void;
  onDeletePhoto: () => void;
  onPaid: () => void;
}) {
  const [seasonId, setSeasonId] = useState<SeasonId>(view.season);
  const s = SEASONS[seasonId];
  const [good, setGood] = useState(s.accents[0]);
  const [bad, setBad] = useState(s.avoid[0]);
  const [toast, setToast] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const session = useSession();
  const [favs, setFavs] = useState<Set<string> | null>(null);
  const drapeRef = useRef<HTMLElement>(null);
  const [paid, paidSeasons, recheckPaid] = usePaid(session);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    if (session) listFavorites().then((f) => setFavs(new Set(f))).catch(() => setFavs(null));
    else setFavs(null);
  }, [session]);

  const toggleFav = async (hex: string) => {
    if (!favs) return;
    const on = !favs.has(hex);
    const next = new Set(favs); if (on) next.add(hex); else next.delete(hex);
    setFavs(next);
    try { await setFavorite(hex, on); flash(on ? "Дуртай өнгөнд нэмэгдлээ" : "Хасагдлаа"); }
    catch { setFavs(favs); flash("Хадгалж чадсангүй"); }
  };

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 1600); };
  const copy = async (text: string, msg = `${text} хуулагдлаа`) => {
    try { await navigator.clipboard.writeText(text); flash(msg); } catch { flash("Хуулж чадсангүй"); }
  };

  const switchSeason = (id: SeasonId) => {
    setSeasonId(id); setGood(SEASONS[id].accents[0]); setBad(SEASONS[id].avoid[0]);
  };

  const share = async () => {
    const url = encodeShare({ season: seasonId, runnerUp: view.runnerUp, skinHex: view.skinHex, undertone: view.undertone, depthLabel: view.depthLabel });
    if (navigator.share) {
      try { await navigator.share({ title: `Миний өнгө: ${s.name}`, url }); return; } catch { /* cancelled */ }
    }
    copy(url, "Холбоос хуулагдлаа (зураг агуулаагүй)");
  };

  const a = view.analysis;
  const conf = a ? Math.round(a.confidence * 100) : null;

  // Paid mode: nothing about the result is shown until this season's book is paid for.
  if (paid === undefined || (paid !== true && !view.verified)) {
    return (
      <Locked view={{ locked: true, resume: location.hash }} portrait={portrait} checking={paid === undefined}
        onRestart={onRestart} onDeletePhoto={onDeletePhoto} onPaid={() => { recheckPaid(); onPaid(); }} />
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      {a && !a.lighting.ok && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 pr-4 text-sm text-amber-900">
          <Mascot pose="look" scarf="#C2456E" className="h-20 shrink-0" />
          <div>
            <p className="font-semibold">Гэрэлтүүлгийн анхааруулга — үр дүн бага зэрэг зөрөх магадлалтай</p>
            <ul className="mt-1 list-disc pl-5">{a.lighting.issues.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        </div>
      )}

      {/* Paid mode: the season just bought already came by email with the receipt; any other season is emailed here. */}
      {a && (!paymentsEnabled() || !paidSeasons.has(view.season)) && <EmailStatus view={view} />}

      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* Drape comparison */}
        <section ref={drapeRef} className="scroll-mt-20">
          <div className="grid grid-cols-2 gap-3">
            <Drape portrait={portrait} skin={view.skinHex} color={good} label="Тохирох" tone="good" />
            <Drape portrait={portrait} skin={view.skinHex} color={bad} label="Зайлсхийх" tone="bad" />
          </div>
          <p className="mt-3 text-center text-sm text-neutral-500">
            Доорх өнгөн дээр дарж өөрийн зураг дээр турш. Саарал болон тод өнгийг харьцуул.
          </p>
          {portrait && (
            <button onClick={onDeletePhoto} className="mx-auto mt-2 block text-xs text-neutral-400 underline hover:text-neutral-600">
              Зургийг одоо устгах
            </button>
          )}
        </section>

        {/* Summary */}
        <section>
          <div className="mb-4 flex items-end gap-3">
            <Mascot pose={seasonId === view.season ? "cheer" : "idle"} scarf={good} className="h-24 sm:h-28" />
            <p className="mb-4 rounded-2xl rounded-bl-md bg-white px-4 py-3 text-sm font-medium text-neutral-800 shadow-sm ring-1 ring-neutral-200">
              {seasonId === view.season ? <>Баяр хүргэе! Та бол <b>{s.name}</b>. Миний ороолт шиг өнгөнүүд танд зохино.</> : <>Энэ бол <b>{s.name}</b> төрлийн палитр.</>}
            </p>
          </div>
          <p className="text-sm font-semibold uppercase tracking-wider text-[var(--brand)]">{s.family} · таны өнгөний төрөл</p>
          <h2 className="font-display mt-1 text-4xl font-semibold tracking-tight">{s.name}</h2>
          <p className="mt-2 text-neutral-600">{s.summary}</p>

          <div className="mt-5 grid grid-cols-3 gap-2 text-sm">
            <Trait label="Арьс" value={view.depthLabel} swatch={view.skinHex} />
            <Trait label="Суурь өнгө" value={view.undertone} />
            <Trait label="Ялгарал" value={a ? (a.traits.clarity > 0.25 ? "Өндөр" : a.traits.clarity < -0.25 ? "Зөөлөн" : "Дунд") : "—"} />
          </div>

          {conf != null && (
            <p className="mt-4 text-sm text-neutral-500">
              Итгэлцэл {conf}% · хоёрдугаар магадлал:{" "}
              <button className="font-medium text-neutral-800 underline" onClick={() => switchSeason(view.runnerUp)}>
                {SEASONS[view.runnerUp].name}
              </button>
              {a && <> · {Math.round(a.ms)} мс</>}
            </p>
          )}
          {a?.quiz && (
            <p className="mt-1 text-xs text-neutral-500">
              Зургийн шинжилгээ + {a.quiz.answered} асуултын хариултыг нэгтгэсэн
              {a.quiz.photoSeason !== view.season && SEASONS[a.quiz.photoSeason] && (
                <> · зөвхөн зургаар: {SEASONS[a.quiz.photoSeason].name}</>
              )}
            </p>
          )}
          {seasonId !== view.season && (
            <button onClick={() => switchSeason(view.season)} className="mt-2 text-sm font-medium text-[var(--brand)] underline">
              ← Миний үр дүн ({SEASONS[view.season].name}) руу буцах
            </button>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {paymentsEnabled() ? (
              <button disabled={pdfBusy}
                onClick={async () => {
                  setPdfBusy(true);
                  try { await downloadSeasonBook(seasonId); } catch (e) { flash((e as Error).message); }
                  setPdfBusy(false);
                }}
                className="rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
                {pdfBusy ? "Бэлдэж байна…" : "Өнгөний ном татах (PDF)"}
              </button>
            ) : (
              <a href={`/api/book?season=${seasonId}`} download
                className="rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                Өнгөний ном татах (PDF)
              </a>
            )}
            <button onClick={() => exportPaletteCard(seasonId, view.skinHex, view.undertone)}
              className="rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-50">
              Карт (PNG)
            </button>
            <button onClick={share} className="rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-50">
              Хуваалцах
            </button>
            <button onClick={onRestart} className="rounded-full px-5 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
              Дахин шинжлэх
            </button>
          </div>
        </section>
      </div>

      <Palette title="Суурь (саармаг) өнгө" hint="Хувцасны үндсэн хэсэг: пальто, өмд, цүнх" colors={s.neutrals} selected={good} onPick={setGood} onCopy={copy} favs={favs} onFav={toggleFav} />
      <Palette title="Тодотгох өнгө" hint="Цамц, ороолт, уруулын будаг — нүүрэнд ойр өмсөхөд" colors={s.accents} selected={good} onPick={setGood} onCopy={copy} favs={favs} onFav={toggleFav} />

      <section className="mt-8">
        <h3 className="text-lg font-semibold">Гоёл чимэглэлийн металл</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {(Object.keys(METALS) as (keyof typeof METALS)[]).map((m) => {
            const rank = s.metals.indexOf(m);
            return (
              <div key={m} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${rank < 0 ? "opacity-40" : ""}`}>
                <span className="h-6 w-6 rounded-full" style={{ background: METALS[m].gradient }} />
                {METALS[m].name}
                {rank === 0 && <span className="text-xs font-semibold text-[var(--brand)]">Хамгийн сайн</span>}
              </div>
            );
          })}
        </div>
      </section>

      <Palette title="Зайлсхийх өнгө" hint="Нүүрийг цонхигор, ядарсан харагдуулдаг" colors={s.avoid} selected={bad} onPick={setBad} onCopy={copy} avoid />

      <Products seasonId={seasonId} onTry={(hex) => { setGood(hex); drapeRef.current?.scrollIntoView({ behavior: "smooth" }); }} />

      <SavePanel view={view} />

      <section className="mt-10 border-t pt-6">
        <button onClick={() => setShowAll((v) => !v)} className="text-sm font-medium text-neutral-600 underline">
          {showAll ? "Нуух" : "Бусад 11 улирлыг үзэх"}
        </button>
        {showAll && (
          <div className="mt-3 flex flex-wrap gap-2">
            {(Object.keys(SEASONS) as SeasonId[]).map((id) => (
              <button key={id} onClick={() => switchSeason(id)}
                className={`rounded-full border px-3 py-1.5 text-sm ${id === seasonId ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "hover:bg-neutral-50"}`}>
                {SEASONS[id].name}
              </button>
            ))}
          </div>
        )}
      </section>

      {toast && (
        <div className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit rounded-full bg-neutral-900 px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>
      )}
    </div>
  );
}

function Trait({ label, value, swatch }: { label: string; value: string; swatch?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-neutral-200">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 font-semibold">
        {swatch && <span className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: swatch }} />}
        {value}
      </p>
    </div>
  );
}

function Drape({ portrait, skin, color, label, tone }: { portrait: string | null; skin: string; color: string; label: string; tone: "good" | "bad" }) {
  return (
    <figure className="relative aspect-[3/4] overflow-hidden rounded-3xl bg-neutral-200 ring-1 ring-black/5">
      {portrait ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={portrait} alt="Таны хөрөг" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full">
          <rect width="300" height="400" fill="#EDEAE6" />
          <rect x="128" y="230" width="44" height="60" fill={skin} />
          <ellipse cx="150" cy="160" rx="72" ry="92" fill={skin} />
        </svg>
      )}
      {/* fabric drape across the shoulders */}
      <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d="M0 400 L0 318 C40 292 92 282 122 280 C136 300 164 300 178 280 C208 282 260 292 300 318 L300 400 Z"
          fill={color} style={{ transition: "fill 250ms ease" }} />
      </svg>
      <figcaption className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold ${tone === "good" ? "bg-white/90 text-green-700" : "bg-white/90 text-red-700"}`}>
        {tone === "good" ? "✓ " : "✕ "}{label}
      </figcaption>
      <span className="absolute bottom-3 left-3 rounded-full px-2 py-0.5 font-mono text-[11px]" style={{ color: textOn(color).color }}>
        {color}
      </span>
    </figure>
  );
}

function Palette({ title, hint, colors, selected, onPick, onCopy, avoid, favs, onFav }: {
  title: string; hint: string; colors: string[]; selected: string;
  onPick: (c: string) => void; onCopy: (t: string, m?: string) => void; avoid?: boolean;
  favs?: Set<string> | null; onFav?: (hex: string) => void;
}) {
  const named = useMemo(() => colors.map((hex) => ({ hex, name: colorName(hex), t: textOn(hex) })), [colors]);
  return (
    <section className="mt-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="text-sm text-neutral-500">{hint}</p>
        </div>
        <button onClick={() => onCopy(colors.join(", "), "Бүх hex код хуулагдлаа")}
          className="shrink-0 text-sm font-medium text-neutral-600 underline">Бүгдийг хуулах</button>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        {named.map(({ hex, name, t }) => (
          <li key={hex}>
            <div className={`group relative overflow-hidden rounded-2xl ring-1 ring-black/10 transition ${selected === hex ? "ring-2 ring-offset-2 ring-[var(--brand)]" : ""}`}>
              <button onClick={() => onPick(hex)} aria-label={`${name} ${hex} өнгийг турших`}
                className="flex aspect-square w-full flex-col justify-between p-2.5 text-left sm:aspect-[4/3]" style={{ background: hex, color: t.color }}>
                <span className="pr-7 text-xs font-medium leading-tight">{name}</span>
                <span className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <span className="font-mono">{hex}</span>
                  <span title={`WCAG тодосгол ${t.ratio.toFixed(1)}:1`} className="whitespace-nowrap rounded px-1 text-[10px] font-semibold" style={{ border: `1px solid ${t.color}55` }}>{t.grade}</span>
                </span>
              </button>
              <button onClick={() => onCopy(hex)} aria-label={`${hex} хуулах`} title="Hex хуулах"
                className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white/85 text-neutral-800 shadow-sm">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                  <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              </button>
              {favs && onFav && (
                <button onClick={() => onFav(hex)} aria-label={favs.has(hex) ? `${hex} дуртайгаас хасах` : `${hex} дуртайд нэмэх`} aria-pressed={favs.has(hex)}
                  className="absolute right-1.5 top-9 grid h-6 w-6 place-items-center rounded-full bg-white/85 text-sm shadow-sm">
                  <span className={favs.has(hex) ? "text-amber-500" : "text-neutral-400"}>{favs.has(hex) ? "★" : "☆"}</span>
                </button>
              )}
              {avoid && <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,transparent_48%,rgba(255,255,255,0.7)_49%,rgba(255,255,255,0.7)_51%,transparent_52%)]" />}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Has the signed-in user paid (once, for any season)? One payment unlocks every season.
 * `true` outside paid mode, `undefined` while checking. Also returns the seasons whose book was
 * bought (their PDF already came with the receipt email) and a function to check again.
 */
function usePaid(session: Session | null | undefined): [boolean | undefined, Set<SeasonId>, () => void] {
  const [paid, setPaid] = useState<boolean | undefined>(paymentsEnabled() ? undefined : true);
  const [seasons, setSeasons] = useState<Set<SeasonId>>(new Set());
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!paymentsEnabled()) return;
    if (session === undefined) return;
    if (!session) { setPaid(false); return; }
    let alive = true;
    listMyOrders()
      .then((orders) => {
        if (!alive) return;
        const done = orders.filter((o) => o.status === "paid");
        setSeasons(new Set(done.map((o) => o.season)));
        setPaid(done.length > 0);
      })
      .catch(() => alive && setPaid(false));
    return () => { alive = false; };
  }, [session, tick]);
  return [paid, seasons, () => setTick((t) => t + 1)];
}

/** What a visitor sees before paying: no season, colors or traits — only the offer. */
function Locked({ view, portrait, checking, onRestart, onDeletePhoto, onPaid }: {
  view: LockedView;
  portrait: string | null;
  checking: boolean;
  onRestart: () => void;
  onDeletePhoto: () => void;
  onPaid: () => void;
}) {
  const [buying, setBuying] = useState(false);
  if (checking) return <p className="py-16 text-center text-sm text-neutral-400">Ачаалж байна…</p>;
  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-neutral-200 sm:p-8">
        <Mascot pose="cheer" scarf="#C2456E" className="mx-auto h-28" />
        <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight">Таны үр дүн бэлэн боллоо!</h2>
        <p className="mt-2 text-neutral-600">Төлбөр төлсний дараа бүх үр дүн тань шууд нээгдэнэ.</p>
        <BlurredPreview />
        <p className="mt-4 text-sm text-neutral-600">
          Өнгөний төрөл, палитр, зайлсхийх өнгө, металл — мөн 11 хуудас өнгөний ном (PDF) имэйлээр ирнэ.
        </p>
        <button onClick={() => setBuying(true)}
          className="mt-6 w-full rounded-full bg-[var(--brand)] px-6 py-3.5 font-semibold text-white transition hover:opacity-90">
          Үр дүнгээ нээх · {onSale() && <s className="mr-1 font-normal opacity-70">{mnt(BOOK_LIST_PRICE)}</s>}{mnt(BOOK_PRICE)}
        </button>
        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
          <button onClick={onRestart} className="text-neutral-500 underline hover:text-neutral-700">Дахин шинжлэх</button>
          {portrait && <button onClick={onDeletePhoto} className="text-neutral-500 underline hover:text-neutral-700">Зургийг одоо устгах</button>}
        </div>
      </div>
      {buying && (
        <BuyBook payload={view.payload} resume={view.resume} onPaid={onPaid} onClose={() => setBuying(false)} />
      )}
    </div>
  );
}

/* Decoy colors for the blurred preview. Fixed and the same for everyone, mixed from all four seasons,
   so nothing here hints at the visitor's own result (the real one is never in the browser before payment). */
const DECOY = ["#E8A87C", "#9CB4CC", "#C06C84", "#6C8E5E", "#F3D9A4", "#7D5A50", "#B8A9C9", "#2F4858", "#E07A5F", "#81B29A", "#D4A5A5", "#3D405B"];

/** A blurred stand-in for the result card: shape of what they will get, no real content. */
function BlurredPreview() {
  return (
    <div className="relative mt-6 overflow-hidden rounded-2xl ring-1 ring-neutral-200">
      <div aria-hidden className="pointer-events-none select-none p-5 blur-[4px]">
        <div className="mx-auto h-6 w-44 rounded-full bg-neutral-300" />
        <div className="mx-auto mt-2 h-3 w-28 rounded-full bg-neutral-200" />
        <div className="mt-5 grid grid-cols-6 gap-2">
          {DECOY.map((c) => <div key={c} className="aspect-square rounded-lg" style={{ background: c }} />)}
        </div>
        <div className="mt-4 flex justify-center gap-2">
          {["#D4AF37", "#C0C0C0", "#B87333"].map((c) => <div key={c} className="h-6 w-14 rounded-full" style={{ background: c }} />)}
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-2.5 w-full rounded-full bg-neutral-200" />
          <div className="h-2.5 w-4/5 rounded-full bg-neutral-200" />
        </div>
      </div>
      <div className="absolute inset-0 grid place-items-center bg-white/20">
        <span className="whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-neutral-700 shadow-sm ring-1 ring-neutral-200">
          Төлбөр төлсний дараа нээгдэнэ
        </span>
      </div>
    </div>
  );
}
