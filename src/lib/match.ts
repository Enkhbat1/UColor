// ΔE2000-based matching of any color (product or wardrobe item) against a season palette.
import { Lab, hexToLab, deltaE2000 } from "./color";
import { SEASONS, SeasonId } from "./palettes";

export type Verdict = "great" | "good" | "neutral" | "avoid";

export const VERDICT_LABEL: Record<Verdict, string> = {
  great: "Маш тохирно",
  good: "Тохирно",
  neutral: "Дунд зэрэг",
  avoid: "Зайлсхий",
};

export interface Match {
  verdict: Verdict;
  /** ΔE2000 to the closest recommended color */
  dGood: number;
  nearest: string;
  /** ΔE2000 to the closest "avoid" color */
  dAvoid: number;
}

const labCache = new Map<string, Lab>();
const lab = (hex: string) => {
  let v = labCache.get(hex);
  if (!v) { v = hexToLab(hex); labCache.set(hex, v); }
  return v;
};

// Thresholds in ΔE2000: ~2 is barely noticeable, ~10 is "same color family".
const GREAT = 6, GOOD = 11;

export function matchColor(hex: string, seasonId: SeasonId): Match {
  const s = SEASONS[seasonId];
  const x = lab(hex);
  let dGood = Infinity, nearest = s.accents[0];
  for (const c of [...s.neutrals, ...s.accents]) {
    const d = deltaE2000(x, lab(c));
    if (d < dGood) { dGood = d; nearest = c; }
  }
  let dAvoid = Infinity;
  for (const c of s.avoid) dAvoid = Math.min(dAvoid, deltaE2000(x, lab(c)));

  let verdict: Verdict;
  if (dAvoid < dGood && dAvoid < GOOD) verdict = "avoid";
  else if (dGood <= GREAT) verdict = "great";
  else if (dGood <= GOOD) verdict = "good";
  else verdict = "neutral";
  return { verdict, dGood, nearest, dAvoid };
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: "clothing" | "makeup" | "accessory";
  kind: string;
  hex: string;
  url?: string | null;
}

export function recommend(products: Product[], seasonId: SeasonId) {
  return products
    .map((p) => ({ p, m: matchColor(p.hex, seasonId) }))
    .filter(({ m }) => m.verdict === "great" || m.verdict === "good")
    .sort((a, b) => a.m.dGood - b.m.dGood);
}
