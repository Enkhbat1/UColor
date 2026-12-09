"use client";
// "Sign in with Google" rendered by Google Identity Services on our own page. Unlike the
// redirect flow, Google's consent screen then names this site (ucolor.mn), not the Supabase URL.
// Falls back to the redirect flow when the client ID is missing or Google's script can't load.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { signInWithGoogleIdToken } from "@/lib/account";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
const SRC = "https://accounts.google.com/gsi/client";

type Gsi = {
  accounts: {
    id: {
      initialize(o: Record<string, unknown>): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
    };
  };
};

let scriptP: Promise<Gsi> | null = null;
function loadGsi(): Promise<Gsi> {
  const w = window as unknown as { google?: Gsi };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  if (!scriptP) scriptP = new Promise<Gsi>((ok, fail) => {
    const s = document.createElement("script");
    s.src = SRC; s.async = true;
    s.onload = () => (w.google?.accounts?.id ? ok(w.google) : fail(new Error("gsi")));
    s.onerror = () => { scriptP = null; fail(new Error("gsi")); };
    document.head.appendChild(s);
    setTimeout(() => fail(new Error("gsi timeout")), 8000);
  });
  return scriptP;
}

async function makeNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return { raw, hashed: Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("") };
}

export const googleButtonEnabled = () => Boolean(CLIENT_ID);

/** Renders Google's button. Calls `onFail` if it can't be shown, so the caller can show the redirect button instead. */
export default function GoogleButton({ next, icon, onFail, onError, onBusy }: {
  next?: string;
  icon: ReactNode;
  onFail: () => void;
  onError: (msg: string) => void;
  onBusy: (b: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [gsi, nonce] = await Promise.all([loadGsi(), makeNonce()]);
        if (!alive || !box.current) return;
        gsi.accounts.id.initialize({
          client_id: CLIENT_ID,
          nonce: nonce.hashed,
          ux_mode: "popup",
          callback: async ({ credential }: { credential: string }) => {
            onBusy(true);
            try {
              await signInWithGoogleIdToken(credential, nonce.raw);
              if (next && next !== location.pathname) location.assign(next);
            } catch (e) {
              onError((e as Error).message);
            } finally {
              onBusy(false);
            }
          },
        });
        const width = Math.max(200, Math.min(400, box.current.offsetWidth || 320));
        gsi.accounts.id.renderButton(box.current, {
          type: "standard", theme: "outline", size: "large", shape: "pill",
          text: "continue_with", logo_alignment: "center", locale: "mn", width,
        });
        setReady(true);
      } catch {
        if (alive) onFail();
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Google's button has no Mongolian text, so we show our own Mongolian button and lay Google's
  // (nearly invisible) on top of it: the click still lands on Google's button.
  return (
    <div className="relative mx-auto h-10 w-full max-w-[400px]">
      <div aria-hidden className={`pointer-events-none flex h-full w-full items-center justify-center gap-3 rounded-full bg-white px-5 text-sm font-semibold text-neutral-800 shadow-sm ring-1 ring-neutral-300 ${ready ? "" : "opacity-60"}`}>
        {icon} Google (Gmail)-ээр нэвтрэх
      </div>
      <div ref={box} className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full opacity-[0.01]" />
    </div>
  );
}
