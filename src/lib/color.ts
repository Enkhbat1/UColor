// Color math: sRGB <-> CIELAB (D65), LCh, ΔE, WCAG contrast, Mongolian color names.

export type Lab = { L: number; a: number; b: number };

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** sRGB 0..255 linearised (lookup table, fast). */
export const lin8 = (v: number) => LIN[Math.max(0, Math.min(255, v | 0))];

const Xn = 0.95047, Yn = 1.0, Zn = 1.08883;
const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);

/** Linear RGB (0..1) to Lab. */
export function linToLab(r: number, g: number, b: number): Lab {
  const X = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const Z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b;
  const fx = f(X / Xn), fy = f(Y / Yn), fz = f(Z / Zn);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export const rgbToLab = (r: number, g: number, b: number) => linToLab(lin8(r), lin8(g), lin8(b));

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const hexToLab = (hex: string) => rgbToLab(...hexToRgb(hex));

export function labToHex({ L, a, b }: Lab): string {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
  const X = inv(fx) * Xn, Y = inv(fy) * Yn, Z = inv(fz) * Zn;
  const r = 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z;
  const g = -0.969266 * X + 1.8760108 * Y + 0.041556 * Z;
  const bl = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;
  const enc = (c: number) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0");
  };
  return ("#" + enc(r) + enc(g) + enc(bl)).toUpperCase();
}

export const chroma = (c: Lab) => Math.hypot(c.a, c.b);
export const hue = (c: Lab) => ((Math.atan2(c.b, c.a) * 180) / Math.PI + 360) % 360;
export const deltaE = (p: Lab, q: Lab) => Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);

/** Individual Typology Angle in degrees. */
export const ita = (c: Lab) => (Math.atan2(c.L - 50, c.b) * 180) / Math.PI;

export function itaCategory(v: number): string {
  if (v > 55) return "Маш цайвар";
  if (v > 41) return "Цайвар";
  if (v > 28) return "Дунд";
  if (v > 10) return "Шаргал бор";
  if (v > -30) return "Бор";
  return "Гүн бараан";
}

/** WCAG relative luminance and contrast. */
const relLum = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * lin8(r) + 0.7152 * lin8(g) + 0.0722 * lin8(b);
};
export function contrastRatio(a: string, b: string) {
  const l1 = relLum(a), l2 = relLum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Best text color on a swatch, with its WCAG rating. */
export function textOn(hex: string) {
  const cw = contrastRatio(hex, "#FFFFFF"), cb = contrastRatio(hex, "#111111");
  const useWhite = cw >= cb;
  const ratio = useWhite ? cw : cb;
  const grade = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA18" : "—";
  return { color: useWhite ? "#FFFFFF" : "#111111", ratio, grade };
}

/** Approximate Mongolian name for any color, derived from LCh. */
export function colorName(hex: string): string {
  const lab = hexToLab(hex);
  const C = chroma(lab), h = hue(lab), L = lab.L;
  if (C < 7) {
    if (L > 93) return "Цагаан";
    if (L > 80) return "Цайвар саарал";
    if (L > 50) return "Саарал";
    if (L > 22) return "Хар саарал";
    return "Хар";
  }
  let base: string;
  if (h >= 345 || h < 22) base = L > 68 ? "ягаан" : "час улаан";
  else if (h < 48) base = L > 72 ? "ягаан" : L < 38 ? "хүрэн улаан" : "улаан";
  else if (h < 72) base = L < 50 ? "бор" : L > 78 ? "тоорын" : "улбар шар";
  else if (h < 88) base = L < 52 ? "хүрэн" : C < 30 ? "элсэн шар" : "алтан шар";
  else if (h < 108) base = L < 55 ? "чидун" : "шар";
  else if (h < 160) base = L > 82 ? "гаа ногоон" : "ногоон";
  else if (h < 215) base = "оюу";
  else if (h < 262) base = "цэнхэр";
  else if (h < 300) base = L < 32 ? "хар хөх" : "хөх";
  else base = L > 72 ? "лаванда" : "нил ягаан";

  let prefix = "";
  if (C < 18) prefix = "бүдэг ";
  else if (C > 62) prefix = "тод ";
  if (L > 82 && !["тоорын", "гаа ногоон", "лаванда", "ягаан"].includes(base)) prefix = "цайвар " + prefix;
  else if (L < 30 && !["хар хөх", "хүрэн", "бор", "чидун", "хүрэн улаан"].includes(base)) prefix = "гүн " + prefix;
  const s = (prefix + base).trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** CIEDE2000 color difference — perceptually uniform, used for product/wardrobe matching. */
export function deltaE2000(x: Lab, y: Lab): number {
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const C1 = Math.hypot(x.a, x.b), C2 = Math.hypot(y.a, y.b);
  const Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1 = (1 + G) * x.a, a2 = (1 + G) * y.a;
  const c1 = Math.hypot(a1, x.b), c2 = Math.hypot(a2, y.b);
  const h1 = (Math.atan2(x.b, a1) * deg + 360) % 360, h2 = (Math.atan2(y.b, a2) * deg + 360) % 360;
  const dL = y.L - x.L, dC = c2 - c1;
  let dh = 0;
  if (c1 * c2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh / 2) * rad);
  const Lb = (x.L + y.L) / 2, cb = (c1 + c2) / 2;
  let hb = h1 + h2;
  if (c1 * c2 !== 0) {
    if (Math.abs(h1 - h2) > 180) hb = h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2;
    else hb = (h1 + h2) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad)
    + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hb - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(cb ** 7 / (cb ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lb - 50) ** 2) / Math.sqrt(20 + (Lb - 50) ** 2);
  const Sc = 1 + 0.045 * cb, Sh = 1 + 0.015 * cb * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}
