// Shape of the 11-page "personal color book" PDF. One object per season; the HTML template
// (html.ts) only reads this, so hand-written data (softAutumn.ts) and generated data
// (generate.ts) render identically.

/** A named swatch. `h` is "#rrggbb". */
export interface Sw { n: string; h: string }
/** "Name hex|Name hex" → Sw[] (hex without '#'). Keeps the data files compact. */
export const sw = (s: string): Sw[] =>
  s.split("|").map((p) => {
    const i = p.trim().lastIndexOf(" ");
    return { n: p.trim().slice(0, i), h: "#" + p.trim().slice(i + 1) };
  });
export const hx = (s: string): string[] => s.split(" ").map((h) => "#" + h);

export interface Tip { b: string; t: string }            // bold lead + text
export interface Look { t: string; colors: string[]; d: string }
export type MetalMark = "ok" | "maybe" | "no";

export interface Book {
  title: string;                 // "Намрын зөөлөн"
  caps: string;                  // header line: "НАМРЫН ЗӨӨЛӨН"
  keywords: string;              // "Зөөлөн · Бүдэг · Дулаавтар"
  fan: string[];                 // cover fan, 11 colors left→right
  coverBlobs: [string, string];  // soft circles behind the fan (left, right)
  accents: [string, string, string, string]; // contents-number colors, cycled

  palette: { family: string; colors: Sw[] }[];  // 8 × 8
  paletteFoot: string;

  base: Sw[];                    // 16
  avoid: Sw[];                   // 24
  avoidNote: string;
  swaps: [Sw, Sw][];             // 8
  baseFoot: string;

  brightIntro: [string, string, string]; // line 1, bold words, rest
  bright: Sw[];                  // 24
  brightSwaps: [Sw, Sw][];       // 6
  brightTips: Tip[];             // 6
  brightCombos: { colors: string[]; d: string }[]; // 6
  brightFoot: string;

  wardrobe: { t: string; note: string; colors: Sw[] }[]; // 5 × 8
  metals: { n: string; h: string; mark: MetalMark }[];   // 5
  wardrobeNote: string;
  wardrobeFoot: string;

  hairIntro: string;
  hairNatural: { group: string; colors: Sw[] }[];        // 4 × 5 (gradients from h)
  hairBold: { n: string; h: string; d: string }[];       // 8
  hairTech: { t: string; d: string; colors: [string, string] }[]; // 3
  hairAvoid: Sw[];                                       // 8
  hairTips: string[];                                    // 4
  hairFoot: string;

  foundation: Sw[];              // 4, n = "21 N"
  foundationText: string;
  lips: Sw[];                    // 12
  blush: Sw[];                   // 8
  eyes: Sw[];                    // 12
  brows: { t: string; d: string; colors: string[] }[];   // 4 small cards
  looks: Look[];                 // 4
  makeupAvoid: { colors: string[]; d: string };
  makeupFoot: string;

  boldIntro: string;
  boldLips: Sw[];                // 8
  boldBlush: Sw[];               // 4
  boldBlushNote: string;
  boldEyes: Sw[];                // 8
  boldLiner: Sw[];               // 4
  boldNails: Sw[];               // 6
  boldLooks: Look[];             // 3
  boldRules: Tip[];              // 6
  boldAvoid: { colors: string[]; d: string };
  boldFoot: string;

  combos: Look[];                // 12
  card: { swatches: string[]; line: string; base: string[]; lips: string[]; hair: string[]; no: string[]; swapLine: string };

  misfit: string[];              // "Тохирохгүй өнгө өмсөх арга" bullets
  mixBar: [string, string, string];
  mixExample: string;            // "беж + тэмээн + шоколад"
  mixContrast: string;           // "Хар, цагаан хоёрын хурц контрастын оронд …"
  fabrics: string;               // shopping tip about materials
  yearSeasons: { n: string; colors: string[]; d: string }[]; // 4
}
