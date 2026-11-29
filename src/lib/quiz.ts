// 18-question self-assessment. Each answer nudges the three season axes:
//   w = warmth (-1 cool .. +1 warm), l = lightness (-1 deep .. +1 light), c = clarity (-1 soft .. +1 bright)
import type { Traits, Undertone } from "./classify";

export type Effect = { w?: number; l?: number; c?: number };
export interface Option { label: string; swatch?: string | string[]; effect: Effect }
export interface Question { id: string; title: string; hint?: string; options: Option[] }

const UNKNOWN: Option = { label: "Мэдэхгүй / Ялгаагүй", effect: {} };

export const QUESTIONS: Question[] = [
  {
    id: "hair", title: "Таны байгалийн (будаагүй) үсний өнгө?",
    options: [
      { label: "Цайвар шаргал, алтлаг", swatch: "#D8B26A", effect: { w: 0.6, l: 0.8 } },
      { label: "Зэс, улаан хүрэн", swatch: "#9A4A24", effect: { w: 1, c: 0.2 } },
      { label: "Үнсэн, хулганы саарал", swatch: "#8C7F72", effect: { w: -0.6, c: -0.7, l: 0.3 } },
      { label: "Бор хүрэн", swatch: "#5A3E2B", effect: { l: -0.3 } },
      { label: "Хар хүрэн", swatch: "#2E211A", effect: { l: -0.7 } },
      { label: "Хар", swatch: "#121212", effect: { l: -0.9, c: 0.5, w: -0.2 } },
    ],
  },
  {
    id: "eyes", title: "Нүдний өнгө тань?",
    options: [
      { label: "Цэнхэр, саарал", swatch: "#7E95A8", effect: { w: -0.6, l: 0.5 } },
      { label: "Ногоон, хаш", swatch: "#6E7F4E", effect: { w: 0.4, c: -0.2 } },
      { label: "Шаргал хүрэн (hazel)", swatch: "#8A6A3A", effect: { w: 0.6, c: -0.3 } },
      { label: "Цайвар хүрэн", swatch: "#7A5232", effect: { w: 0.3 } },
      { label: "Хар хүрэн", swatch: "#3A2418", effect: { l: -0.6 } },
      { label: "Бараг хар", swatch: "#160F0C", effect: { l: -0.8, c: 0.5 } },
    ],
  },
  {
    id: "eye-clarity", title: "Нүдний тань харагдах байдал?",
    options: [
      { label: "Тунгалаг, гялалзсан, цагаан хэсэгтэйгээ тод ялгардаг", effect: { c: 1 } },
      { label: "Зөөлөн, олон өнгө холилдсон, бүдэгдүү", effect: { c: -1 } },
      UNKNOWN,
    ],
  },
  {
    id: "veins", title: "Бугуйн дотор талын судас ямар өнгөтэй харагддаг вэ?", hint: "Өдрийн гэрэлд харна уу",
    options: [
      { label: "Ногоовтор", swatch: "#5E7B4C", effect: { w: 1 } },
      { label: "Хөх, нил ягаан", swatch: "#5A5E9A", effect: { w: -1 } },
      { label: "Хоёулаа / ялгахад хэцүү", effect: { w: 0 } },
    ],
  },
  {
    id: "sun", title: "Наранд гарахад арьс тань?",
    options: [
      { label: "Амархан түлэгдэнэ, бараг борлодоггүй", effect: { l: 1, w: -0.3 } },
      { label: "Эхлээд түлэгдээд, дараа нь бага зэрэг борлоно", effect: { l: 0.4 } },
      { label: "Амархан алтлаг бор болно", effect: { l: -0.3, w: 0.6 } },
      { label: "Бараг түлэгддэггүй, гүн борлоно", effect: { l: -1 } },
    ],
  },
  {
    id: "metal", title: "Аль гоёл нүүрэнд тань илүү зохидог вэ?",
    options: [
      { label: "Алт", swatch: ["#F6E27A", "#D4AF37"], effect: { w: 1 } },
      { label: "Мөнгө", swatch: ["#F4F5F7", "#A9ABB3"], effect: { w: -1 } },
      { label: "Хоёулаа адилхан", effect: { w: 0 } },
    ],
  },
  {
    id: "white", title: "Аль цагаан өнгийн цамц илүү зохидог вэ?",
    options: [
      { label: "Цэвэр хурц цагаан", swatch: "#FFFFFF", effect: { w: -0.7, c: 0.7 } },
      { label: "Цөцгий, зааны ясан цагаан", swatch: "#F3E9D2", effect: { w: 0.7, c: -0.4 } },
      UNKNOWN,
    ],
  },
  {
    id: "black", title: "Хар өнгийн хувцас нүүрэн дээр тань…",
    options: [
      { label: "Хүчтэй, гоё харагдуулдаг", swatch: "#000000", effect: { l: -0.8, c: 0.6 } },
      { label: "Ядарсан, хатуу харагдуулдаг", swatch: "#000000", effect: { l: 0.8, c: -0.5 } },
      UNKNOWN,
    ],
  },
  {
    id: "neon", title: "Тод, хурц өнгө (жишээ нь: фуксиа, хурц цэнхэр) танд…",
    options: [
      { label: "Зохино, нүүр гэрэлтэнэ", swatch: ["#FF1493", "#0033CC"], effect: { c: 1 } },
      { label: "Намайг «дарчихдаг», хэт хүчтэй", swatch: ["#FF1493", "#0033CC"], effect: { c: -1 } },
      UNKNOWN,
    ],
  },
  {
    id: "pastel", title: "Цайвар пастел өнгө (нунтаг ягаан, цайвар цэнхэр) танд…",
    options: [
      { label: "Зохино, зөөлөн гоё", swatch: ["#F4B6C2", "#A7C7E7"], effect: { l: 0.9 } },
      { label: "Цонхигор, угаагдсан харагдуулдаг", swatch: ["#F4B6C2", "#A7C7E7"], effect: { l: -0.9 } },
      UNKNOWN,
    ],
  },
  {
    id: "orange", title: "Улбар шар, тоорын өнгө танд…",
    options: [
      { label: "Зохино, эрүүл харагдуулна", swatch: ["#FF7F50", "#FFB347"], effect: { w: 1 } },
      { label: "Шарласан, өвчтэй харагдуулна", swatch: ["#FF7F50", "#FFB347"], effect: { w: -1 } },
      UNKNOWN,
    ],
  },
  {
    id: "pink", title: "Хүйтэн ягаан, бөөрөлзгөнө өнгө танд…",
    options: [
      { label: "Зохино", swatch: ["#E0115F", "#C2577A"], effect: { w: -1 } },
      { label: "Зохихгүй, хачин харагдана", swatch: ["#E0115F", "#C2577A"], effect: { w: 1 } },
      UNKNOWN,
    ],
  },
  {
    id: "camel", title: "Тэмээн хүрэн, шороон бор өнгө танд…",
    options: [
      { label: "Зохино, дулаахан", swatch: ["#C19A6B", "#8B5A2B"], effect: { w: 0.8, c: -0.4 } },
      { label: "Бүдэг, уйтгартай харагдуулна", swatch: ["#C19A6B", "#8B5A2B"], effect: { w: -0.8, c: 0.4 } },
      UNKNOWN,
    ],
  },
  {
    id: "blue-green", title: "Алийг нь өмсөхөд илүү гоё харагддаг вэ?",
    options: [
      { label: "Мөсөн цэнхэр", swatch: "#BFE3F5", effect: { w: -0.8, l: 0.3, c: 0.3 } },
      { label: "Чидун ногоон", swatch: "#6B6B2F", effect: { w: 0.8, l: -0.3, c: -0.3 } },
      { label: "Хоёулаа / мэдэхгүй", effect: {} },
    ],
  },
  {
    id: "contrast", title: "Арьс, үс, нүдний өнгө хоорондоо хэр ялгаатай вэ?",
    hint: "Жишээ нь: цайвар арьс + хар үс = өндөр",
    options: [
      { label: "Өндөр ялгаатай", effect: { c: 1 } },
      { label: "Дунд зэрэг", effect: { c: 0 } },
      { label: "Бага — бүгд ойролцоо өнгө", effect: { c: -1 } },
    ],
  },
  {
    id: "blush", title: "Хацар тань ичих, халахад ямар болдог вэ?",
    options: [
      { label: "Ягаан, улаан болж амархан улайна", swatch: "#E7909A", effect: { w: -0.7 } },
      { label: "Тоорын, шаргал улаан болно", swatch: "#E9A27A", effect: { w: 0.7 } },
      { label: "Бараг өөрчлөгддөггүй", effect: { w: 0.2, c: -0.2 } },
    ],
  },
  {
    id: "freckles", title: "Сэвх, толбо байдаг уу?",
    options: [
      { label: "Алтлаг, улаан шаргал сэвхтэй", swatch: "#B9733F", effect: { w: 0.8, l: 0.3 } },
      { label: "Саарал хүрэн сэвхтэй", swatch: "#8A7A6E", effect: { w: -0.5 } },
      { label: "Бараг байхгүй", effect: {} },
    ],
  },
  {
    id: "depth", title: "Өөрийнхөө арьсыг хэрхэн тодорхойлох вэ?",
    options: [
      { label: "Маш цайвар", swatch: "#F6E0D2", effect: { l: 1 } },
      { label: "Цайвар", swatch: "#E9C7AE", effect: { l: 0.5 } },
      { label: "Дунд", swatch: "#C99A78", effect: { l: 0 } },
      { label: "Бор", swatch: "#94623F", effect: { l: -0.6 } },
      { label: "Гүн бараан", swatch: "#4E3021", effect: { l: -1 } },
    ],
  },
];

export type Answers = Record<string, number>; // question id → option index

export interface QuizTraits { warmth: number | null; lightness: number | null; clarity: number | null; answered: number }

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** Average each axis over the answers that actually touch it. */
export function scoreQuiz(answers: Answers): QuizTraits {
  const sum = { w: 0, l: 0, c: 0 }, n = { w: 0, l: 0, c: 0 };
  let answered = 0;
  for (const q of QUESTIONS) {
    const i = answers[q.id];
    if (i == null) continue;
    answered++;
    const e = q.options[i].effect;
    for (const k of ["w", "l", "c"] as const) if (e[k] != null) { sum[k] += e[k]!; n[k]++; }
  }
  const avg = (k: "w" | "l" | "c") => (n[k] ? clamp((sum[k] / n[k]) * 1.25) : null);
  return { warmth: avg("w"), lightness: avg("l"), clarity: avg("c"), answered };
}

/**
 * Blend photo-measured traits with quiz answers. The photo is the objective measurement,
 * but quiz answers cover what a single photo can't (veins, sun reaction, how colors look in life).
 * When lighting was poor, the quiz gets more say.
 */
export function combineTraits(photo: Traits, quiz: QuizTraits, lightingOk: boolean): Traits {
  const qw = lightingOk ? 0.45 : 0.6;
  const mix = (p: number, q: number | null) => (q == null ? p : clamp(p * (1 - qw) + q * qw));
  const warmth = mix(photo.warmth, quiz.warmth);
  const lightness = mix(photo.lightness, quiz.lightness);
  const clarity = mix(photo.clarity, quiz.clarity);
  const olive = photo.undertone === "Олив" && Math.abs(warmth) < 0.5;
  const undertone: Undertone = olive ? "Олив" : warmth > 0.25 ? "Дулаан" : warmth < -0.25 ? "Сэрүүн" : "Саармаг";
  return { ...photo, warmth, lightness, clarity, undertone };
}
