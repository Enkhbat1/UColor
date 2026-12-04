"use client";
import { useEffect, useRef, useState } from "react";
import { emailResult, useSession } from "@/lib/account";
import type { ResultView } from "./Results";

/** Sends a fresh result to the signed-in user's Gmail automatically, once, and shows the status. */
export default function EmailStatus({ view }: { view: ResultView }) {
  const session = useSession();
  const [state, setState] = useState<"sending" | "sent" | "error" | null>(null);
  const [msg, setMsg] = useState("");
  const [pdf, setPdf] = useState(false);
  const done = useRef<ResultView | null>(null);

  const send = async () => {
    setState("sending");
    try {
      const r = await emailResult({ season: view.season, runnerUp: view.runnerUp, skinHex: view.skinHex, undertone: view.undertone, depthLabel: view.depthLabel });
      setMsg(r.to); setPdf(r.pdf); setState("sent");
    } catch (e) { setMsg((e as Error).message); setState("error"); }
  };

  useEffect(() => {
    if (!session || done.current === view) return;
    done.current = view;
    send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, view]);

  if (!session || !state) return null;
  return (
    <div role="status" className={`mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-4 py-3 text-sm ${state === "error" ? "bg-red-50 text-red-800 ring-1 ring-red-200" : "bg-white ring-1 ring-neutral-200"}`}>
      <span aria-hidden>{state === "sent" ? "✅" : state === "error" ? "⚠️" : "✉️"}</span>
      <span className="flex-1">
        {state === "sending" && "Үр дүнг таны Gmail рүү илгээж байна…"}
        {state === "sent" && <>{pdf ? "Таны өнгөний номыг (PDF)" : "Таны палитрыг"} <b>{msg}</b> руу илгээлээ. Имэйлээ шалгаарай!</>}
        {state === "error" && msg}
      </span>
      {state !== "sending" && (
        <button onClick={send} className="text-xs font-semibold text-[var(--brand)] underline">
          {state === "sent" ? "Дахин илгээх" : "Дахин оролдох"}
        </button>
      )}
    </div>
  );
}
