// Full in-browser pipeline: landmarks → white balance → skin sampling → K-Means → traits (the season is decided on the server).
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import { Lab, lin8, linToLab, labToHex } from "./color";
import { kmeans, Cluster } from "./kmeans";
import { computeTraits, Traits } from "./classify";
import { getLandmarker, skinRegions, irisRegions, hairRegion, faceBox, forEachInEllipse, Ellipse } from "./face";

export const MAX_SIDE = 960;

export interface LightingReport {
  ok: boolean;
  issues: string[];
  /** 0..1 average skin luminance before correction */
  brightness: number;
  cast: "none" | "warm" | "cool" | "green" | "magenta";
}

/** What the photo measured, on this device. It holds no season: that comes from /api/result. */
export interface AnalysisResult {
  traits: Traits;
  /** Median lightness of the iris / hair regions: the inputs (with skin) the server needs. */
  eyeL: number | null;
  hairL: number | null;
  skinHex: string;
  clusters: { hex: string; weight: number; kept: boolean }[];
  lighting: LightingReport;
  face: { x: number; y: number; w: number; h: number };
  ms: number;
}

export class NoFaceError extends Error {
  constructor() { super("Зурган дээр нүүр олдсонгүй. Нүүрээ тод, урд талаас нь харуулаад дахин оролдоно уу."); }
}

/** Draw any image source into a canvas no larger than MAX_SIDE (keeps the work fast). */
export function toCanvas(src: CanvasImageSource, sw: number, sh: number, mirror = false): HTMLCanvasElement {
  const s = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const c = document.createElement("canvas");
  c.width = Math.round(sw * s); c.height = Math.round(sh * s);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  if (mirror) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/**
 * Grey-world white balance, computed outside the face (skin would bias it warm) and applied
 * at partial strength with clamped gains so a strongly colored backdrop can't wreck the skin.
 */
function whiteBalance(d: Uint8ClampedArray, w: number, h: number, box: { x: number; y: number; w: number; h: number }) {
  let r = 0, g = 0, b = 0, n = 0;
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 20000)));
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    if (x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h) continue;
    const i = (y * w + x) * 4;
    const R = d[i], G = d[i + 1], B = d[i + 2];
    if (Math.max(R, G, B) > 250 || Math.max(R, G, B) < 12) continue;
    r += lin8(R); g += lin8(G); b += lin8(B); n++;
  }
  if (n < 50) return { gains: [1, 1, 1] as const, rawGains: [1, 1, 1] as const };
  const grey = (r + g + b) / 3;
  const raw = [grey / r, grey / g, grey / b] as const;
  const STRENGTH = 0.5;
  const gains = raw.map((k) => Math.max(0.85, Math.min(1.18, 1 + (k - 1) * STRENGTH))) as unknown as readonly [number, number, number];
  return { gains, rawGains: raw };
}

function sample(d: Uint8ClampedArray, w: number, h: number, regions: Ellipse[], gains: readonly number[], maxPerRegion: number) {
  const pts: number[] = [];
  let lum = 0, clipped = 0, n = 0;
  for (const e of regions) {
    forEachInEllipse(e, w, h, maxPerRegion, (i) => {
      const R = d[i], G = d[i + 1], B = d[i + 2];
      const lr = lin8(R), lg = lin8(G), lb = lin8(B);
      lum += 0.2126 * lr + 0.7152 * lg + 0.0722 * lb; n++;
      if (R > 250 || G > 250 || B > 250) clipped++;
      const lab = linToLab(Math.min(1, lr * gains[0]), Math.min(1, lg * gains[1]), Math.min(1, lb * gains[2]));
      if (lab.L < 3 || lab.L > 98) return;
      pts.push(lab.L, lab.a, lab.b);
    });
  }
  return { pts: new Float32Array(pts), lum: n ? lum / n : 0, clippedFrac: n ? clipped / n : 0 };
}

const median = (arr: number[]) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/**
 * Picks the true base skin tone from K-Means clusters: drop the brightest (oil/sweat shine)
 * and darkest (shadow) clusters — unless they carry most of the pixels, which is what
 * happens on evenly-lit deep skin, where "darkest" is the skin itself (NFR-03).
 */
function baseSkin(clusters: Cluster[]): { lab: Lab; kept: boolean[] } {
  const kept = clusters.map(() => true);
  if (clusters.length >= 3) {
    const last = clusters.length - 1;
    if (clusters[last].weight < 0.35) kept[last] = false;
    if (clusters[0].weight < 0.35 && clusters[1].L - clusters[0].L > 2.5) kept[0] = false;
  }
  let L = 0, a = 0, b = 0, wsum = 0;
  clusters.forEach((c, i) => { if (kept[i]) { L += c.L * c.weight; a += c.a * c.weight; b += c.b * c.weight; wsum += c.weight; } });
  return { lab: { L: L / wsum, a: a / wsum, b: b / wsum }, kept };
}

function lightingReport(lum: number, clippedFrac: number, raw: readonly number[]): LightingReport {
  const issues: string[] = [];
  if (lum < 0.06) issues.push("Хэт харанхуй байна. Цонх руу харж эсвэл гэрэл нэмээрэй.");
  else if (lum > 0.62 || clippedFrac > 0.08) issues.push("Хэт гэрэлтэй / гялбаатай байна. Шууд гэрлээс бага зэрэг холдоорой.");
  // raw grey-world gains > 1 on blue means the scene is yellow, etc.
  const [gr, gg, gb] = raw;
  let cast: LightingReport["cast"] = "none";
  if (gb / gr > 1.35) cast = "warm";
  else if (gr / gb > 1.35) cast = "cool";
  else if (gg < 0.82) cast = "green";
  else if (gg > 1.22) cast = "magenta";
  if (cast === "warm") issues.push("Шар (дулаан) гэрлийн нөлөө их байна. Өдрийн гэрэлд авбал илүү нарийвчлалтай.");
  if (cast === "cool") issues.push("Хөх (хүйтэн) гэрлийн нөлөө их байна. Өдрийн тархмал гэрэлд авбал илүү нарийвчлалтай.");
  if (cast === "green" || cast === "magenta") issues.push("Гэрэлтүүлэг өнгө гажуудуулж байна. Байгалийн гэрэлд дахин оролдоорой.");
  return { ok: issues.length === 0, issues, brightness: lum, cast };
}

/** Cheap lighting check for live camera frames (small canvas, few samples). */
export function quickLighting(canvas: HTMLCanvasElement, marks: NormalizedLandmark[]): LightingReport {
  const w = canvas.width, h = canvas.height;
  const d = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const { gains, rawGains } = whiteBalance(d, w, h, faceBox(marks, w, h));
  const s = sample(d, w, h, skinRegions(marks, w, h), gains, 60);
  return lightingReport(s.lum, s.clippedFrac, rawGains);
}

export async function analyzeCanvas(canvas: HTMLCanvasElement): Promise<AnalysisResult> {
  const t0 = performance.now();
  const lm = await getLandmarker("IMAGE");
  const res = lm.detect(canvas);
  const marks: NormalizedLandmark[] | undefined = res.faceLandmarks[0];
  if (!marks) throw new NoFaceError();

  const w = canvas.width, h = canvas.height;
  const d = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const box = faceBox(marks, w, h);
  const { gains, rawGains } = whiteBalance(d, w, h, box);

  const skin = sample(d, w, h, skinRegions(marks, w, h), gains, 900);
  if (skin.pts.length < 60) throw new NoFaceError();
  const clusters = kmeans(skin.pts, 4);
  const { lab, kept } = baseSkin(clusters);

  const eyes = sample(d, w, h, irisRegions(marks, w, h), gains, 150);
  const hair = sample(d, w, h, [hairRegion(marks, w, h)], gains, 300);
  const Ls = (p: Float32Array) => Array.from({ length: p.length / 3 }, (_, i) => p[i * 3]);
  const eyeL = median(Ls(eyes.pts));
  const hairL = median(Ls(hair.pts));

  const traits = computeTraits(lab, eyeL, hairL);
  return {
    traits, eyeL, hairL,
    skinHex: labToHex(lab),
    clusters: clusters.map((c, i) => ({ hex: labToHex(c), weight: c.weight, kept: kept[i] })),
    lighting: lightingReport(skin.lum, skin.clippedFrac, rawGains),
    face: box,
    ms: performance.now() - t0,
  };
}
