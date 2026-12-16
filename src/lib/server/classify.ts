// SERVER ONLY: the 12-season decision rules. Never import this from a client component or from anything
// a client component imports: the thresholds below must not ship in the browser bundle (paid result).
import type { SeasonId } from "../palettes";
import type { Traits } from "../classify";

export interface Classification {
  traits: Traits;
  season: SeasonId;
  runnerUp: SeasonId;
  confidence: number; // 0..1
}

const clamp = (v: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));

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
