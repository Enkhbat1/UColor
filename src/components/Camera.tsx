"use client";
import { useEffect, useRef, useState } from "react";
import { getLandmarker } from "@/lib/face";
import { quickLighting, toCanvas } from "@/lib/analyze";

type Status = { face: "none" | "far" | "near" | "off" | "ok"; light: string[] };

const HOLD_MS = 1200; // keep steady this long and the photo is taken automatically

export default function Camera({ onCapture, onCancel, onError }: {
  onCapture: (c: HTMLCanvasElement) => void;
  onCancel: () => void;
  onError: (msg: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<Status>({ face: "none", light: [] });
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const doneRef = useRef(false);

  const capture = () => {
    const v = videoRef.current;
    if (!v || doneRef.current || !v.videoWidth) return;
    doneRef.current = true;
    const c = toCanvas(v, v.videoWidth, v.videoHeight, true);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onCapture(c);
  };

  useEffect(() => {
    let raf = 0, last = 0, readySince = 0, alive = true;
    const small = document.createElement("canvas");

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        const lm = await getLandmarker("VIDEO");
        setLoading(false);

        const tick = (now: number) => {
          if (!alive || doneRef.current) return;
          raf = requestAnimationFrame(tick);
          if (now - last < 110 || v.readyState < 2) return;
          last = now;
          const res = lm.detectForVideo(v, now);
          const m = res.faceLandmarks[0];
          let face: Status["face"] = "none";
          let light: string[] = [];
          if (m) {
            let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
            for (const p of m) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
            const fh = y1 - y0; // relative to frame height
            if (fh < 0.38) face = "far";
            else if (fh > 0.8) face = "near";
            else if (Math.abs(cx - 0.5) > 0.12 || Math.abs(cy - 0.47) > 0.14) face = "off";
            else face = "ok";
            const sw = 240, sh = Math.round((240 * v.videoHeight) / v.videoWidth);
            small.width = sw; small.height = sh;
            small.getContext("2d", { willReadFrequently: true })!.drawImage(v, 0, 0, sw, sh);
            light = quickLighting(small, m).issues;
          }
          setStatus({ face, light });
          const ready = face === "ok" && light.length === 0;
          if (ready) {
            if (!readySince) readySince = now;
            const p = Math.min(1, (now - readySince) / HOLD_MS);
            setProgress(p);
            if (p >= 1) capture();
          } else { readySince = 0; setProgress(0); }
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        const name = (e as Error).name;
        onError(
          name === "NotAllowedError"
            ? "Камерын зөвшөөрөл татгалзсан байна. Хөтчийн хаягийн мөрний 🔒 дүрс дээр дарж камерыг зөвшөөрнө үү, эсвэл зураг оруулах сонголтыг ашиглаарай."
            : name === "NotFoundError"
              ? "Камер олдсонгүй. Зураг оруулах сонголтыг ашиглаарай."
              : "Камерыг асаахад алдаа гарлаа. Зураг оруулах сонголтыг ашиглаарай.",
        );
      }
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hint =
    loading ? "Камер бэлдэж байна…" :
    status.face === "none" ? "Нүүрээ зууван хүрээнд оруулна уу" :
    status.face === "far" ? "Арай ойртоорой" :
    status.face === "near" ? "Арай холдоорой" :
    status.face === "off" ? "Нүүрээ голлуулаарай" :
    status.light[0] ?? "Хөдөлгөөнгүй байгаарай…";
  const good = status.face === "ok" && status.light.length === 0;

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="relative aspect-[3/4] overflow-hidden rounded-3xl bg-neutral-900">
        <video ref={videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 300 400" preserveAspectRatio="none">
          <defs>
            <mask id="oval">
              <rect width="300" height="400" fill="white" />
              <ellipse cx="150" cy="188" rx="96" ry="128" fill="black" />
            </mask>
          </defs>
          <rect width="300" height="400" fill="rgba(0,0,0,0.45)" mask="url(#oval)" />
          <ellipse cx="150" cy="188" rx="96" ry="128" fill="none" strokeWidth="3"
            stroke={good ? "#22c55e" : "rgba(255,255,255,0.85)"} strokeDasharray={good ? "0" : "8 6"} />
        </svg>
        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className={`rounded-full px-4 py-2 text-center text-sm font-medium backdrop-blur ${good ? "bg-green-600/85 text-white" : "bg-black/55 text-white"}`}>
            {hint}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button onClick={onCancel} className="rounded-full px-5 py-3 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
          Буцах
        </button>
        <button onClick={capture} disabled={loading || status.face === "none"}
          className="relative flex-1 overflow-hidden rounded-full bg-[var(--brand)] py-3.5 font-semibold text-white disabled:opacity-40">
          <span className="absolute inset-y-0 left-0 bg-white/25 transition-[width] duration-100" style={{ width: `${progress * 100}%` }} />
          <span className="relative">{good ? "Автоматаар авч байна…" : "Зураг авах"}</span>
        </button>
      </div>
      {status.light.length > 1 && (
        <ul className="mt-3 space-y-1 text-sm text-amber-700">{status.light.slice(1).map((s) => <li key={s}>• {s}</li>)}</ul>
      )}
    </div>
  );
}
