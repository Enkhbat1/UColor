// MediaPipe Face Landmarker loader (self-hosted wasm + model, cached) and landmark helpers.
import type { FaceLandmarker, NormalizedLandmark } from "@mediapipe/tasks-vision";

type Mode = "IMAGE" | "VIDEO";
let landmarkerP: Promise<FaceLandmarker> | null = null;
let currentMode: Mode = "IMAGE";

async function create(delegate: "GPU" | "CPU"): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks("/mediapipe");
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate },
    runningMode: "IMAGE",
    numFaces: 1,
  });
}

/** Loads once; later calls reuse the same instance. Call early to warm up. */
export function loadLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerP) {
    landmarkerP = create("GPU").catch(() => create("CPU")).then((lm) => {
      // First inference compiles GPU shaders (~2–3 s). Do it now, in the background,
      // so the user's real analysis is instant.
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      c.getContext("2d")!.fillRect(0, 0, 64, 64);
      try { lm.detect(c); } catch { /* ignore */ }
      return lm;
    });
    landmarkerP.catch(() => { landmarkerP = null; });
  }
  return landmarkerP;
}

export async function getLandmarker(mode: Mode): Promise<FaceLandmarker> {
  const lm = await loadLandmarker();
  if (mode !== currentMode) {
    await lm.setOptions({ runningMode: mode });
    currentMode = mode;
  }
  return lm;
}

export type Pt = { x: number; y: number };

export const toPx = (l: NormalizedLandmark, w: number, h: number): Pt => ({ x: l.x * w, y: l.y * h });
export const mid = (p: Pt, q: Pt, t = 0.5): Pt => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
export const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);

export type Ellipse = { c: Pt; rx: number; ry: number };

/**
 * Skin regions: both cheeks, forehead and chin — away from brows, eyes, nostrils, lips
 * and beard line. Built as ellipses around stable landmarks so they scale with the face.
 */
export function skinRegions(lm: NormalizedLandmark[], w: number, h: number): Ellipse[] {
  const P = (i: number) => toPx(lm[i], w, h);
  const faceW = dist(P(234), P(454));
  const r = faceW * 0.075;
  const leftCheek = mid(P(50), P(205), 0.45);
  const rightCheek = mid(P(280), P(425), 0.45);
  const forehead = mid(P(151), P(9), 0.15);
  const chin = mid(P(18), P(152), 0.55);
  return [
    { c: leftCheek, rx: r, ry: r },
    { c: rightCheek, rx: r, ry: r },
    { c: forehead, rx: r * 1.6, ry: r * 0.7 },
    { c: chin, rx: r * 0.9, ry: r * 0.55 },
  ];
}

/** Irises (needs the 478-point model). */
export function irisRegions(lm: NormalizedLandmark[], w: number, h: number): Ellipse[] {
  if (lm.length < 478) return [];
  const P = (i: number) => toPx(lm[i], w, h);
  const out: Ellipse[] = [];
  for (const [c, e] of [[468, 469], [473, 474]]) {
    const r = dist(P(c), P(e)) * 0.65;
    out.push({ c: P(c), rx: r, ry: r * 0.8 });
  }
  return out;
}

/** Hair just above the hairline (may be background for very short hair; handled downstream). */
export function hairRegion(lm: NormalizedLandmark[], w: number, h: number): Ellipse {
  const P = (i: number) => toPx(lm[i], w, h);
  const top = P(10), chin = P(152);
  const faceH = dist(top, chin);
  const ux = (top.x - chin.x) / faceH, uy = (top.y - chin.y) / faceH;
  const c = { x: top.x + ux * faceH * 0.1, y: top.y + uy * faceH * 0.1 };
  return { c, rx: faceH * 0.12, ry: faceH * 0.04 };
}

/** Face bounding box in pixels. */
export function faceBox(lm: NormalizedLandmark[], w: number, h: number) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const p of lm) {
    if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
  }
  return { x: x0 * w, y: y0 * h, w: (x1 - x0) * w, h: (y1 - y0) * h };
}

/** Visit pixels inside an ellipse, sub-sampled so we read at most ~maxPts pixels. */
export function forEachInEllipse(e: Ellipse, w: number, h: number, maxPts: number, fn: (idx: number) => void) {
  const area = Math.PI * e.rx * e.ry;
  const step = Math.max(1, Math.floor(Math.sqrt(area / maxPts)));
  const x0 = Math.max(0, Math.floor(e.c.x - e.rx)), x1 = Math.min(w - 1, Math.ceil(e.c.x + e.rx));
  const y0 = Math.max(0, Math.floor(e.c.y - e.ry)), y1 = Math.min(h - 1, Math.ceil(e.c.y + e.ry));
  for (let y = y0; y <= y1; y += step) {
    const dy = (y - e.c.y) / e.ry;
    for (let x = x0; x <= x1; x += step) {
      const dx = (x - e.c.x) / e.rx;
      if (dx * dx + dy * dy <= 1) fn((y * w + x) * 4);
    }
  }
}
