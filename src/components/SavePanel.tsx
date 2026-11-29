"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { accountsEnabled, getConsent, saveAnalysis, setConsent, useSession } from "@/lib/account";
import type { ResultView } from "./Results";
import SignIn from "./SignIn";

/** Shown only after a result (FR-08). Saving needs sign-in AND explicit consent. */
export default function SavePanel({ view }: { view: ResultView }) {
  const session = useSession();
  const [consent, setC] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (session) getConsent().then(setC).catch(() => {});
  }, [session]);

  if (!accountsEnabled() || session === undefined) return null;

  const save = async () => {
    setState("saving");
    try {
      if (!consent) throw new Error("Хадгалахын тулд зөвшөөрлөө тэмдэглэнэ үү.");
      await setConsent(true);
      const a = view.analysis;
      await saveAnalysis({
        season: view.season, runner_up: view.runnerUp, skin_hex: view.skinHex,
        undertone: view.undertone, depth_label: view.depthLabel,
        confidence: a?.confidence ?? null,
        traits: a ? { L: a.traits.skin.L, a: a.traits.skin.a, b: a.traits.skin.b, ita: a.traits.ita, warmth: a.traits.warmth, lightness: a.traits.lightness, clarity: a.traits.clarity, contrast: a.traits.contrast } : null,
      });
      setState("saved");
    } catch (e) { setErr((e as Error).message); setState("error"); }
  };

  return (
    <section className="mt-10 rounded-3xl bg-white p-5 ring-1 ring-neutral-200 sm:p-6">
      <h3 className="text-lg font-semibold">Үр дүнгээ хадгалах уу? <span className="text-sm font-normal text-neutral-500">(заавал биш)</span></h3>
      <p className="mt-1 text-sm text-neutral-600">
        Бүртгэлтэй бол шинжилгээний түүх, дуртай өнгө, хувцасны шүүгээгээ бүх төхөөрөмж дээрээ ашиглана.
        Таны зураг хэзээ ч хадгалагдахгүй — зөвхөн өнгөний код, тоо.
      </p>

      <div className="mt-4">
        {!session ? (
          <SignIn compact />
        ) : state === "saved" ? (
          <p className="text-sm font-medium text-green-700">
            ✓ Хадгалагдлаа. <Link href="/account" className="underline">Миний профайл руу орох →</Link>
          </p>
        ) : (
          <div className="space-y-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={consent} onChange={(e) => setC(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />
              <span>Шинжилгээний үр дүн (улирал, арьсны өнгөний код)-г миний бүртгэлд хадгалж, төхөөрөмж хооронд синк хийхийг зөвшөөрч байна. Хүссэн үедээ устгаж болно.</span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={save} disabled={!consent || state === "saving"}
                className="rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                {state === "saving" ? "Хадгалж байна…" : "Түүхэнд хадгалах"}
              </button>
              <Link href="/account" className="text-sm text-neutral-600 underline">Миний профайл</Link>
            </div>
            {state === "error" && <p className="text-sm text-red-700">{err}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
