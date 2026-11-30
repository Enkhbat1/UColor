// Builds a Book for any season. Soft Autumn uses the hand-made reference data; the other
// seasons are assembled from the named-color library by scoring each color against the
// season's lightness, chroma and temperature, with season-specific wording.
import { SeasonId } from "../palettes";
import { hexToLab, chroma, hue, deltaE } from "../color";
import { Book, Sw, Look, MetalMark, sw, hx } from "./types";
import { LIB, LibColor, Fam } from "./library";
import { SOFT_AUTUMN } from "./softAutumn";

type Family = "spring" | "summer" | "autumn" | "winter";
type Kind = "light" | "true" | "bright" | "soft" | "deep";

interface Profile {
  family: Family; kind: Kind;
  L: [number, number]; C: [number, number];
  warm: boolean; tw: number;          // temperature weight
}

const P: Record<SeasonId, Profile> = {
  "light-spring": { family: "spring", kind: "light", L: [66, 90], C: [18, 55], warm: true, tw: 2 },
  "true-spring": { family: "spring", kind: "true", L: [54, 80], C: [35, 72], warm: true, tw: 3 },
  "bright-spring": { family: "spring", kind: "bright", L: [48, 76], C: [50, 100], warm: true, tw: 1.5 },
  "light-summer": { family: "summer", kind: "light", L: [66, 90], C: [8, 30], warm: false, tw: 2 },
  "true-summer": { family: "summer", kind: "true", L: [46, 75], C: [12, 42], warm: false, tw: 3 },
  "soft-summer": { family: "summer", kind: "soft", L: [40, 70], C: [6, 28], warm: false, tw: 1.5 },
  "soft-autumn": { family: "autumn", kind: "soft", L: [35, 75], C: [10, 40], warm: true, tw: 1.5 },
  "true-autumn": { family: "autumn", kind: "true", L: [33, 66], C: [30, 66], warm: true, tw: 3 },
  "deep-autumn": { family: "autumn", kind: "deep", L: [20, 50], C: [22, 58], warm: true, tw: 2 },
  "deep-winter": { family: "winter", kind: "deep", L: [16, 46], C: [25, 75], warm: false, tw: 1.5 },
  "true-winter": { family: "winter", kind: "true", L: [28, 62], C: [45, 95], warm: false, tw: 3 },
  "bright-winter": { family: "winter", kind: "bright", L: [40, 72], C: [60, 115], warm: false, tw: 1.5 },
};

const GEN: Record<Family, string> = { spring: "Хаврын", summer: "Зуны", autumn: "Намрын", winter: "Өвлийн" };
const KIND: Record<Kind, string> = { light: "цайвар", true: "жинхэнэ", bright: "тод", soft: "зөөлөн", deep: "гүн" };
const KEYWORDS: Record<SeasonId, string> = {
  "light-spring": "Цайвар · Гэгээлэг · Дулаан",
  "true-spring": "Дулаан · Тод · Алтлаг",
  "bright-spring": "Тод · Тунгалаг · Дулаавтар",
  "light-summer": "Цайвар · Зөөлөн · Сэрүүн",
  "true-summer": "Сэрүүн · Зөөлөн · Ягаавтар",
  "soft-summer": "Зөөлөн · Бүдэг · Сэрүүвтэр",
  "soft-autumn": "Зөөлөн · Бүдэг · Дулаавтар",
  "true-autumn": "Дулаан · Баялаг · Шороон",
  "deep-autumn": "Гүн · Дулаан · Баялаг",
  "deep-winter": "Гүн · Сэрүүн · Тодосголтой",
  "true-winter": "Сэрүүн · Тод · Цэвэр",
  "bright-winter": "Тод · Хурц · Сэрүүвтэр",
};

// ── color scoring ──
interface Lc extends LibColor { L: number; C: number; w: number }
const LCS: Lc[] = LIB.map((c) => {
  const lab = hexToLab(c.h);
  const C = chroma(lab);
  // Warmth: +1 golden/orange … −1 blue/violet; near-greys use the yellow–blue axis only.
  const w = C < 8 ? Math.max(-1, Math.min(1, lab.b / 8)) * (C / 8) : Math.cos(((hue(lab) - 70) * Math.PI) / 180);
  return { ...c, L: lab.L, C, w };
});
const lab = (h: string) => hexToLab(h);
const out = (v: number, [lo, hi]: [number, number]) => (v < lo ? lo - v : v > hi ? v - hi : 0);

const TW: Record<Kind, number> = { light: 3, true: 4, bright: 2.5, soft: 2.5, deep: 3 };
function score(c: Lc, p: Profile, opts: { dL?: number; dC?: number; wide?: number } = {}) {
  const yl = c.fam === "yellow" ? 14 : 0; // yellows are inherently light
  const L: [number, number] = [p.L[0] + yl / 3 + (opts.dL ?? 0) - (opts.wide ?? 0), p.L[1] + yl + (opts.dL ?? 0) + (opts.wide ?? 0)];
  const C: [number, number] = [p.C[0] + (opts.dC ?? 0), p.C[1] + (opts.dC ?? 0)];
  const t = p.warm ? (1 - c.w) / 2 : (1 + c.w) / 2;
  return out(c.L, L) / 9 + out(c.C, C) / 6 + t * TW[p.kind];
}

/** Best n colors from a pool, skipping near-duplicates and already-used names. */
function pick(pool: Lc[], n: number, s: (c: Lc) => number, used = new Set<string>(), minDE = 6): Lc[] {
  const res: Lc[] = [];
  for (const c of [...pool].sort((a, b) => s(a) - s(b))) {
    if (res.length >= n) break;
    if (used.has(c.n)) continue;
    if (res.some((r) => deltaE(lab(r.h), lab(c.h)) < minDE)) continue;
    res.push(c); used.add(c.n);
  }
  return res;
}
const famRec = (...f: Fam[]) => LCS.filter((c) => f.includes(c.fam) && !c.n.startsWith("Неон"));
const famAll = (...f: Fam[]) => LCS.filter((c) => f.includes(c.fam));
const toSw = (c: Lc): Sw => ({ n: c.n, h: c.h });
const lower = (s: string) => s.toLowerCase();
const byL = (a: { h: string }, b: { h: string }) => lab(b.h).L - lab(a.h).L;
function nearest(target: string, pool: Sw[]): Sw {
  const t = lab(target);
  return pool.reduce((best, c) => (deltaE(lab(c.h), t) < deltaE(lab(best.h), t) ? c : best), pool[0]);
}

// ── hair, by season family ──
const HAIR: Record<Exclude<Family, "autumn">, Pick<Book, "hairIntro" | "hairNatural" | "hairBold" | "hairTech" | "hairAvoid" | "hairTips" | "hairFoot">> = {
  spring: {
    hairIntro: "Үсчинд энэ хуудсыг үзүүлээрэй. Дулаан, алтлаг, гэгээлэг суурьтай өнгө сонгоорой.",
    hairNatural: [
      { group: "Алтлаг хүрэн", colors: sw("Дулаан хүрэн 6e4a30|Алтлаг хүрэн 7a5230|Цайвар хүрэн 8a6446|Зөгийн бал 9a6a3a|Карамель a0703f") },
      { group: "Шаргал", colors: sw("Алтан шаргал c9a15e|Зөгийн шаргал b88a50|Элсэн шаргал c8a676|Хүрэл шаргал a87a48|Цайвар карамель b58250") },
      { group: "Улаан шаргал", colors: sw("Цагаан гаа d07a3a|Тоорын зэс c8784a|Алтан зэс b8622e|Шанц 8b4a2b|Зэс хүрэн 8a4a2a") },
      { group: "Хар хүрэн", colors: sw("Хар хүрэн 3a2a22|Шоколад 5a3b2b|Мока 6a4e3d|Кофе хар 3a2c24|Хүрэн хар 2e211b") },
    ],
    hairBold: [
      { n: "Алтан шаргал", h: "#c9a15e", d: "Дулаан, гэрэлтэй. Хамгийн гоё зохино." },
      { n: "Цагаан гаа", h: "#d07a3a", d: "Тод, улбар шар зэс." },
      { n: "Зөгийн бал", h: "#b88a50", d: "Хар хүрэн үсэнд амархан тогтоно." },
      { n: "Тоорын зэс", h: "#d8906a", d: "Зөөлөн, залуу харагдуулна." },
      { n: "Карамель", h: "#a0703f", d: "Өдөр тутамд хамгийн тохиромжтой." },
      { n: "Тоор пастел", h: "#eeb39a", d: "Пастел хүсвэл ягаан биш тоор." },
      { n: "Алтан зэс", h: "#b8622e", d: "Улаавтар, гэрэлтэй." },
      { n: "Шаргал хүрэн", h: "#8a6446", d: "Байгалийн, зөөлөн." },
    ],
    hairTech: [
      { t: "Алтан гэрэл", d: "Хар хүрэн суурь дээр нарийн алтан судал.", colors: ["#3a2a22", "#c9a15e"] },
      { t: "Доод давхарга", d: "Үсний доор нь цагаан гаа. Сул тавихад харагдана.", colors: ["#3a2a22", "#d07a3a"] },
      { t: "Нүүрний хоёр тал", d: "Урд талын үсэнд зөгийн бал, карамель.", colors: ["#3a2a22", "#c9a15e"] },
    ],
    hairAvoid: sw("Платин e8e4da|Үнсэн шаргал bdb4a3|Мөнгөлөг саарал a9b1bc|Хөх хар 10141c|Нил ягаан 6b2148|Хүйтэн ягаан e7b8d0|Бургунди 5e1a2a|Цэнхэр 3a6fd8"),
    hairTips: ["Тод үстэй бол хөмсгөө үсний өнгөтэй ойртуулаарай.", "Шаргал өнгөнд шар туяа арилгах (нил) шампунь бүү хэрэглээрэй.", "Цайвар өнгөнд үсээ цайруулах шаардлагатай.", "Алтлаг туяа нүүрийг гэрэлтүүлнэ."],
    hairFoot: "Хар хүрэн суурьтай үсэнд зөгийн бал, карамель хамгийн амархан тогтоно",
  },
  summer: {
    hairIntro: "Үсчинд энэ хуудсыг үзүүлээрэй. Сэрүүн, үнсэн, зөөлөн суурьтай өнгө сонгоорой.",
    hairNatural: [
      { group: "Үнсэн хүрэн", colors: sw("Хар үнсэн 3e3432|Хүйтэн хүрэн 5a4a42|Үнсэн хүрэн 6e5e54|Саарал хүрэн 7a6a60|Цайвар үнсэн 8e7e72") },
      { group: "Үнсэн шаргал", colors: sw("Хүйтэн шаргал a8987e|Бежийн шаргал b8a88e|Үнсэн шаргал bdb4a3|Шампан шаргал cbbfa4|Сувдан шаргал d2c8b8") },
      { group: "Сарнайн хүрэн", colors: sw("Үзмийн хүрэн 5a3038|Хүйтэн махагон 5e2a30|Сарнайн хүрэн 7a4e4e|Тоос ягаан хүрэн 8a6060|Ягаан алт b48a80") },
      { group: "Хар", colors: sw("Зөөлөн хар 2e2a2a|Үнсэн хар 2e2e30|Хүйтэн хар 1e1e22|Хар хүрэн 3a302e|Байгалийн хар 221e1e") },
    ],
    hairBold: [
      { n: "Үнсэн хүрэн", h: "#6e5e54", d: "Сэрүүн, зөөлөн. Хамгийн гоё зохино." },
      { n: "Ягаан алт", h: "#b48a80", d: "Зөөлөн ягаавтар туяа." },
      { n: "Хүйтэн махагон", h: "#5e2a30", d: "Улаан биш, ягаавтар гүн өнгө." },
      { n: "Мөнгөлөг шаргал", h: "#cbbfa4", d: "Цайвар, сэрүүн. Цайруулалт шаардана." },
      { n: "Лаванда пастел", h: "#b8a8c8", d: "Пастел хүсвэл тоор биш лаванда." },
      { n: "Тоос ягаан", h: "#c9a0a8", d: "Зөөлөн, моодны өнгө." },
      { n: "Үзмийн хүрэн", h: "#5a3038", d: "Хар үсэнд гүн ягаавтар туяа." },
      { n: "Саарал хүрэн", h: "#7a6a60", d: "Байгалийн, тайван." },
    ],
    hairTech: [
      { t: "Үнсэн уусгалт", d: "Хар суурь дээр үзүүр рүүгээ үнсэн хүрэн.", colors: ["#2e2a2a", "#8e7e72"] },
      { t: "Доод давхарга", d: "Үсний доор нь хүйтэн махагон.", colors: ["#2e2a2a", "#5e2a30"] },
      { t: "Нүүрний хоёр тал", d: "Урд талын үсэнд үнсэн шаргал.", colors: ["#2e2a2a", "#bdb4a3"] },
    ],
    hairAvoid: sw("Зэс b8622e|Цагаан гаа d07a3a|Алтан шаргал c9a15e|Улбар хүрэн a45a30|Хөх хар 10141c|Неон ягаан ff5fa2|Шар d9b03a|Тод улаан c8102e"),
    hairTips: ["Шар туяа гарвал нил шампунь хэрэглээрэй.", "Үнсэн өнгө хурдан шарладаг тул тогтмол тонер хийлгээрэй.", "Хөмсгөө үнсэн хүрэн өнгөтэй ойртуулаарай.", "Хэт хар үс нүүрийг хатуу харагдуулна."],
    hairFoot: "Хар суурьтай үсэнд үнсэн хүрэн, ягаан алт хамгийн зөөлөн харагдана",
  },
  winter: {
    hairIntro: "Үсчинд энэ хуудсыг үзүүлээрэй. Гүн, сэрүүн, тод тодосголтой өнгө сонгоорой.",
    hairNatural: [
      { group: "Хар", colors: sw("Хөх хар 10141c|Тас хар 141414|Байгалийн хар 1e1a1a|Зөөлөн хар 2a2626|Хүйтэн хар 1a1c22") },
      { group: "Хар хүрэн", colors: sw("Эспрессо 2e2420|Хар шоколад 33261f|Гүн хүрэн 3a2a26|Хүйтэн шоколад 3e302c|Үнсэн хүрэн 4a3e3a") },
      { group: "Улаан хар", colors: sw("Интоор хар 4a1420|Гүн бургунди 5e1a2a|Дарс 6e1e34|Хүйтэн махагон 5e2a30|Нил улаан 5a2040") },
      { group: "Гүн өнгө", colors: sw("Хөх хар 1a2030|Шөнийн хөх 1e2438|Гүн нил 2e1e38|Хар чавга 3a1e30|Нүүрс хар 262628") },
    ],
    hairBold: [
      { n: "Хөх хар", h: "#10141c", d: "Гялалзсан, тод. Хамгийн гоё зохино." },
      { n: "Бургунди", h: "#5e1a2a", d: "Хар үсэнд гүн улаан туяа." },
      { n: "Интоор", h: "#7a1428", d: "Тод, хүйтэн улаан." },
      { n: "Гүн чавга", h: "#4a1e3a", d: "Нил ягаавтар, моодны өнгө." },
      { n: "Эспрессо", h: "#2e2420", d: "Хараас зөөлөн, байгалийн." },
      { n: "Мөнгөлөг", h: "#c0c0c8", d: "Цайвар, хүйтэн. Цайруулалт шаардана." },
      { n: "Хөх туяа", h: "#1e2a4a", d: "Хар үсэнд гэрэлд л харагдана." },
      { n: "Тод фуксиа", h: "#a3195b", d: "Зоригтой хүнд зориулсан." },
    ],
    hairTech: [
      { t: "Бургунди уусгалт", d: "Хар суурь дээр үзүүр рүүгээ бургунди.", colors: ["#141414", "#6e1e34"] },
      { t: "Доод давхарга", d: "Үсний доор нь интоор эсвэл гүн чавга.", colors: ["#141414", "#7a1428"] },
      { t: "Нүүрний хоёр тал", d: "Урд талын үсэнд хөх хар туяа.", colors: ["#141414", "#2a3a5a"] },
    ],
    hairAvoid: sw("Зэс b8622e|Цагаан гаа d07a3a|Алтан шаргал c9a15e|Карамель a0703f|Зөгийн бал b88a50|Улбар хүрэн a45a30|Тоор пастел e8a888|Шар d9b03a"),
    hairTips: ["Хар үс таны хамгийн сайн байгалийн өнгө.", "Улаавтар, шаргал туяа гарвал хүйтэн тонер хийлгээрэй.", "Тод үстэй бол уруулаа ч тодруулаарай.", "Гялалзсан үс тод тодосголыг улам тодруулна."],
    hairFoot: "Хар үсэнд бургунди, гүн чавга хамгийн амархан тогтоно",
  },
};

// ── wording by temperature / kind ──
function words(id: SeasonId, p: Profile) {
  const warm = p.warm, winter = p.family === "winter";
  return {
    brightIntro: (warm
      ? ["Тод өнгө өмсөж болно. Гол нь хүйтэн, неон биш,", "дулаан, баялаг", "тод өнгийг сонгох."]
      : ["Тод өнгө өмсөж болно. Гол нь улбар шар, шаргал биш,", "сэрүүн, цэвэр", "тод өнгийг сонгох."]) as [string, string, string],
    baseFoot: winter ? "Цагаан, хар, саарал таны хамгийн сайн суурь өнгө"
      : warm ? "Цагаан, хар, саарлын оронд дулаан суурь өнгө" : "Тас хар, шаргал бежийн оронд зөөлөн сэрүүн суурь өнгө",
    brightFoot: p.kind === "soft" ? "Тод өнгийг эхлээд цүнх, гутал, ороолтоор туршаарай"
      : p.kind === "bright" ? "Тод өнгө бол таны давуу тал: зоригтой өмсөөрэй" : "Тод өнгийг суурь өнгөтэй хослуулбал хамгийн цэвэрхэн харагдана",
    wardrobeFoot: winter ? "Хар, хар хөх арьсан цүнх, гутал танд хамгийн сайн зохино"
      : warm ? "Хар биш, хүрэн арьсан цүнх, гутал илүү зохино" : "Шаргал хүрэн биш, саарал, хар хөх, бордо арьсан цүнх, гутал илүү зохино",
    wardrobeNote: warm
      ? "Нүдний шил: яст мэлхийн хээ, хүрэн, алтлаг хүрээ. Материал: ноос, илгэ, маалинга, " + (p.kind === "bright" ? "гялалзсан торго." : "бүдэг гялалзалттай торго.")
      : winter ? "Нүдний шил: хар, мөнгөлөг, тунгалаг хүрээ. Материал: гөлгөр арьс, сатин, торго, нягт ноос."
      : "Нүдний шил: саарал, мөнгөлөг, ягаавтар хүрээ. Материал: кашемир, нимгэн трикотаж, шифон, зөөлөн торго.",
    makeupFoot: p.kind === "soft" ? "Бүтэц: гөлгөр, хилэн, торгомсог. Хэт гялгар, цацрагтай биш."
      : p.kind === "bright" ? "Бүтэц: сатин, тунгалаг, гялгар. Хэт бүдэг, тоосорхог биш."
      : p.kind === "light" ? "Бүтэц: хөнгөн, тунгалаг, гэрэлтсэн. Хэт хүнд, бараан биш."
      : p.kind === "deep" ? "Бүтэц: хилэн, сатин, баялаг. Хэт цайвар, пастел биш." : "Бүтэц: сатин, хагас гялгар. Хэт неон, хэт бүдэг биш.",
    boldIntro: warm ? "Гоёлын үдэш, зураг авалт, зуны өдөр. Дулаан, баялаг тод өнгийг сонгоорой." : "Гоёлын үдэш, зураг авалт, баяр ёслол. Сэрүүн, цэвэр тод өнгийг сонгоорой.",
    glitter: warm ? "алтлаг, хүрэл, шампанск. Мөнгөлөг биш." : "мөнгөлөг, сувдан, хүйтэн ягаан. Алтлаг биш.",
    boldFoot: "Тод өнгийг тод хувцастай хослуулбал хамгийн гоё",
    fabrics: warm ? "Ноос, илгэ, маалинга, бүдэг гялалзалттай торго илүү зохино." : winter ? "Гөлгөр арьс, сатин, торго, нягт ноос илүү зохино." : "Кашемир, шифон, зөөлөн трикотаж илүү зохино.",
    metal: warm ? "алт" : "мөнгө",
    id,
  };
}

function metals(p: Profile): Book["metals"] {
  const m = (n: string, h: string, mark: MetalMark) => ({ n, h, mark });
  if (p.warm) return [m("Алт", "#d4a74a", "ok"), m("Ягаан алт", "#d99a80", p.kind === "light" || p.kind === "soft" ? "ok" : "maybe"), m("Хүрэл", "#a88a62", "ok"), m("Цөцгий сувд", "#ece2d0", "ok"), m("Мөнгө", "#b9bec6", "maybe")];
  if (p.family === "winter") return [m("Мөнгө", "#c4c8d0", "ok"), m("Цагаан алт", "#dfe2e6", "ok"), m("Цагаан сувд", "#f2f2f4", "ok"), m("Алт", "#d4a74a", p.kind === "bright" ? "ok" : "maybe"), m("Хүрэл", "#a88a62", "no")];
  return [m("Мөнгө", "#c4c8d0", "ok"), m("Цагаан алт", "#dfe2e6", "ok"), m("Ягаан алт", "#d9a8a0", "ok"), m("Ягаан сувд", "#efe0e0", "ok"), m("Алт", "#d4a74a", "maybe")];
}

// Cool seasons swap the orange/brown families for blue and cool neutrals.
const FAMS_WARM: [string, Fam[]][] = [["Улаан", ["red"]], ["Ягаан", ["pink"]], ["Улбар шар", ["orange"]], ["Шар", ["yellow"]], ["Ногоон", ["green"]], ["Цэнхэр, хөх ногоон", ["teal", "blue"]], ["Нил ягаан", ["purple"]], ["Хүрэн", ["brown"]]];
const FAMS_COOL: [string, Fam[]][] = [["Улаан", ["red"]], ["Ягаан", ["pink"]], ["Нил ягаан", ["purple"]], ["Цэнхэр", ["blue"]], ["Хөх ногоон", ["teal"]], ["Ногоон", ["green"]], ["Шар", ["yellow"]], ["Саарал, хар хөх", ["neutral", "brown"]]];

const books = new Map<SeasonId, Book>();

export function bookFor(id: SeasonId): Book {
  if (id === "soft-autumn") return SOFT_AUTUMN;
  const hit = books.get(id);
  if (hit) return hit;
  const b = build(id);
  books.set(id, b);
  return b;
}

function build(id: SeasonId): Book {
  const p = P[id], w = words(id, p);
  const okTemp = (c: Lc) => p.warm || c.fam === "neutral" || c.fam === "brown" || c.w < 0.85;
  const fam = (...f: Fam[]) => famRec(...f).filter(okTemp);
  const s = (o?: Parameters<typeof score>[2]) => (c: Lc) => score(c, p, o);
  const fams = p.warm ? FAMS_WARM : FAMS_COOL;

  // Base neutrals: 16 spread from light to dark.
  const extremesOk = p.family === "winter";
  const neutralPool = fam("neutral", "brown").concat(fam("blue").filter((c) => c.L < 35));
  const ns = (c: Lc) => {
    let v = (p.warm ? (1 - c.w) / 2 : (1 + c.w) / 2) * 2.5 + Math.max(0, c.C - (p.kind === "bright" || p.kind === "true" ? 30 : 24)) / 6;
    if (!extremesOk && c.C < 3 && (c.L > 97 || c.L < 12)) v += 4;
    if (p.kind === "light" && c.L < 25) v += 2;
    if (p.kind === "deep" && c.L > 92) v += 1;
    return v;
  };
  const usedB = new Set<string>();
  const [tHi, tLo] = p.family === "winter" ? [100, 2] : { light: [97, 34], soft: [94, 22], true: [96, 15], bright: [98, 12], deep: [92, 10] }[p.kind];
  const targets = Array.from({ length: 16 }, (_, i) => tHi - i * ((tHi - tLo) / 15));
  const base: Sw[] = [];
  for (const t of targets) {
    const c = pick(neutralPool, 1, (c) => ns(c) + Math.abs(c.L - t) / 7, usedB, 3)[0];
    if (c) base.push(toSw(c));
  }
  base.sort(byL);

  // Palette: 8 families × 8 (cool seasons' neutral family = every other base color).
  const usedP = new Set<string>();
  const palette = fams.map(([family, f]) => ({
    family,
    colors: f.includes("neutral") ? base.filter((_, i) => i % 2 === 1) : pick(fam(...f), 8, s(), usedP).sort(byL).map(toSw),
  }));
  const palAll = palette.flatMap((f) => f.colors);

  // Avoid: 3 worst per family (neutrals first), skipping anything already recommended.
  const rec = new Set([...palAll, ...base].map((c) => c.n));
  const avoidFams: Fam[][] = [["neutral"], ["blue"], ["pink"], ["red"], ["orange"], ["yellow"], ["green", "teal"], ["purple"]];
  const usedA = new Set<string>(rec);
  const avoidSc = (c: Lc) => {
    if (p.family === "winter" && c.C < 3) return 99;
    return -((p.warm ? (1 - c.w) / 2 : (1 + c.w) / 2) * 4 + out(c.C, [p.C[0] - 5, p.C[1] + 10]) / 12 + out(c.L, [p.L[0] - 10, p.L[1] + 10]) / 14);
  };
  const avoid = avoidFams.flatMap((f) => pick(famAll(...f), 3, avoidSc, usedA, 10).map(toSw));

  // 8 swaps: avoided color → closest recommended color.
  const recAll = [...palAll, ...base];
  const swaps: [Sw, Sw][] = [0, 1, 3, 4, 6, 9, 15, 10].map((i) => avoid[i]).filter(Boolean)
    .map((a) => [a, nearest(a.h, recAll.filter((r) => Math.abs(lab(r.h).L - lab(a.h).L) < 40))] as [Sw, Sw]);

  // Bright: 3 per family with a more saturated target.
  const usedBr = new Set<string>();
  const brightOpts = { dC: p.kind === "bright" ? 10 : 22, wide: 6 };
  const brightFams: Fam[][] = p.warm ? [["red"], ["orange"], ["yellow"], ["green"], ["teal"], ["blue"], ["pink"], ["purple"]] : [["red"], ["pink"], ["purple"], ["blue"], ["teal"], ["green"], ["yellow"], ["red", "pink"]];
  const bright = brightFams.flatMap((f) => pick(fam(...f), 3, s(brightOpts), usedBr, 7)).map(toSw);
  const brightBad = pick(LCS.filter((c) => c.C > 55), 6, (c) => -((p.warm ? (1 - c.w) : (1 + c.w)) * 3 + c.C / 40), new Set(bright.map((b) => b.n)), 25).map(toSw);
  const usedS = new Set<string>();
  const brightSwaps = brightBad.map((a) => {
    const z = nearest(a.h, bright.filter((b) => !usedS.has(b.n)));
    usedS.add(z.n);
    return [a, z] as [Sw, Sw];
  });

  // Helpers for wording.
  const light = base[0], light2 = base[1], mid = base[Math.floor(base.length / 2) - 1], dark = base[base.length - 1], dark2 = base[base.length - 2];
  const n = (c: Sw) => lower(c.n);
  const lipsPool = p.warm ? fam("red", "pink", "orange", "brown") : fam("red", "pink").concat(fam("purple").filter((c) => c.L < 40));

  const brightTips = [
    { b: "Доод хувцаснаас эхлээрэй.", t: "Тод юбка, өмд, гутал, цүнх нүүрнээс хол тул хамгийн аюулгүй." },
    { b: "Нэг тод + суурь.", t: `Тод цамц өмсвөл бусдыг нь ${n(mid)}, ${n(light)}, ${n(dark)} болгоорой.` },
    { b: "Уруулаа тодруулаарай.", t: "Тод хувцастай бол уруулаа ч тодруулаарай. Эс бөгөөс хувцас таныг давамгайлна." },
    { b: "Хүзүүвчинд суурь өнгө.", t: `Тод пальто, цамцан дээр ${n(light)}, ${n(mid)} ороолт ороогоорой.` },
    { b: "Хээтэй хувцас.", t: p.kind === "soft" ? "Тод өнгө бүдэг өнгөтэй холилдсон хээ нүүрэнд зөөлөн." : "Тод өнгө суурь өнгөтэй холилдсон хээ нүүрэнд тэнцвэртэй." },
    { b: p.warm ? "Алтан чимэглэл." : "Мөнгөн чимэглэл.", t: `${p.warm ? "Алт" : "Мөнгө"} тод өнгийг таны арьстай холбож өгнө.` },
  ];
  const combo = (a: Sw, z: Sw, c: Sw, d: string) => ({ colors: [a.h, z.h, c.h], d });
  const brightCombos = [
    combo(bright[0], mid, light, `${bright[0].n} цамц + ${n(mid)} өмд + ${n(light)} пальто`),
    combo(bright[9] ?? bright[1], light2, dark, `${bright[9]?.n ?? bright[1].n} даашинз + ${p.warm ? "алтан" : "мөнгөн"} чимэглэл + ${n(dark)} гутал`),
    combo(bright[6] ?? bright[2], base[10] ?? mid, dark2, `${bright[6]?.n ?? bright[2].n} сүлжмэл + ${n(base[10] ?? mid)} өмд + ${n(dark2)} цүнх`),
    combo(bright[18] ?? bright[3], light2, mid, `${bright[18]?.n ?? bright[3].n} блуз + ${n(light2)} юбка + ${n(mid)} цүнх`),
    combo(bright[12] ?? bright[4], light, dark, `${bright[12]?.n ?? bright[4].n} пальто + ${n(light)} сүлжмэл + ${n(dark)} өмд`),
    combo(bright[3] ?? bright[5], palAll[36] ?? mid, dark, `${bright[3]?.n ?? bright[5].n} цамц + ${n(palAll[36] ?? mid)} өмд + ${n(dark)} гутал`),
  ];

  // Wardrobe.
  const pal = (i: number, j: number) => palette[i]?.colors[j] ?? palAll[(i * 8 + j) % palAll.length];
  const wardrobe = [
    { t: "Цамц, блуз, сүлжмэл", note: "Нүүрний ойр. Хамгийн чухал.", colors: [base[0], base[1], pal(1, 1), pal(1, 3), pal(0, 2), pal(4, 2), pal(5, 3), pal(3, 2)] },
    { t: "Пальто, куртка", note: "Олон жил өмсөх суурь өнгө.", colors: [base[5], base[4], base[7], base[9], base[11], base[13], pal(0, 5), pal(5, 6)] },
    { t: "Өмд, юбка", note: "Нүүрнээс хол, илүү чөлөөтэй.", colors: [base[3], base[6], base[8], base[10], base[12], base[14], pal(5, 5), base[15]] },
    { t: "Даашинз, гоёлын", note: p.kind === "light" ? "Цайвар, зөөлөн өнгө." : "Гүн, баялаг өнгө.", colors: [pal(5, 6), pal(0, 4), pal(0, 7), pal(3, 4), pal(6, 5), pal(1, 4), pal(4, 6), pal(6, 7)] },
    { t: "Цүнх, гутал, бүс", note: p.warm ? "Хүрэн арьсан өнгө." : p.family === "winter" ? "Хар, хар хөх арьс." : "Саарал, хар хөх арьс.", colors: [base[9], base[11], base[6], base[13], base[10], base[12], pal(0, 7), base[15]] },
  ].map((x) => ({ ...x, colors: x.colors.filter(Boolean).slice(0, 8) }));

  // Makeup.
  const usedL = new Set<string>();
  const lips = pick(lipsPool, 12, s({ dL: -8, wide: 8 }), usedL, 5).sort(byL).map(toSw);
  const blush = pick(fam("pink", "orange", ...(p.warm ? (["brown"] as Fam[]) : [])), 8, s({ dL: 6, dC: -4, wide: 4 }), new Set(), 4).sort(byL).map(toSw);
  const eyes = [
    ...[1, 3, 6, 9, 12, 15].map((i) => base[i]).filter(Boolean),
    ...pick(fam("green", "teal", "blue", "purple", "brown", "orange"), 6, s({ dL: -8, dC: -10 }), new Set(base.map((b) => b.n)), 8).sort(byL).map(toSw),
  ];
  const ln = p.warm ? hx("4a3428 3a2a22") : hx("2b2b2e 1c2541");
  const brows = [
    { t: "Хөмсөг", d: p.warm ? "Зөөлөн хүрэн. Хар биш." : p.family === "winter" ? "Хар хүрэн эсвэл зөөлөн хар." : "Үнсэн хүрэн. Шаргал биш.", colors: p.warm ? hx("7a6150 5a4636 4a3a2e") : p.family === "winter" ? hx("3a302e 2a2626 1e1e22") : hx("7a6e68 5e5450 4a4240") },
    { t: "Нүдний зураас, сормуус", d: p.warm ? "Хүрэн эсвэл хар хүрэн." : "Хар эсвэл хар хөх.", colors: ln },
    { t: "Гэрэлтүүлэгч", d: p.warm ? "Шампанск, алтлаг. Мөнгөлөг биш." : "Сувдан, мөнгөлөг ягаан. Алтлаг биш.", colors: p.warm ? hx("e8d3b0 e3c49c") : hx("efe8ee e2d6de") },
    { t: "Сүүдэрлэгч", d: p.warm ? "Бор саарал саармаг хүрэн." : "Саарал хүрэн, сэрүүн туяатай.", colors: p.warm ? hx("a08670 8e7663") : hx("9a8e8c 857a78") },
  ];
  const look = (t: string, l: Sw, bl: Sw, e1: Sw, e2: Sw, d: string): Look => ({ t, colors: [l.h, bl.h, e1.h, e2.h], d });
  const looks = [
    look("Өдөр тутмын", lips[1], blush[0], eyes[1], eyes[4], `${lips[1].n} уруул, ${n(blush[0])} хацар, ${n(eyes[1])}-${n(eyes[4])} зовхи.`),
    look("Ажлын", lips[4], blush[2], eyes[2], eyes[5], `${lips[4].n} уруул, ${n(blush[2])} хацар, ${n(eyes[5])} зураас.`),
    look("Болзоо", lips[3], blush[4], eyes[3], eyes[8], `${lips[3].n} уруул, ${n(blush[4])} хацар, ${n(eyes[3])}-${n(eyes[8])} нүд.`),
    look("Оройн", lips[11], blush[5], eyes[9], eyes[11], `${lips[11].n} уруул, ${n(eyes[9])}-${n(eyes[11])} утаан нүд.`),
  ];
  const makeupAvoid = p.warm
    ? { colors: hx("e0218a f4a6c8 7b2fbe 3a6fd8 c4cad2 111111"), d: "фуксиа, хөх ягаан, нил уруул; мөнгөлөг, хөх сувдан гялбаа; хар хөмсөг." }
    : { colors: hx("ff6a13 e8893f d4a21e c0682e d9a441 8a5a35"), d: "улбар шар, шүрэн, тоорын уруул; алтлаг, хүрэл гялбаа; шаргал хүрэн хөмсөг." };

  // Bold makeup.
  const boldS = s({ dC: p.kind === "bright" ? 8 : 20, dL: -4, wide: 6 });
  const boldLips = pick(lipsPool.filter((c) => c.fam !== "brown"), 8, boldS, new Set(), 6).sort(byL).map(toSw);
  const boldBlush = pick(fam("pink", "orange", "red"), 4, s({ dC: 12, dL: 8 }), new Set(), 6).map(toSw);
  const boldEyes = pick(fam("yellow", "orange", "green", "teal", "blue", "purple"), 8, boldS, new Set(), 10).map(toSw);
  const boldLiner = pick(fam("teal", "green", "blue", "purple", "brown"), 4, s({ dL: -12, dC: 8 }), new Set(), 12).map(toSw);
  const boldNails = [boldLips[0], boldLips[3], bright[7] ?? bright[0], bright[13] ?? bright[1], bright[16] ?? bright[2], boldLips[7] ?? boldLips[1]].filter(Boolean);
  const nude = lower(lips[0].n);
  const boldLooks = [
    look(`${boldLips[1].n} уруул`, boldLips[1], boldBlush[0], eyes[1], eyes[6], `Тод ${n(boldLips[1])} уруул, зөөлөн ${n(boldBlush[0])} хацар, ${n(eyes[1])} зовхи, нимгэн зураас.`),
    look(`${boldEyes[4].n} нүд`, boldEyes[4], boldEyes[0], lips[0], blush[1], `${boldEyes[4].n} зураас, дотор буланд ${p.warm ? "алтан" : "мөнгөлөг"} гялбаа, ${nude} уруул.`),
    look(`${boldEyes[0].n}-${n(boldEyes[2])} нүд`, boldEyes[0], boldEyes[2], boldEyes[7] ?? boldEyes[3], boldLips[2], `${boldEyes[0].n} ба ${n(boldEyes[2])} зовхи, ${n(boldEyes[7] ?? boldEyes[3])} зураас, тод ${n(boldLips[2])} уруул.`),
  ];
  const boldRules = [
    { b: "Нэг цэгт тодруулаарай.", t: "Уруул эсвэл нүдний аль нэгийг нь тод болгоорой." },
    { b: "Тод уруул бол", t: `нүдийг ${n(eyes[1])}, ${n(eyes[4])} өнгөөр хөнгөн будна.` },
    { b: "Тод нүд бол", t: `уруулд зөөлөн эсвэл ${nude} өнгө.` },
    { b: "Гялбаа:", t: w.glitter },
    { b: "Суурь будаг", t: "жигд байх тусам тод өнгө цэвэрхэн харагдана." },
    { b: "Хувцастайгаа", t: "уялдуулаарай: тод хувцас бол уруулаа ч тодруулаарай." },
  ];
  const boldAvoid = p.warm
    ? { colors: hx("e0218a ff5fa2 c8102e 3a6fd8 c4cad2 7b2fbe"), d: "фуксиа, неон ягаан, хүйтэн улаан, цэнхэр, мөнгөлөг, нил сүүдэр." }
    : { colors: hx("ff6a13 ff8c00 e3a21a c0682e d9a441 8a9a2e"), d: "неон улбар, мандарин, шар, зэс, алтлаг, чидун сүүдэр." };

  // Foundation.
  const nums = p.kind === "light" ? ["13", "17"] : p.kind === "deep" ? ["23", "25"] : ["21", "23"];
  const tones = p.warm ? ["N", "W"] : ["C", "N"];
  const fhex = (num: string, t: string) => {
    const L = { "13": 0, "17": 1, "21": 2, "23": 3, "25": 4 }[num]!;
    const warm = t === "W" ? 1 : t === "C" ? -1 : 0;
    const baseC = ["f3dccb", "eed2bc", "ead0b5", "ddbb98", "cfa47e"][L];
    const adj = (h: string, dr: number, dg: number, db: number) => "#" + [0, 2, 4].map((k, i) => Math.max(0, Math.min(255, parseInt(h.slice(k, k + 2), 16) + [dr, dg, db][i])).toString(16).padStart(2, "0")).join("");
    return warm > 0 ? adj(baseC, -2, -8, -14) : warm < 0 ? adj(baseC, 0, -4, 4) : "#" + baseC;
  };
  const foundation = nums.flatMap((num) => tones.map((t) => ({ n: `${num} ${t}`, h: fhex(num, t) })));
  const foundationText = p.warm
    ? `Дугаар ${nums[0]}–${nums[1]}, N (саармаг) эсвэл W (дулаан) тэмдэгтэй. Хэт ягаан (C) суурь будгаас зайлсхийгээрэй. Улайлтыг шаргал-тоорын засагч будгаар дараарай. Нунтаг пудр: шаргал беж.`
    : `Дугаар ${nums[0]}–${nums[1]}, C (сэрүүн) эсвэл N (саармаг) тэмдэгтэй. Хэт шаргал (W, Y) суурь будгаас зайлсхийгээрэй. Шарлалтыг ягаавтар засагч будгаар дараарай. Нунтаг пудр: тунгалаг эсвэл ягаавтар беж.`;

  // Combos (12) + pocket card.
  const L2 = (c: Sw) => n(c);
  const c3 = (t: string, a: Sw, z: Sw, c: Sw, d: string): Look => ({ t, colors: [a.h, z.h, c.h], d });
  const combos = [
    c3("Өдөр тутмын", light, mid, base[12] ?? dark, `${light.n} цамц + ${L2(mid)} пальто + ${L2(base[12] ?? dark)} өмд`),
    c3("Онцлох", pal(0, 2), base[3], dark, `${pal(0, 2).n} сүлжмэл + ${L2(base[3])} юбка + ${L2(dark)} гутал`),
    c3("Байгалийн", pal(4, 4), light, base[10], `${pal(4, 4).n} куртка + ${L2(light)} футболк + ${L2(base[10])} цүнх`),
    c3("Ажлын", base[9], pal(1, 1), dark, `${base[9].n} костюм + ${L2(pal(1, 1))} блуз + ${L2(dark)} гутал`),
    c3("Ажлын 2", dark2, light2, base[6], `${dark2.n} пиджак + ${L2(light2)} цамц + ${L2(base[6])} цүнх`),
    c3("Гоёлын", pal(5, 6), p.warm ? hx("d4a25f").map((h) => ({ n: "алтан", h }))[0] : { n: "мөнгөн", h: "#c4c8d0" }, light, `${pal(5, 6).n} даашинз + ${p.warm ? "алтан" : "мөнгөн"} чимэглэл`),
    c3("Оройн", pal(0, 7), mid, dark, `${pal(0, 7).n} даашинз + ${L2(mid)} пальто + ${L2(dark)} гутал`),
    c3("Зөөлөн", pal(1, 2), base[4], pal(4, 1), `${pal(1, 2).n} цамц + ${L2(base[4])} өмд + ${L2(pal(4, 1))} ороолт`),
    c3("Хаврын", pal(p.warm ? 2 : 1, 1), base[5], pal(5, 3), `${pal(p.warm ? 2 : 1, 1).n} цамц + ${L2(base[5])} тренч + ${L2(pal(5, 3))} жинс`),
    c3("Зуны", pal(3, 1), pal(4, 2), base[11], `${pal(3, 1).n} блуз + ${L2(pal(4, 2))} юбка + ${L2(base[11])} сандаль`),
    c3("Өвлийн", pal(6, 4), base[13], base[8], `${pal(6, 4).n} сүлжмэл + ${L2(base[13])} өмд + ${L2(base[8])} пальто`),
    c3("Спорт", pal(4, 5), light2, base[12], `${pal(4, 5).n} малгайтай цамц + ${L2(light2)} футболк + ${L2(base[12])}`),
  ];
  const hair = p.family === "autumn" ? SOFT_AUTUMN : HAIR[p.family];
  const card = {
    swatches: palette.flatMap((f) => f.colors.slice(0, 4).map((c) => c.h)),
    line: `${KEYWORDS[id].split(" · ").map(lower).join(" · ")} · ${w.metal}`,
    base: base.filter((_, i) => i % 2 === 0).map((c) => c.h),
    lips: lips.slice(2, 10).map((c) => c.h),
    hair: hair.hairNatural.flatMap((g) => g.colors.slice(1, 3)).map((c) => c.h),
    no: avoid.slice(0, 8).map((c) => c.h),
    swapLine: swaps.slice(0, 2).map(([a, z]) => `${a.n} → ${lower(z.n)}`).join(" · "),
  };

  // Tips page.
  const misfit = [
    "Доод хувцас, гутал, цүнхэнд хэрэглээрэй. Нүүрнээс хол байх тусам нөлөө багатай.",
    `Тохирохгүй цамцны хүзүүвчинд ${n(light)}, ${n(mid)}, ${n(pal(1, 1))} ороолт нэмээрэй.`,
    `${p.warm ? "Алтан" : "Мөнгөн"} ээмэг, зүүлт нүүрийг ${p.warm ? "дулаацуулж" : "сэргээж"} тэнцвэржүүлнэ.`,
    `${lips[3].n} уруул, ${n(blush[1])} хацрын будгаар нүүрт амьд өнгө нэмээрэй.`,
    "V хүзүүвч, задгай зах нь өнгийг нүүрнээс холдуулна.",
  ];
  const pickBy = (f: (c: Sw) => number) => [...palAll].sort((a, b) => f(a) - f(b));
  const ysp = (L: number, warmT: number) => pickBy((c) => { const q = lab(c.h); return Math.abs(q.L - L) / 10 + Math.abs(Math.cos(((hue(q) - 70) * Math.PI) / 180) - warmT); });
  const uniq3 = (arr: Sw[], used: Set<string>) => { const r: Sw[] = []; for (const c of arr) { if (r.length === 3) break; if (!used.has(c.n)) { r.push(c); used.add(c.n); } } return r; };
  const usedY = new Set<string>();
  const yearSeasons = [
    ["Хавар", ysp(p.L[1] - 5, 0.6)], ["Зун", ysp(p.L[1] - 2, -0.3)], ["Намар", ysp((p.L[0] + p.L[1]) / 2 - 8, 0.8)], ["Өвөл", ysp(p.L[0] + 2, -0.2)],
  ].map(([nm, arr]) => { const c = uniq3(arr as Sw[], usedY); return { n: nm as string, colors: c.map((x) => x.h), d: c.map(n).join(", ") }; });
  const mixShades = [base[5], base[8], base[12]].filter(Boolean);

  const fanFams = palette.map((f) => f.colors);
  const fan = [fanFams[3][2], fanFams[2]?.[2], fanFams[0][2], fanFams[1][2], fanFams[1][5], fanFams[0][6], fanFams[6][3], fanFams[6][5], fanFams[5][3], fanFams[4][3], fanFams[4][5]].map((c, i) => (c ?? palAll[i]).h);
  const tint = (h: string, k: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) + (255 - parseInt(h.slice(i, i + 2), 16)) * k).toString(16).padStart(2, "0")).join("");

  return {
    title: `${GEN[p.family]} ${KIND[p.kind]}`,
    caps: `${GEN[p.family]} ${KIND[p.kind]}`.toUpperCase(),
    keywords: KEYWORDS[id],
    fan,
    coverBlobs: [tint(fan[0], 0.6), tint(fan[10], 0.7)],
    accents: [pal(3, 4).h, pal(0, 3).h, pal(p.warm ? 6 : 2, 4).h, pal(p.warm ? 5 : 4, 4).h],
    palette, paletteFoot: "Бүх өнгө нүүрний ойролцоо өмсөхөд тохирно",
    base, avoid,
    avoidNote: "Эдгээрийг өмд, гутал гэх мэт доод хувцсанд хэрэглэж болно. Дээд хувцсанд өмсөх бол нүүрний ойролцоо тохирох өнгийн ороолт нэмээрэй.",
    swaps, baseFoot: w.baseFoot,
    brightIntro: w.brightIntro, bright, brightSwaps, brightTips, brightCombos, brightFoot: w.brightFoot,
    wardrobe, metals: metals(p), wardrobeNote: w.wardrobeNote, wardrobeFoot: w.wardrobeFoot,
    hairIntro: hair.hairIntro, hairNatural: hair.hairNatural, hairBold: hair.hairBold, hairTech: hair.hairTech, hairAvoid: hair.hairAvoid, hairTips: hair.hairTips, hairFoot: hair.hairFoot,
    foundation, foundationText, lips, blush, eyes, brows, looks, makeupAvoid, makeupFoot: w.makeupFoot,
    boldIntro: w.boldIntro, boldLips, boldBlush, boldBlushNote: "Тод хацрын будгийг маш нимгэн, давхарлаж түрхээрэй.", boldEyes, boldLiner, boldNails, boldLooks, boldRules, boldAvoid, boldFoot: w.boldFoot,
    combos, card,
    misfit,
    mixBar: [mid.h, pal(4, 3).h, bright[0].h],
    mixExample: mixShades.map(n).join(" + "),
    mixContrast: p.family === "winter" ? "Хар, цагаан хоёрын тод контраст танд зохино: нэг тод өнгө нэмээрэй." : `Хар, цагаан хоёрын хурц контрастын оронд ${n(dark)}, ${n(light)}.`,
    fabrics: w.fabrics,
    yearSeasons,
  };
}
