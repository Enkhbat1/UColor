"use client";
import { useEffect, useRef, useState } from "react";
import { QUESTIONS, Answers } from "@/lib/quiz";
import { MascotSay } from "./Mascot";

/** One question per screen; tapping an answer advances automatically. Keys 1–9 also work. */
export default function Quiz({ portrait, onDone, onCancel }: {
  portrait: string | null;
  onDone: (a: Answers) => void;
  onCancel: () => void;
}) {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [picked, setPicked] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q = QUESTIONS[i];
  const total = QUESTIONS.length;

  const choose = (idx: number) => {
    if (picked != null) return;
    const next = { ...answers, [q.id]: idx };
    setAnswers(next);
    setPicked(idx);
    timer.current = setTimeout(() => {
      setPicked(null);
      if (i + 1 < total) setI(i + 1);
      else onDone(next);
    }, 220);
  };
  const back = () => { if (timer.current) clearTimeout(timer.current); setPicked(null); if (i > 0) setI(i - 1); else onCancel(); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= q.options.length) choose(n - 1);
      if (e.key === "Backspace" || e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const current = picked ?? answers[q.id];

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="flex items-center gap-3">
        <button onClick={back} aria-label="Өмнөх асуулт" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-neutral-200">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={i + 1}>
          <div className="h-full rounded-full bg-[var(--brand)] transition-[width] duration-300" style={{ width: `${((i + (picked != null ? 1 : 0)) / total) * 100}%` }} />
        </div>
        <span className="w-12 shrink-0 text-right text-sm tabular-nums text-neutral-500">{i + 1}/{total}</span>
        {portrait && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portrait} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-white" />
        )}
      </div>

      <div key={q.id} className="quiz-in mt-8">
        <h2 className="font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">{q.title}</h2>

        <ul className="mt-6 grid gap-2.5">
          {q.options.map((o, idx) => {
            const sw = o.swatch ? (Array.isArray(o.swatch) ? o.swatch : [o.swatch]) : null;
            const on = current === idx;
            return (
              <li key={idx}>
                <button onClick={() => choose(idx)}
                  className={`flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left ring-1 transition active:scale-[0.99] ${on ? "ring-2 ring-[var(--brand)] bg-[var(--brand)]/5" : "ring-neutral-200 hover:ring-neutral-400"}`}>
                  {sw ? (
                    <span className="flex shrink-0 -space-x-2">
                      {sw.map((c) => <span key={c} className="h-8 w-8 rounded-full ring-2 ring-white" style={{ background: c, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.08)" }} />)}
                    </span>
                  ) : (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-500">{idx + 1}</span>
                  )}
                  <span className="flex-1 font-medium">{o.label}</span>
                  {on && <span className="text-[var(--brand)]">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {(() => {
        const say = q.hint ?? (i === 0 ? "Хамгийн ойрыг нь сонгоорой — буруу хариулт гэж байхгүй!" : i === Math.floor(total / 2) ? "Тал нь дууслаа, гоё явж байна!" : i === total - 1 ? "Сүүлийн асуулт!" : null);
        const pose = i === Math.floor(total / 2) ? "cheer" : "think";
        return say ? <MascotSay pose={pose} scarf="#C2456E" size="h-24" className="mt-6">{say}</MascotSay> : null;
      })()}

      <p className="mt-6 text-center text-xs text-neutral-400">
        Хариулт таны төхөөрөмжөөс гарахгүй · зураг + хариултыг нэгтгэж үр дүнг гаргана
      </p>
    </div>
  );
}
