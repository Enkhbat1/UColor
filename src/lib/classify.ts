// 12-season classifier from skin Lab + eye/hair contrast.
import { Lab, chroma, hue, ita, itaCategory } from "./color";
import { SeasonId } from "./palettes";

export type Undertone = "Дулаан" | "Сэрүүн" | "Саармаг" | "Олив";

export interface Traits {
  skin: Lab;
  ita: number;
  depthLabel: string;
  undertone: Undertone;
  /** -1 (cool) .. +1 (warm) */
  warmth: number;
  /** -1 (deep) .. +1 (light) */
  lightness: number;
  /** -1 (soft/muted) .. +1 (clear/bright) */
  clarity: number;
  /** skin L* minus darkest of eyes/hair */
  contrast: number | null;
}

export interface Classification {
  traits: Traits;
  season: SeasonId;
  runnerUp: SeasonId;
  confidence: number; // 0..1
}

const clamp = (v: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));

export function computeTraits(skin: Lab, eyeL: number | null, hairL: number | null): Traits {
  const h = hue(skin), C = chroma(skin);
  const it = ita(skin);
  // Skin hue sits ~40–70°. More yellow (higher hue) reads warm; pinker (lower) reads cool.
  const warmth = clamp((h - 56) / 9);
  // Olive: little redness relative to yellowness.
  const olive = skin.a < 9 && skin.b > 14 && h > 62;
  const undertone: Undertone = olive ? "Олив" : warmth > 0.25 ? "Дулаан" : warmth < -0.25 ? "Сэрүүн" : "Саармаг";
  const lightness = clamp((skin.L - 60) / 14);
  const darks = [eyeL, hairL].filter((v): v is number => v != null);
  const contrast = darks.length ? skin.L - Math.min(...darks) : null;
  // Clarity: skin chroma plus feature contrast; high = bright/clear, low = soft/muted.
  const chromaScore = clamp((C - 21) / 8);
  const contrastScore = contrast == null ? 0 : clamp((contrast - 32) / 18);
  const clarity = contrast == null ? chromaScore : clamp(0.45 * chromaScore + 0.55 * contrastScore);
  return { skin, ita: it, depthLabel: itaCategory(it), undertone, warmth, lightness, clarity, contrast };
}

type Axis = "light" | "deep" | "warm" | "cool" | "bright" | "soft";

function seasonFor(axis: Axis, t: Traits): SeasonId {
  const warm = t.warmth >= 0;
  switch (axis) {
    case "light": return warm ? "light-spring" : "light-summer";
    case "deep": return warm ? "deep-autumn" : "deep-winter";
    case "bright": return warm ? "bright-spring" : "bright-winter";
    case "soft": return warm ? "soft-autumn" : "soft-summer";
    case "warm": return t.clarity + t.lightness >= 0 ? "true-spring" : "true-autumn";
    case "cool": return t.clarity - t.lightness >= 0 ? "true-winter" : "true-summer";
  }
}

export function classify(t: Traits): Classification {
  // The strongest characteristic decides the season (12-season "dominant trait" method).
  const scores: [Axis, number][] = [
    ["light", Math.max(0, t.lightness)],
    ["deep", Math.max(0, -t.lightness)],
    ["warm", Math.max(0, t.warmth) * 1.1],
    ["cool", Math.max(0, -t.warmth) * 1.1],
    ["bright", Math.max(0, t.clarity) * 0.95],
    ["soft", Math.max(0, -t.clarity) * 0.95],
  ];
  scores.sort((p, q) => q[1] - p[1]);
  const s1 = scores[0][1], s2 = scores[1][1];
  // Nothing stands out: balanced features read as soft.
  let season = s1 < 0.12 ? (t.warmth >= 0 ? "soft-autumn" : "soft-summer") : seasonFor(scores[0][0], t);
  let runnerUp: SeasonId = season;
  for (const [ax] of scores) {
    const s = seasonFor(ax, t);
    if (s !== season) { runnerUp = s; break; }
  }
  const confidence = clamp(0.45 + (s1 - s2) * 0.8 + s1 * 0.25, 0.35, 0.95);
  return { traits: t, season: season as SeasonId, runnerUp, confidence };
}
