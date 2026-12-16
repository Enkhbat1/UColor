"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Camera from "./Camera";
import Results, { LockedView, ResultView } from "./Results";
import Quiz from "./Quiz";
import { Mascot, MascotSay } from "./Mascot";
import { Answers } from "@/lib/quiz";
import { loadLandmarker } from "@/lib/face";
import { analyzeCanvas, toCanvas, NoFaceError, AnalysisResult } from "@/lib/analyze";
import { decodeShare } from "@/lib/share";
import { accountsEnabled, fetchResult, useSession } from "@/lib/account";
import { paymentsEnabled } from "@/lib/business";
import { labToHex } from "@/lib/color";
import type { ResultPayload } from "@/lib/resultTypes";
import SignIn from "./SignIn";

type Stage = "start" | "camera" | "analyzing" | "quiz" | "result";
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Crop a 3:4 portrait around the face so the drape sits on the shoulders. */
function portraitURL(src: HTMLCanvasElement, face: AnalysisResult["face"]): Promise<string> {
  const outW = 600, outH = 800;
  const cropH = face.h / 0.48, cropW = cropH * 0.75;
  const cx = face.x + face.w / 2, cy = face.y + face.h / 2;
  const sx = cx - cropW / 2, sy = cy - cropH * 0.38;
  const c = document.createElement("canvas");
  c.width = outW; c.height = outH;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#E7E3DE"; ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(src, sx, sy, cropW, cropH, 0, 0, outW, outH);
  return new Promise((res) => c.toBlob((b) => res(URL.createObjectURL(b!)), "image/jpeg", 0.9));
}

/** The numbers parked across a sign-in redirect (payload JSON); anything malformed is dropped, the server re-checks it anyway. */
function parsePayload(s: string): ResultPayload | null {
  if (!s.startsWith("{")) return null;
  try {
    const p = JSON.parse(s);
    return p && typeof p === "object" && p.skin && typeof p.answers === "object" ? (p as ResultPayload) : null;
  } catch { return null; }
}

export default function App() {
  const [stage, setStage] = useState<Stage>("start");
  const [error, setError] = useState<string | null>(null);
  // The result page shows `view` (unlocked: only after the server says so) or a locked placeholder with no season in it.
  const [view, setView] = useState<ResultView | null>(null);
  const [payload, setPayload] = useState<ResultPayload | null>(null);
  const [locked, setLocked] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [unlockTick, setUnlockTick] = useState(0);
  const [resultErr, setResultErr] = useState<string | null>(null);
  const [portrait, setPortrait] = useState<string | null>(null);
  const [modelReady, setModelReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [photo, setPhoto] = useState<AnalysisResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const session = useSession();
  const [guest, setGuest] = useState(false);
  // With accounts configured, the main flow is: sign in with Gmail → photo → quiz → result emailed.
  const needSignIn = accountsEnabled() && !session && !guest;

  // Warm up the model right away so analysis feels instant; open shared results from the URL hash.
  useEffect(() => {
    loadLandmarker().then(() => setModelReady(true)).catch(() => {});
    // A failed Google sign-in comes back as ?error=…&error_description=… (or in the hash).
    const p = new URLSearchParams(location.search + "&" + location.hash.slice(1));
    if (p.get("error")) {
      setError(`Нэвтэрч чадсангүй (${p.get("error_description") ?? p.get("error")}). Дахин оролдоно уу.`);
      history.replaceState(null, "", location.pathname);
    }
    // A guest who signs in to buy the book comes back here; their result was parked in sessionStorage.
    const resume = sessionStorage.getItem("ucolor:resume");
    if (resume) sessionStorage.removeItem("ucolor:resume");
    const resumed = resume ? parsePayload(resume) : null;
    const shared = decodeShare(location.hash) ?? (resume && !resumed ? decodeShare(resume) : null);
    if (shared) { setView(shared); setStage("result"); }
    else if (resumed) { setPayload(resumed); setStage("result"); }
  }, []);

  // The photo lives only in memory; release it when replaced or when the tab closes.
  useEffect(() => () => { if (portrait) URL.revokeObjectURL(portrait); }, [portrait]);

  const run = useCallback(async (canvas: HTMLCanvasElement) => {
    setError(null);
    setStage("analyzing");
    try {
      const a = await analyzeCanvas(canvas);
      const url = await portraitURL(canvas, a.face);
      setPortrait(url);
      setPhoto(a);
      setStage("quiz"); // the result stays hidden until every question is answered
      history.replaceState(null, "", location.pathname);
      topRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch (e) {
      setError(e instanceof NoFaceError ? e.message : "Шинжилгээ хийхэд алдаа гарлаа. Хөтчөө шинэчлээд дахин оролдоно уу.");
      setStage("start");
      topRef.current?.scrollIntoView({ behavior: "smooth" });
    } finally {
      canvas.width = 0; canvas.height = 0; // drop the full-size pixels immediately
    }
  }, []);

  // Only numbers go to the server; it alone decides the season (and withholds it until the user has paid).
  const finishQuiz = (answers: Answers) => {
    if (!photo) return;
    setView(null); setLocked(false);
    setPayload({ skin: photo.traits.skin, eyeL: photo.eyeL, hairL: photo.hairL, lightingOk: photo.lighting.ok, answers });
    setStage("result");
    topRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Ask the server for the result once we know who is asking. 402 → stay locked (nothing came back to show).
  // Keyed by user id, not the session object: a token refresh must not re-run this (it would re-send the result email).
  const sessionKey = session === undefined ? undefined : session?.user.id ?? null;
  useEffect(() => {
    if (stage !== "result" || !payload) return;
    if (paymentsEnabled()) {
      if (sessionKey === undefined) return;
      if (sessionKey === null) { setView(null); setLocked(true); setResolving(false); return; }
    }
    let alive = true;
    setResolving(true); setResultErr(null);
    fetchResult(payload)
      .then((r) => {
        if (!alive) return;
        setResolving(false);
        if (!r) { setView(null); setLocked(true); return; }
        setLocked(false);
        setView({
          season: r.season, runnerUp: r.runnerUp, skinHex: photo?.skinHex ?? labToHex(payload.skin),
          undertone: r.traits.undertone, depthLabel: r.traits.depthLabel, verified: true,
          analysis: photo ? { ...photo, traits: r.traits, confidence: r.confidence, quiz: { answered: r.answered, photoSeason: r.photoSeason } } : undefined,
        });
      })
      .catch((e: Error) => {
        if (!alive) return;
        setResolving(false);
        setView(null); setLocked(false); // drop the locked view so the error and retry button show (e.g. right after paying)
        setResultErr(e.message);
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, payload, sessionKey, unlockTick]);

  const onFile = useCallback(async (file?: File | null) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError("Зөвхөн JPEG, PNG, WebP зураг оруулна уу.");
    if (file.size > MAX_BYTES) return setError("Зургийн хэмжээ 10 МБ-аас ихгүй байх ёстой.");
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      const c = toCanvas(bmp, bmp.width, bmp.height);
      bmp.close();
      run(c);
    } catch {
      setError("Зургийг уншиж чадсангүй. Өөр зураг оролдоно уу.");
    }
  }, [run]);

  // Paste an image from the clipboard anywhere on the start screen.
  useEffect(() => {
    if (stage !== "start") return;
    const onPaste = (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith("image/"));
      if (f) onFile(f);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [stage, onFile]);

  const restart = () => {
    setPortrait(null); setView(null); setPayload(null); setLocked(false); setResultErr(null); setPhoto(null); setError(null); setStage("start");
    sessionStorage.removeItem("ucolor:resume");
    history.replaceState(null, "", location.pathname);
  };

  return (
    <div ref={topRef} className="scroll-mt-20">
      {stage === "start" && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files[0]); }}
          className={`mx-auto max-w-2xl rounded-[2rem] p-1 transition ${dragging ? "bg-[var(--brand)]/10 ring-2 ring-[var(--brand)]" : ""}`}
        >
          <MascotSay pose={error ? "sad" : "wave"} scarf="#C2456E" size="h-24 sm:h-28" eager className="mx-auto mb-6 w-fit">
            {error ? <span role="alert" className="text-red-800">Өө… {error}</span> : needSignIn ? "Сайн уу! Нэвтэрчихвэл өнгийг тань олоод Gmail рүү тань илгээнэ." : "Сайн уу! Би таны өнгийг олоход тусална. Хоёр минут л болно."}
          </MascotSay>
          <div className="text-center">
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200">
              <span className="h-1.5 w-1.5 rounded-full bg-green-500" /> Зураг таны төхөөрөмжөөс гарахгүй
            </p>
            <h1 className="font-display mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Зургаа оруулаад эхэлцгээе
            </h1>
            <p className="mt-4 text-lg text-neutral-600">
              Өдрийн гэрэлд, будалтгүй, нүүрээ шууд харуулсан зураг хамгийн нарийвчлалтай.
            </p>
          </div>

          {needSignIn ? (
            <div className="mx-auto mt-8 max-w-sm rounded-3xl bg-white p-6 text-center ring-1 ring-neutral-200">
              <p className="font-semibold">Эхлээд Gmail-ээрээ нэвтэрнэ үү</p>
              <p className="mt-1 text-sm text-neutral-500">Шинжилгээ дуусмагц таны өнгөний палитрыг Gmail рүү тань шууд илгээнэ.</p>
              <div className="mt-5">{session === undefined ? <p className="text-sm text-neutral-400">Ачаалж байна…</p> : <SignIn compact next="/analyze" />}</div>
              <button onClick={() => setGuest(true)} className="mt-5 text-xs text-neutral-400 underline hover:text-neutral-600">
                Нэвтрэхгүйгээр үргэлжлүүлэх (үр дүн имэйлээр ирэхгүй)
              </button>
            </div>
          ) : (<>
          {session?.user.email && (
            <p className="mt-6 text-center text-sm text-neutral-600">
              ✉️ Үр дүн <b>{session.user.email}</b> руу ирнэ
            </p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button onClick={() => { setError(null); setStage("camera"); }}
              className="flex items-center justify-center gap-3 rounded-2xl bg-[var(--brand)] px-6 py-5 text-lg font-semibold text-white shadow-sm transition hover:bg-[var(--brand-dark)] active:scale-[0.99]">
              <CameraIcon /> Камераар шалгах
            </button>
            <button onClick={() => fileRef.current?.click()}
              className="flex items-center justify-center gap-3 rounded-2xl bg-white px-6 py-5 text-lg font-semibold ring-1 ring-neutral-300 transition hover:bg-neutral-50 active:scale-[0.99]">
              <UploadIcon /> Зураг оруулах
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <p className="mt-3 text-center text-sm text-neutral-500">
            Эсвэл зургаа энд чирж оруулах / буулгах (Ctrl+V) · JPEG, PNG, WebP · 10 МБ хүртэл
          </p>
          </>)}

          <ol className="mt-10 grid gap-4 text-sm sm:grid-cols-3">
            {[
              ["1", "Зураг", "Камераар авах эсвэл бэлэн зургаа оруулна."],
              ["2", "18 богино асуулт", "Хариулт бүрийг нэг товшилтоор. Нийт 1 орчим минут."],
              accountsEnabled() && !guest
                ? ["3", "Gmail-ээр авна", "Палитр тань имэйлд ирж, хүссэн үедээ нээж харна."]
                : ["3", "Өнгөө турш", "Зохих ба зайлсхийх өнгийг өөрийн зураг дээр харьцуулна."],
            ].map(([n, t, d]) => (
              <li key={n} className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
                <span className="text-xs font-bold text-[var(--brand)]">0{n}</span>
                <p className="mt-1 font-semibold">{t}</p>
                <p className="mt-1 text-neutral-500">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-center text-xs text-neutral-400">
            Зургийг сервер рүү илгээхгүй, хадгалахгүй. Цонхыг хаахад санах ойгоос устна.
          </p>
        </div>
      )}

      {stage === "camera" && (
        <Camera onCapture={run} onCancel={() => setStage("start")} onError={(m) => { setError(m); setStage("start"); }} />
      )}

      {stage === "analyzing" && (
        <div className="flex flex-col items-center py-24 text-center">
          <Mascot pose="search" scarf="#C2456E" eager className="h-36" />
          <p className="mt-5 font-semibold">{modelReady ? "Өнгийг шинжилж байна…" : "Загвар ачаалж байна (зөвхөн эхний удаа)…"}</p>
          <p className="mt-1 text-sm text-neutral-500">Таны төхөөрөмж дээр ажиллаж байна</p>
        </div>
      )}

      {stage === "quiz" && photo && (
        <Quiz portrait={portrait} onDone={finishQuiz} onCancel={restart} />
      )}

      {stage === "result" && (view || (locked && payload)) && (
        <Results view={view ?? lockedView(payload!)} portrait={portrait} onRestart={restart}
          onDeletePhoto={() => setPortrait(null)} onPaid={() => setUnlockTick((t) => t + 1)} />
      )}
      {stage === "result" && !view && !locked && (resultErr ? (
        <div role="alert" className="mx-auto max-w-md py-16 text-center text-sm text-red-800">
          <p>{resultErr}</p>
          <button onClick={() => setUnlockTick((t) => t + 1)} className="mt-3 font-semibold text-[var(--brand)] underline">Дахин оролдох</button>
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-neutral-400">{resolving || payload ? "Ачаалж байна…" : ""}</p>
      ))}
    </div>
  );
}

function lockedView(payload: ResultPayload): LockedView {
  return { locked: true, payload, resume: JSON.stringify(payload) };
}

function CameraIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" />
    </svg>
  );
}
function UploadIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}
