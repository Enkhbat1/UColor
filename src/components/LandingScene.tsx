"use client";
// A living, illustrated valley fixed behind the whole landing page. As the visitor scrolls, the
// valley travels through the four seasons the site is about: spring (petals) → summer (light
// motes) → autumn (falling leaves) → winter (snow, stars, moon). Clouds drift, birds fly, grass
// sways, the lake glints, and the hills shift with the mouse (parallax).
// Only transform/opacity animate; colors change through a few CSS variables set on scroll.
import { useEffect, useRef } from "react";

// Deterministic pseudo-random numbers, so server and browser render the same scene.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

type Pal = Record<"skyTop" | "skyMid" | "skyBot" | "far" | "mid" | "near" | "front" | "grass" | "lake" | "sun" | "glow" | "bird", string>;
const SEASONS: Pal[] = [
  // spring
  { skyTop: "#f3e6f5", skyMid: "#fbe0ea", skyBot: "#ffe2d2", far: "#e7b7cf", mid: "#c98aac", near: "#9a5a80", front: "#5e2b4a", grass: "#874a6d", lake: "#f5c9d9", sun: "#fff3e4", glow: "#ffd9b8", bird: "#7a3d5f" },
  // summer
  { skyTop: "#cfe5fb", skyMid: "#e6f2fb", skyBot: "#fff0d8", far: "#a9c8e6", mid: "#7cb0c6", near: "#4c8a86", front: "#285a50", grass: "#3f7a62", lake: "#bfe4f0", sun: "#fffbe6", glow: "#fff0b3", bird: "#2f5560" },
  // autumn
  { skyTop: "#fbe2c6", skyMid: "#fcd0ad", skyBot: "#f5ae86", far: "#e2a47c", mid: "#c6714a", near: "#97482c", front: "#55251a", grass: "#8a4a22", lake: "#f2c6a3", sun: "#ffe7bf", glow: "#ffc98f", bird: "#5a2a1c" },
  // winter
  { skyTop: "#cfd3f0", skyMid: "#e4e6f7", skyBot: "#f1effa", far: "#c3c6e6", mid: "#a3a9d6", near: "#7a81bb", front: "#474c86", grass: "#666ca6", lake: "#d6daf2", sun: "#ffffff", glow: "#e0e3ff", bird: "#3a3f78" },
];
const KEYS = Object.keys(SEASONS[0]) as (keyof Pal)[];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const PAL_RGB = SEASONS.map((p) => Object.fromEntries(KEYS.map((k) => [k, hex(p[k])])) as Record<keyof Pal, number[]>);
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

const FLOWER = ["#f7a1b8", "#ffd39e", "#c9b3f0", "#fbe38f", "#a9e3cf", "#ff8fa3", "#f6c0d8"];
const r1 = rng(7);
const GRASS = Array.from({ length: 90 }, (_, i) => ({
  x: (i / 90) * 1500 - 30 + r1() * 14, h: 26 + r1() * 46, lean: (r1() - 0.5) * 16, dur: 2.6 + r1() * 2.4, delay: -r1() * 4, dark: r1() > 0.5,
}));
const r2 = rng(21);
const FLOWERS = Array.from({ length: 34 }, () => ({
  x: r2() * 1440, y: 818 + r2() * 60, r: 4 + r2() * 5, c: FLOWER[Math.floor(r2() * FLOWER.length)], dur: 3 + r2() * 3, delay: -r2() * 5,
}));
const r4 = rng(5);
const SPARKS = Array.from({ length: 14 }, () => ({ x: 380 + r4() * 760, y: 676 + r4() * 46, w: 18 + r4() * 50, dur: 2.5 + r4() * 3, delay: -r4() * 4 }));
const r5 = rng(42);
const STARS = Array.from({ length: 60 }, () => ({ x: r5() * 1440, y: r5() * 420, r: 0.8 + r5() * 1.6, dur: 2 + r5() * 3, delay: -r5() * 4 }));
const r3 = rng(99);
const particles = (n: number) => Array.from({ length: n }, () => ({
  left: r3() * 100, size: r3(), dur: r3(), delay: r3(), drift: r3() - 0.5, tone: r3(),
}));
const PETALS = particles(20), MOTES = particles(18), LEAVES = particles(18), SNOW = particles(46);

// Fades the scene's bottom edge so it never ends on a hard line.
export default function LandingScene() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, mx = 0, my = 0;
    const apply = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const s = Math.min(1, window.scrollY / max) * 3; // 0..3 across the four seasons
      const i = Math.min(2, Math.floor(s)), t = s - i;
      for (const k of KEYS) el.style.setProperty(`--c-${k}`, mix(PAL_RGB[i][k], PAL_RGB[i + 1][k], t));
      ["spring", "summer", "autumn", "winter"].forEach((name, j) => el.style.setProperty(`--w-${name}`, Math.max(0, 1 - Math.abs(s - j)).toFixed(3)));
      if (!still) {
        el.style.setProperty("--mx", mx.toFixed(3));
        el.style.setProperty("--my", my.toFixed(3));
      }
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };
    const onMove = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; queue(); };
    apply();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      cancelAnimationFrame(raf);
    };
  }, []);

  const v = (k: keyof Pal) => `var(--c-${k}, ${SEASONS[0][k]})`;

  return (
    <div ref={ref} aria-hidden className="scene pointer-events-none fixed inset-0 z-[-1] overflow-hidden"
      style={{ background: `linear-gradient(${v("skyTop")}, ${v("skyMid")} 55%, ${v("skyBot")})` }}>
      {/* Winter stars */}
      <svg className="absolute inset-0 h-full w-full" style={{ opacity: "var(--w-winter, 0)" }} preserveAspectRatio="none" viewBox="0 0 1440 900">
        {STARS.map((s, i) => (
          <circle key={i} className="sc-star" cx={s.x} cy={s.y} r={s.r} fill="#fff" style={{ filter: "drop-shadow(0 0 2px #9aa0e0)", ["--dur" as string]: `${s.dur}s`, animationDelay: `${s.delay}s` }} />
        ))}
      </svg>

      {/* The landscape keeps its proportions and sits on the bottom edge. */}
      <svg className="absolute bottom-0 left-1/2 h-auto w-[max(100%,1100px)] -translate-x-1/2" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax meet">
        <defs>
          <radialGradient id="ls-glow" cx=".5" cy=".5" r=".5">
            <stop offset="0" style={{ stopColor: v("sun") }} />
            <stop offset=".35" style={{ stopColor: v("glow"), stopOpacity: 0.85 }} />
            <stop offset="1" style={{ stopColor: v("glow"), stopOpacity: 0 }} />
          </radialGradient>
        </defs>

        {/* Sun (becomes the moon in winter) */}
        <g className="sc-layer" style={{ ["--d" as string]: 6 }}>
          <circle className="sc-sun" cx="1080" cy="430" r="230" fill="url(#ls-glow)" />
          <circle cx="1080" cy="430" r="70" style={{ fill: v("sun") }} opacity=".95" />
          <circle cx="1104" cy="414" r="62" style={{ fill: v("skyMid"), opacity: "var(--w-winter, 0)" }} />
        </g>

        {/* Clouds */}
        {[
          { y: 130, s: 1.1, dur: 95, delay: -10 }, { y: 230, s: 0.8, dur: 120, delay: -70 },
          { y: 90, s: 0.65, dur: 140, delay: -110 }, { y: 300, s: 0.9, dur: 105, delay: -40 },
        ].map((c, i) => (
          <g key={i} className="sc-cloud" style={{ ["--dur" as string]: `${c.dur}s`, animationDelay: `${c.delay}s` }}>
            <g transform={`translate(0 ${c.y}) scale(${c.s})`} fill="#fff" style={{ opacity: "calc(.85 - var(--w-winter, 0) * .55)" }}>
              <ellipse cx="60" cy="30" rx="60" ry="24" /><ellipse cx="120" cy="18" rx="54" ry="30" />
              <ellipse cx="180" cy="32" rx="62" ry="22" /><ellipse cx="120" cy="40" rx="110" ry="16" />
            </g>
          </g>
        ))}

        {/* Birds (they leave for winter) */}
        <g style={{ opacity: "calc(1 - var(--w-winter, 0))" }}>
          {[{ y: 200, dur: 26, delay: -4, s: 1 }, { y: 240, dur: 26, delay: -5.2, s: 0.8 }, { y: 175, dur: 26, delay: -6, s: 0.7 }, { y: 330, dur: 34, delay: -20, s: 0.9 }].map((b, i) => (
            <g key={i} className="sc-bird" style={{ ["--dur" as string]: `${b.dur}s`, animationDelay: `${b.delay}s` }}>
              <g transform={`translate(0 ${b.y}) scale(${b.s})`}>
                <path className="sc-wing" d="M0 0 Q 9 -9 18 0 Q 27 -9 36 0" fill="none" style={{ stroke: v("bird") }} strokeWidth="2.6" strokeLinecap="round" />
              </g>
            </g>
          ))}
        </g>

        {/* Far mountains, snow caps in winter */}
        <g className="sc-layer" style={{ ["--d" as string]: 10 }}>
          <path d="M-60 640 L 120 470 L 250 560 L 420 400 L 560 540 L 700 440 L 860 590 L 1010 460 L 1180 580 L 1330 450 L 1500 600 L 1500 900 L -60 900 Z" style={{ fill: v("far") }} />
          <path d="M420 400 L 470 452 L 440 446 L 412 470 L 388 444 L 368 452 Z M1330 450 L 1376 494 L 1346 490 L 1322 510 L 1300 486 L 1286 492 Z M700 440 L 744 482 L 716 478 L 694 496 L 672 474 L 660 480 Z M120 470 L 160 506 L 134 502 L 112 520 L 96 500 L 84 504 Z"
            fill="#fff" style={{ opacity: "calc(.35 + var(--w-winter, 0) * .65)" }} />
        </g>
        {/* Mid hills */}
        <g className="sc-layer" style={{ ["--d" as string]: 18 }}>
          <path d="M-60 700 C 120 600 260 640 380 610 C 520 575 640 660 780 630 C 930 598 1040 650 1180 615 C 1300 590 1400 640 1500 620 L 1500 900 L -60 900 Z" style={{ fill: v("mid") }} />
        </g>
        {/* Lake with glints */}
        <g className="sc-layer" style={{ ["--d" as string]: 22 }}>
          <path d="M-60 690 C 300 670 1100 672 1500 690 L 1500 760 L -60 760 Z" style={{ fill: v("lake") }} />
          {SPARKS.map((p, i) => (
            <rect key={i} className="sc-spark" x={p.x} y={p.y} width={p.w} height="2.4" rx="1.2" fill="#fff"
              style={{ ["--dur" as string]: `${p.dur}s`, animationDelay: `${p.delay}s` }} />
          ))}
        </g>
        {/* Near hills */}
        <g className="sc-layer" style={{ ["--d" as string]: 28 }}>
          <path d="M-60 770 C 160 700 330 730 470 720 C 640 708 720 760 900 748 C 1080 736 1180 700 1320 712 C 1410 720 1460 740 1500 750 L 1500 900 L -60 900 Z" style={{ fill: v("near") }} />
        </g>
        {/* Foreground meadow */}
        <g className="sc-layer" style={{ ["--d" as string]: 40 }}>
          <path d="M-60 840 C 200 790 420 812 640 806 C 880 800 1060 780 1260 800 C 1380 812 1450 820 1500 828 L 1500 900 L -60 900 Z" style={{ fill: v("front") }} />
          {GRASS.map((g, i) => (
            <path key={i} className="sc-grass" d={`M${g.x} 900 Q ${g.x + g.lean / 2} ${880 - g.h / 2} ${g.x + g.lean} ${872 - g.h}`}
              strokeWidth="3" strokeLinecap="round" fill="none"
              style={{ stroke: g.dark ? v("front") : v("grass"), ["--dur" as string]: `${g.dur}s`, animationDelay: `${g.delay}s`, transformOrigin: `${g.x}px 900px` }} />
          ))}
          <g style={{ opacity: "calc(1 - var(--w-autumn, 0) - var(--w-winter, 0))" }}>
            {FLOWERS.map((f, i) => (
              <g key={i} className="sc-flower" style={{ ["--dur" as string]: `${f.dur}s`, animationDelay: `${f.delay}s`, transformOrigin: `${f.x}px ${f.y + 18}px` }}>
                <line x1={f.x} y1={f.y} x2={f.x} y2={f.y + 18} style={{ stroke: v("front") }} strokeWidth="2" />
                <circle cx={f.x} cy={f.y} r={f.r} fill={f.c} />
                <circle cx={f.x} cy={f.y} r={f.r * 0.35} fill="#fff7e8" />
              </g>
            ))}
          </g>
          {/* Snow blanket */}
          <path d="M-60 846 C 200 796 420 818 640 812 C 880 806 1060 786 1260 806 C 1380 818 1450 826 1500 834 L 1500 900 L -60 900 Z"
            fill="#f4f5ff" style={{ opacity: "var(--w-winter, 0)" }} />
        </g>
      </svg>

      {/* Season particles */}
      <div className="absolute inset-0" style={{ opacity: "var(--w-spring, 1)" }}>
        {PETALS.map((p, i) => (
          <span key={i} className="sc-fall sc-petal" style={{
            left: `${p.left}%`, width: 8 + p.size * 9, height: (8 + p.size * 9) * 0.7, background: p.tone > 0.35 ? "#f6a8bf" : "#ffd3df",
            ["--dur" as string]: `${11 + p.dur * 10}s`, ["--drift" as string]: `${p.drift * 220}px`, animationDelay: `${-p.delay * 20}s`,
          }} />
        ))}
      </div>
      <div className="absolute inset-0" style={{ opacity: "var(--w-summer, 0)" }}>
        {MOTES.map((p, i) => (
          <span key={i} className="sc-mote" style={{
            left: `${p.left}%`, width: 4 + p.size * 6, height: 4 + p.size * 6,
            ["--dur" as string]: `${9 + p.dur * 9}s`, ["--drift" as string]: `${p.drift * 120}px`, animationDelay: `${-p.delay * 18}s`,
          }} />
        ))}
      </div>
      <div className="absolute inset-0" style={{ opacity: "var(--w-autumn, 0)" }}>
        {LEAVES.map((p, i) => (
          <span key={i} className="sc-fall sc-leaf" style={{
            left: `${p.left}%`, width: 12 + p.size * 10, height: (12 + p.size * 10) * 0.6, background: ["#d9692f", "#e8a03a", "#b8462a", "#c9822f"][Math.floor(p.tone * 4)],
            ["--dur" as string]: `${10 + p.dur * 9}s`, ["--drift" as string]: `${p.drift * 300}px`, animationDelay: `${-p.delay * 19}s`,
          }} />
        ))}
      </div>
      <div className="absolute inset-0" style={{ opacity: "var(--w-winter, 0)" }}>
        {SNOW.map((p, i) => (
          <span key={i} className="sc-snow" style={{
            left: `${p.left}%`, width: 3 + p.size * 5, height: 3 + p.size * 5,
            ["--dur" as string]: `${9 + p.dur * 10}s`, ["--drift" as string]: `${p.drift * 90}px`, animationDelay: `${-p.delay * 19}s`,
          }} />
        ))}
      </div>
    </div>
  );
}
