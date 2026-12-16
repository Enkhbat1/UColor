// Skin/eye/hair traits measured from the photo. The season decision itself lives on the server (server/classify.ts).
import { Lab, chroma, hue, ita, itaCategory } from "./color";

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
