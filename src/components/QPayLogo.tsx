"use client";
import { useEffect, useRef, useState } from "react";

/**
 * QPay logo. Put the official file from QPay's brand guide at public/qpay-logo.svg
 * (QPay's contract requires their logo to follow the brand standard — don't redraw it).
 * Until the file exists, a plain text label is shown instead.
 */
export default function QPayLogo({ className = "h-5" }: { className?: string }) {
  const [ok, setOk] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // Hidden until it loads, so a missing file never flashes a broken-image icon.
  // A server-rendered <img> can fail before React attaches onError, so check once after mount too.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) { if (img.naturalWidth === 0) setOk(false); else setLoaded(true); }
  }, []);
  if (!ok) return <span className="font-bold tracking-tight">QPay</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src="/qpay-logo.svg" alt="QPay" className={`w-auto ${className} ${loaded ? "" : "invisible"}`}
    onLoad={() => setLoaded(true)} onError={() => setOk(false)} />;
}
