// HTML for the 11-page A4 color book. Rendered to PDF by headless Chromium (render.ts).
// Layout units are pt so measurements map 1:1 onto the reference PDF.
import { Book, Sw, Look, hx, sw } from "./types";
import { FONT_CSS, LOGO } from "./assets";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// ── tiny icon set (inline SVG so no font needs these glyphs) ──
const ico = {
  check: (c = "currentColor", s = 9) => `<svg width="${s}" height="${s}" viewBox="0 0 12 12"><path d="M2 6.5l2.6 2.6L10 3.6" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cross: (c = "currentColor", s = 9) => `<svg width="${s}" height="${s}" viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  swap: (c = "currentColor", s = 10) => `<svg width="${s}" height="${s}" viewBox="0 0 12 12"><path d="M2 4h8M7.5 1.5L10 4 7.5 6.5M10 8H2M4.5 5.5L2 8l2.5 2.5" fill="none" stroke="${c}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  arrow: (c = "#b9a08c", s = 10) => `<svg width="${s}" height="${s}" viewBox="0 0 12 12"><path d="M1.5 6h9M7.5 3l3 3-3 3" fill="none" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  tri: (c = "currentColor", s = 9) => `<svg width="${s}" height="${s}" viewBox="0 0 12 12"><path d="M6 1.8l4.6 8.2H1.4z" fill="none" stroke="${c}" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  scissors: (c = "currentColor", s = 11) => `<svg width="${s}" height="${s}" viewBox="0 0 12 12"><circle cx="3" cy="3" r="1.8" fill="none" stroke="${c}" stroke-width="1.1"/><circle cx="3" cy="9" r="1.8" fill="none" stroke="${c}" stroke-width="1.1"/><path d="M4.5 4l6.5 6M4.5 8L11 2" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/></svg>`,
  info: (c = "#8c5a6a", s = 12) => `<svg width="${s}" height="${s}" viewBox="0 0 12 12"><circle cx="6" cy="6" r="5.2" fill="none" stroke="${c}" stroke-width="0.9"/><path d="M6 5.3v3.4" stroke="${c}" stroke-width="1" stroke-linecap="round"/><circle cx="6" cy="3.6" r=".6" fill="${c}"/></svg>`,
};

const lips = (h: string, w = 54, ht = 23) => `<svg width="${w}" height="${ht}" viewBox="0 0 54 23"><path d="M1 11.5C7 5.5 14 2 19.5 3.2c3 .7 5.3 2.2 7.5 2.2s4.5-1.5 7.5-2.2C40 2 47 5.5 53 11.5 47 18.5 38 21.8 27 21.8S7 18.5 1 11.5z" fill="${h}"/><path d="M2.5 11.6c8 .9 16 1.6 24.5 1.1 8.5.5 16.5-.2 24.5-1.1" fill="none" stroke="rgba(60,25,20,.35)" stroke-width=".9"/><path d="M15 16.5c4 1.6 8 2 12 2" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.2" stroke-linecap="round"/></svg>`;

// Gradient for a hair swatch: lighter crown → base → darker ends, with a soft sheen.
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("");
}
const hairBg = (h: string, dir = "100deg") =>
  `linear-gradient(${dir}, ${shade(h, 0.18)} 0%, ${h} 45%, ${shade(h, -0.25)} 100%)`;

const swatch = (s: Sw, w: number, h: number, r = 5, fs = 8.2) =>
  `<div class="sw" style="width:${w}pt"><div class="chip" style="height:${h}pt;border-radius:${r}pt;background:${s.h}"></div><div class="lbl" style="font-size:${fs}pt">${esc(s.n)}</div></div>`;
const dot = (s: Sw, d: number, fs = 8.2) =>
  `<div class="sw" style="width:${d + 20}pt"><div class="chip round" style="width:${d}pt;height:${d}pt;background:${s.h}"></div><div class="lbl" style="font-size:${fs}pt">${esc(s.n)}</div></div>`;
const bar = (cols: string[], h: number, r = 5) =>
  `<div class="bar" style="height:${h}pt;border-radius:${r}pt">${cols.map((c) => `<i style="background:${c}"></i>`).join("")}</div>`;

function header(b: Book, title: string, side = "", caps = b.caps, big = false) {
  return `<div class="caps">ХУВИЙН ӨНГӨНИЙ ПАЛИТР · ${esc(caps)}</div>
  <img class="minilogo" src="${LOGO}" alt="">
  <div class="hrow"><h1 class="${big ? "big" : ""}">${title}</h1>${side ? `<p class="side">${side}</p>` : ""}</div>
  <div class="rule"></div>`;
}
const foot = (text: string, n: number) => `<div class="foot"><span>${esc(text)}</span><span>${n} / 10</span></div>`;
const sec = (icon: string, t: string, extra = "") => `<div class="sec">${icon}${icon ? " " : ""}${t}${extra}</div>`;

function swapCard(a: Sw, z: Sw, small = false) {
  const s = small ? 22 : 30;
  return `<div class="swap${small ? " small" : ""}">
    <div class="chip" style="width:${s}pt;height:${s}pt;background:${a.h}"></div>
    <span class="nm">${ico.cross("#8a7b6b", 7)} ${esc(a.n)}</span>
    <span class="arr">${ico.arrow()}</span>
    <div class="chip" style="width:${s}pt;height:${s}pt;background:${z.h}"></div>
    <b>${ico.check("#3b2c24", 7)} ${esc(z.n)}</b></div>`;
}
const lookCard = (l: Look, h = 22) => `<div class="card look">${bar(l.colors, h, 4)}<div class="lt">${esc(l.t)}</div><div class="ld">${esc(l.d)}</div></div>`;

// ── pages ──
const CONTENTS = ["Үндсэн өнгө", "Суурь ба зайлсхийх өнгө", "Тод өнгө", "Хувцасны төрөл", "Үсний өнгө", "Нүүр будалт", "Тод будалт", "Хумсны будаг", "Хослол ба халаасны карт", "Өнгө сонгох зөвлөгөө"];

function cover(b: Book, who: { name?: string; date?: string }, site: string) {
  const n = b.fan.length, step = 150 / (n - 1);
  const petals = b.fan.map((c, i) => {
    const a = -75 + i * step;
    return `<rect x="-22" y="-200" width="44" height="200" rx="22" fill="${c}" stroke="#fff" stroke-width="1.6" transform="rotate(${a.toFixed(2)})"/>`;
  }).join("");
  const back = b.fan.map((c, i) => {
    const a = -75 + i * step;
    return `<rect x="-38" y="-150" width="76" height="150" fill="${c}" opacity=".22" transform="rotate(${(a * 0.55).toFixed(2)})"/>`;
  }).join("");
  return `<section class="page cover">
    <div class="clogo"><img src="${LOGO}" alt="UColor"></div>
    <div class="hero">
      <svg width="499pt" height="225pt" viewBox="0 0 499 225">
        <defs><linearGradient id="hg" x1="0" x2="1"><stop offset="0" stop-color="#f8eadf"/><stop offset="1" stop-color="#efe6e3"/></linearGradient>
        <clipPath id="hc"><rect width="499" height="225" rx="18"/></clipPath></defs>
        <g clip-path="url(#hc)">
          <rect width="499" height="225" fill="url(#hg)"/>
          <circle cx="50" cy="45" r="88" fill="${b.coverBlobs[0]}" opacity=".85"/>
          <circle cx="478" cy="205" r="98" fill="${b.coverBlobs[1]}" opacity=".9"/>
          <g transform="translate(249.5 236)">${back}</g>
          <g transform="translate(249.5 236)">${petals}<circle r="30" fill="#fff"/></g>
        </g>
      </svg>
    </div>
    <div class="ccaps">ХУВИЙН ӨНГӨНИЙ НОМ</div>
    <div class="ctitle">${esc(b.title)}</div>
    <div class="ckeys"><i></i>${esc(b.keywords)}<i></i></div>
    <div class="cgrid">
      <div class="who">
        <div class="wl">НЭР</div><div class="wv">${who.name ? esc(who.name) : ""}</div>
        <div class="wl">ОГНОО</div><div class="wv">${who.date ? esc(who.date) : ""}</div>
      </div>
      <div class="toc"><div class="wl">АГУУЛГА</div>
        ${CONTENTS.map((t, i) => `<div class="ti"><span class="num" style="background:${b.accents[i % 4]}">${i + 1}</span>${t}</div>`).join("")}
      </div>
    </div>
    <div class="cfoot">
      <div class="gbar" style="background:linear-gradient(90deg,${b.fan.join(",")})"></div>
      <div class="crow"><div class="disc">${ico.info()}<span>Энэхүү дүгнэлтийг хиймэл оюун ухаан зураг дээр үндэслэн<br>тодорхойлсон тул бодит байдлаас бага зэрэг зөрүүтэй байж болно.</span></div><span class="url">${esc(site)}</span></div>
    </div>
  </section>`;
}

function palettePage(b: Book) {
  return `<section class="page">${header(b, "Миний өнгөний палитр", "", b.caps, true)}
    <div class="pal">${b.palette.map((f) => `<div class="fam">${esc(f.family)}</div><div class="row8">${f.colors.map((c) => swatch(c, 52.5, 43.5)).join("")}</div>`).join("")}</div>
    ${foot(b.paletteFoot, 1)}</section>`;
}

function basePage(b: Book) {
  return `<section class="page">${header(b, "Суурь өнгө ба зайлсхийх өнгө")}
    ${sec(ico.check(), "Суурь өнгө: шүүгээний 60–70%")}
    <div class="grid8">${b.base.map((c) => swatch(c, 62, 36.5)).join("")}</div>
    ${sec(ico.cross(), "Нүүрний ойролцоо зайлсхийх өнгө")}
    <div class="grid8">${b.avoid.map((c) => swatch(c, 62, 36.5)).join("")}</div>
    <p class="note">${esc(b.avoidNote)}</p>
    ${sec(ico.swap(), "Оронд нь юу сонгох вэ")}
    <div class="swaps2">${b.swaps.map(([a, z]) => swapCard(a, z)).join("")}</div>
    ${foot(b.baseFoot, 2)}</section>`;
}

function brightPage(b: Book) {
  return `<section class="page">${header(b, "Тод өнгө өмсөх дуртай<br>бол", `${esc(b.brightIntro[0])}<br><b>${esc(b.brightIntro[1])}</b> ${esc(b.brightIntro[2])}`)}
    ${sec(ico.check(), "Таны тод өнгө")}
    <div class="grid8">${b.bright.map((c) => swatch(c, 62, 36.5)).join("")}</div>
    ${sec(ico.swap(), "Ийм тод биш → ийм тод")}
    <div class="swaps3">${b.brightSwaps.map(([a, z]) => swapCard(a, z, true)).join("")}</div>
    ${sec("", "Тод өнгийг гоё өмсөх 6 арга")}
    <div class="tips2">${b.brightTips.map((t, i) => `<div class="card tip"><span class="num big" style="background:${b.accents[1]}">${i + 1}</span><p><b>${esc(t.b)}</b> ${esc(t.t)}</p></div>`).join("")}</div>
    ${sec("", "Тод хослолууд")}
    <div class="combos3">${b.brightCombos.map((c) => `<div class="card look">${bar(c.colors, 25, 4)}<div class="ld">${esc(c.d)}</div></div>`).join("")}</div>
    ${foot(b.brightFoot, 3)}</section>`;
}

function wardrobePage(b: Book) {
  const mark = (m: string) => (m === "ok" ? ico.check("#3b2c24", 8) : m === "maybe" ? ico.tri("#3b2c24", 8) : ico.cross("#3b2c24", 8));
  return `<section class="page">${header(b, "Хувцасны төрлөөр")}
    ${b.wardrobe.map((w) => `<div class="card wcard"><div class="wt"><b>${esc(w.t)}</b><span>${esc(w.note)}</span></div>
      <div class="row8 tight">${w.colors.map((c) => swatch(c, 57.5, 34)).join("")}</div></div>`).join("")}
    <div class="card metals"><b>Гоёл чимэглэл</b>${b.metals.map((m) => `<span class="mt"><i style="background:${m.h}"></i>${mark(m.mark)} ${esc(m.n)}</span>`).join("")}</div>
    <p class="note">${esc(b.wardrobeNote)}</p>
    ${foot(b.wardrobeFoot, 4)}</section>`;
}

function hairPage(b: Book) {
  const nat = (g: { group: string; colors: Sw[] }) => `<div class="card hn"><b>${esc(g.group)}</b><div class="row5">${g.colors.map((c) =>
    `<div class="sw" style="width:50pt"><div class="chip" style="height:24pt;border-radius:4pt;background:${hairBg(c.h)}"></div><div class="lbl">${esc(c.n)}</div></div>`).join("")}</div></div>`;
  const tech = (t: { t: string; d: string; colors: [string, string] }, i: number) => {
    const [a, z] = t.colors;
    const bg = i === 0 ? `linear-gradient(180deg,${a} 0%,${a} 40%,${z} 100%)`
      : i === 1 ? `linear-gradient(90deg,${a} 0 50%,${z} 50% 100%)`
      : `linear-gradient(90deg,${z} 0 26%,${a} 26% 74%,${z} 74% 100%)`;
    return `<div class="card ht"><div class="pill" style="background:${bg}"></div><div><b>${esc(t.t)}</b><p>${esc(t.d)}</p></div></div>`;
  };
  return `<section class="page">${header(b, "Үсний өнгө", esc(b.hairIntro))}
    ${sec("", "Байгалийн, зөөлөн өнгө")}
    <div class="hn2">${b.hairNatural.map(nat).join("")}</div>
    ${sec(ico.check(), "Тод өнгө")}
    <div class="hb4">${b.hairBold.map((h) => `<div class="card hb"><div class="hchip" style="background:${hairBg(h.h, "90deg")}"></div><b>${esc(h.n)}</b><p>${esc(h.d)}</p></div>`).join("")}</div>
    ${sec("", "Хагас тод: эхлээд туршиж үзэх арга")}
    <div class="ht3">${b.hairTech.map(tech).join("")}</div>
    <div class="avoidbox"><b>${ico.cross("#3b2c24", 8)} Зайлсхийгээрэй:</b><div class="al">${b.hairAvoid.map((c) => `<span><i style="background:${c.h}"></i>${esc(c.n)}</span>`).join("")}</div></div>
    <ul class="bul2">${b.hairTips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    ${foot(b.hairFoot, 5)}</section>`;
}

function makeupPage(b: Book) {
  return `<section class="page">${header(b, "Нүүр будалтын палитр")}
    ${sec("", "Суурь будаг")}
    <div class="fdn"><div class="fdots">${b.foundation.map((c) => dot(c, 42)).join("")}</div><p>${esc(b.foundationText)}</p></div>
    ${sec("", "Уруулын будаг")}
    <div class="lips6">${b.lips.map((c) => `<div class="card lip">${lips(c.h)}<div class="lbl">${esc(c.n)}</div></div>`).join("")}</div>
    <div class="two">
      <div>${sec("", "Хацрын будаг")}<div class="dots4">${b.blush.map((c) => dot(c, 31)).join("")}</div></div>
      <div>${sec("", "Нүдний будаг")}<div class="dots6">${b.eyes.map((c) => dot(c, 27)).join("")}</div></div>
    </div>
    <div class="br4">${b.brows.map((x) => `<div class="card brw"><b>${esc(x.t)}</b><div class="sq">${x.colors.map((c) => `<i style="background:${c}"></i>`).join("")}</div><p>${esc(x.d)}</p></div>`).join("")}</div>
    ${sec("", "Бэлэн хувилбар")}
    <div class="looks4">${b.looks.map((l) => lookCard(l)).join("")}</div>
    <div class="avoidbox row"><b>${ico.cross("#3b2c24", 8)} Зайлсхийгээрэй:</b><span class="dl">${b.makeupAvoid.colors.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span class="ad">${esc(b.makeupAvoid.d)}</span></div>
    ${foot(b.makeupFoot, 6)}</section>`;
}

function boldPage(b: Book) {
  return `<section class="page">${header(b, "Тод нүүр будалт", esc(b.boldIntro))}
    ${sec("", "Тод уруулын будаг")}
    <div class="lips8">${b.boldLips.map((c) => `<div class="card lip">${lips(c.h, 48, 20)}<div class="lbl">${esc(c.n)}</div></div>`).join("")}</div>
    <div class="two">
      <div>${sec("", "Тод хацрын будаг")}<div class="dots4b">${b.boldBlush.map((c) => dot(c, 34)).join("")}</div><p class="small">${esc(b.boldBlushNote)}</p></div>
      <div>${sec("", "Тод нүдний будаг")}<div class="dots4c">${b.boldEyes.map((c) => dot(c, 27)).join("")}</div></div>
    </div>
    <div class="two tight">
      <div class="card ln"><b>Өнгөт нүдний зураас, сормуус</b><div class="lines">${b.boldLiner.map((c) => `<div><i style="background:${c.h}"></i><span>${esc(c.n)}</span></div>`).join("")}</div></div>
      <div class="card ln"><b>Тод хумсны будаг</b><div class="nails">${b.boldNails.map((c) => `<div><i style="background:${c.h}"></i><span>${esc(c.n)}</span></div>`).join("")}</div></div>
    </div>
    ${sec("", "Тод будалтын 3 хувилбар")}
    <div class="looks3">${b.boldLooks.map((l) => lookCard(l)).join("")}</div>
    ${sec("", "Тод будалтын дүрэм")}
    <ul class="bul2 rules">${b.boldRules.map((r) => `<li><b>${esc(r.b)}</b> ${esc(r.t)}</li>`).join("")}</ul>
    <div class="avoidbox row"><b>${ico.cross("#3b2c24", 8)} Зайлсхийгээрэй:</b><span class="dl">${b.boldAvoid.colors.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span class="ad">${esc(b.boldAvoid.d)}</span></div>
    ${foot(b.boldFoot, 7)}</section>`;
}

// Nail colors by skin depth — the same for every season (from the reference book).
const SKIN = sw("Маш цайвар f7e1d3|Цайвар f0cfb6|Дунд цайвар e6be9e|Дунд d3a27e|Шаргал бор b98260|Бор 9a6a48");
const SKIN_NO = ["Суурь 13", "Суурь 17", "Суурь 19–21", "Суурь 23", "Суурь 25", "Суурь 27"];
const NAILS = sw(
  "Цөцгий efe2c8|Цөцгий шар f2dda6|Цөцгий беж e9d8be|Тоорын шүрэн e8957a|Цөцгий цагаан f3ebdc|Цэвэр цагаан ffffff|" +
  "Цайвар тоор f6c3a8|Чангаанз f4ae82|Тоорын зөөлөн d48a78|Шүрэн dc6f55|Тод тоор f29c7a|Тод ягаан f7a8c4|" +
  "Сарнай ягаан f3b6c6|Шүрэн ягаан f2998a|Шүрэн c9705a|Зөгийн бал d4a25f|Наран шар e3a21a|Тод тоор ff9a6b|" +
  "Лаванда c9b6e4|Цайвар оюу 93d1c4|Тоос сарнай c98f82|Терракота b8674c|Тод шүрэн f0654f|Алтлаг гялбаа d8b35a|" +
  "Тэнгэр цэнхэр a9cbeb|Тоос улбар e3a383|Гич c9a246|Тэмээн c19a6b|Хулуу d07a3a|Алтан шар e0a82e|" +
  "Гаа a8dcc8|Бүдэг ногоон b8c98e|Мөөг ногоон 9ca88a|Оюу 2ba39a|Улаан лооль d2432f|Тод улбар e8732a|" +
  "Тоос сарнай d99aae|Цайвар терракота d98c70|Бүдэг хөх ногоон 4f7c74|Чидун 7a7b4f|Зэс b56a3f|Фуксиа c2187e|" +
  "Бөөрөлзгөнө c24b72|Хуучин сарнай b97786|Тэмээн c19a6b|Зэв a0522d|Тод хар оюу 1f6e80|Хаш ногоон 1e8a6a|" +
  "Зөөлөн хар хөх 4a5a7a|Чидун 7a7b4f|Чавга хүрэн 7b4a4a|Дулаан бордо 7a3b3b|Бургунди 8c2f39|Кобальт 0047ab",
);

function nailsPage(b: Book) {
  return `<section class="page">${header(b, "Арьсны өнгөнд тохирох хумсны будаг", "", "БҮХ ТӨРӨЛ")}
    <p class="intro">Арьсны өнгө цайвараас бараан руу эрэмбэлэгдсэн. Суурь будгийнхаа дугаараар өөрийн баганыг олоод хумсны будгаа сонгоорой.</p>
    <div class="nailbox">
      <div class="ncols">${SKIN.map((s, i) => `<div class="nh"><i style="background:${s.h}"></i><b>${esc(s.n)}</b><span>${SKIN_NO[i]}</span></div>`).join("")}</div>
      <div class="ngrid">${NAILS.map((c) => `<div class="np"><i style="background:${c.h}"></i><span>${esc(c.n)}</span></div>`).join("")}</div>
    </div>
    <ul class="bul2">
      <li>Арьс бараан байх тусам бараан биш, тод, баялаг өнгө. Цэвэр цагаан, тод пастел ч гэрэлтэж харагдана.</li>
      <li>Дунд арьсанд газар шороо, навчны дулаан өнгө хамгийн зохино.</li>
      <li>Цайвар арьсанд пастел, зөөлөн өнгө. Хэт бараан өнгө гарыг цайвар харагдуулна.</li>
      <li>Суурь будаг W/N бол дулаан, C бол хүйтэн өнгө рүү илүү хазайгаарай.</li>
    </ul>
    ${foot("Шалгахдаа будгийн шилийг хумсныхаа дээр барьж, өдрийн гэрэлд хараарай", 8)}</section>`;
}

function combosPage(b: Book) {
  const c = b.card;
  const row = (label: string, cols: string[], round = false) =>
    `<div class="kr"><span>${label}</span>${cols.map((h) => `<i class="${round ? "r" : ""}${h.toLowerCase() === "#ffffff" ? " w" : ""}" style="background:${h}"></i>`).join("")}</div>`;
  return `<section class="page">${header(b, "Бэлэн хослол ба халаасны карт")}
    ${sec("", "Хувцасны 12 хослол")}
    <div class="combos3 c12">${b.combos.map((l) => lookCard(l, 31)).join("")}</div>
    ${sec(ico.scissors(), "Халаасны карт: хайчилж аваад түрийвчиндээ хийгээрэй")}
    <div class="pocket">
      <div class="pk"><div class="pkh"><b>${esc(b.title)}</b><span>${ico.check("#6b574a", 7)} Тохирох</span></div>
        <div class="pg">${c.swatches.map((h) => `<i style="background:${h}"></i>`).join("")}</div><div class="pkf">${esc(c.line)}</div></div>
      <div class="pk">${row("Суурь", c.base)}${row("Уруул", c.lips, true)}${row("Үс", c.hair)}${row(`${ico.cross("#3b2c24", 7)} Үгүй`, c.no)}<div class="pkf">${esc(c.swapLine)}</div></div>
    </div>
    ${foot("Хэвлэхдээ: A4, «Бодит хэмжээ / 100%», өнгөт принтер", 9)}</section>`;
}

function tipsPage(b: Book) {
  const steps = [
    ["Өдрийн гэрэл", "Цонхны ойролцоо шалгаарай. Дэлгүүрийн шар гэрэл өнгийг өөрчилнө."],
    ["Нүүрэнд ойртуулаарай", "Хувцсыг эрүүнийхээ доор барьж, толинд хараарай."],
    ["Будалт бага", "Хөнгөн будалттай байхад өнгө илүү үнэн харагдана."],
    ["Карттай харьцуулаарай", "Халаасны картын өнгөтэй зэрэгцүүлж тавиарай."],
    ["Зураг аваарай", "Хоёр өнгийг өмсөж зураг аваад харьцуулаарай."],
  ];
  return `<section class="page">${header(b, "Өнгө сонгох зөвлөгөө")}
    ${sec("", "Дэлгүүрт өнгө шалгах 5 алхам")}
    <div class="steps">${steps.map(([t, d], i) => `<div class="card st"><span class="num big" style="background:${b.accents[1]}">${i + 1}</span><b>${t}</b><p>${d}</p></div>`).join("")}</div>
    <div class="tg">
      <div class="card tb"><b>${ico.check("#3b2c24", 9)} Зохисон өнгийн шинж</b><ul>
        <li>Арьс жигд, гэгээлэг, эрүүл харагдана.</li><li>Нүдний доорх сүүдэр, улайлт бүдгэрнэ.</li><li>Нүд тод, гялалзсан харагдана.</li><li>Хүмүүс хувцсыг биш, таныг анзаарна.</li></ul></div>
      <div class="card tb"><b>${ico.cross("#3b2c24", 9)} Зохиогүй өнгийн шинж</b><ul>
        <li>Арьс саарал, шарласан эсвэл ядарсан.</li><li>Улайлт, батга, сүүдэр илүү тодорно.</li><li>Уруул цайвар, өнгөгүй харагдана.</li><li>Хувцас нь хүнээсээ түрүүлж харагдана.</li></ul></div>
      <div class="card tb"><b>Өнгө хослуулах дүрэм</b>
        <div class="mix"><i style="flex:60;background:${b.mixBar[0]}">60% суурь</i><i style="flex:30;background:${b.mixBar[1]}">30%</i><i style="flex:10;background:${b.mixBar[2]}"></i></div><ul>
        <li>60% суурь өнгө, 30% туслах өнгө, 10% тод өнгө (цүнх, ороолт, уруул).</li><li>Нэг хослолд 3-аас илүүгүй өнгө хэрэглээрэй.</li>
        <li>Нэг өнгийн цайвараас гүн хүртэлх сүүдрийг хослуулаарай: ${esc(b.mixExample)}.</li><li>${esc(b.mixContrast)}</li></ul></div>
      <div class="card tb"><b>Тохирохгүй өнгө өмсөх арга</b><ul>${b.misfit.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
      <div class="card tb"><b>Ухаалаг худалдан авалт</b><ul>
        <li>Эхлээд суурь өнгөөр пальто, өмд, цүнх аваарай. Тод өнгийг дараа нь нэмээрэй.</li>
        <li>Онлайнаар авахдаа дэлгэцийн өнгө өөр байж болно. Хэрэглэгчийн зураг үзэж, буцаах нөхцөлийг шалгаарай.</li>
        <li>"Гоё байна" биш, "надад зохиж байна уу" гэж асуугаарай.</li><li>${esc(b.fabrics)}</li></ul></div>
      <div class="card tb"><b>Улирал бүрийн өнгө</b>${b.yearSeasons.map((y) => `<div class="ys"><span>${y.n}</span>${y.colors.map((c) => `<i style="background:${c}"></i>`).join("")}<em>${esc(y.d)}</em></div>`).join("")}</div>
    </div>
    ${foot("Эцэст нь: өөрт тань таалагдаж, тав тухтай байх нь хамгийн чухал", 10)}</section>`;
}

const CSS = `
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:'Fira Sans',sans-serif;color:#3b2c24;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-size:8.6pt;line-height:1.35}
.page{width:595.28pt;height:841.89pt;position:relative;overflow:hidden;padding:34pt 33pt 0;break-after:page;background:#fff}
.page:last-child{break-after:auto}
.caps{font-weight:600;font-size:7.6pt;letter-spacing:1.9pt;color:#8a5a44}
.minilogo{position:absolute;top:24pt;right:33pt;height:22pt}
.hrow{display:flex;justify-content:space-between;align-items:flex-end;gap:20pt;margin-top:7pt}
h1{font-family:Montserrat,sans-serif;font-weight:800;font-size:21pt;line-height:1.18;color:#3b2c24;letter-spacing:-.1pt}
h1.big{font-size:27pt}
.side{text-align:right;font-size:8.4pt;color:#5a463b;max-width:250pt;line-height:1.5}
.rule{border-bottom:.8pt solid #e3d8c7;margin:11pt 0 13pt}
.foot{position:absolute;left:33pt;right:33pt;bottom:38pt;display:flex;justify-content:space-between;font-size:8.2pt;color:#6b574a}
.sec{display:flex;align-items:center;gap:3pt;font-weight:700;font-size:10pt;margin:11pt 0 7pt;color:#3b2c24}
.two .sec{margin-top:0}
.rule+.sec{margin-top:0}
.sw{display:flex;flex-direction:column;align-items:center}
.chip{width:100%;border:.5pt solid rgba(59,44,36,.18)}
.chip.round{border-radius:50%}
.lbl{font-size:8.2pt;text-align:center;line-height:1.2;margin-top:3.5pt;color:#3b2c24}
.bar{display:flex;overflow:hidden;border:.5pt solid rgba(59,44,36,.15)}.bar i{flex:1}
.num{display:inline-flex;align-items:center;justify-content:center;width:12pt;height:12pt;border-radius:50%;color:#fff;font-size:7pt;font-weight:600;font-style:normal;flex:none}
.num.big{width:17pt;height:17pt;font-size:8.5pt}
.card{background:#f8f4ee;border:.7pt solid #e3d8c7;border-radius:7pt}
.note{font-size:8.4pt;color:#5a463b;margin:8pt 0 0;line-height:1.5}
.small{font-size:8pt;color:#5a463b;margin-top:5pt}
.intro{font-size:8.6pt;color:#3b2c24;margin:-2pt 0 10pt;line-height:1.5}
/* p1 palette */
.pal{display:grid;grid-template-columns:78pt 1fr;row-gap:9pt}
.fam{font-weight:700;font-size:9.6pt;padding-top:2pt}
.row8{display:flex;gap:4.5pt}.row8.tight{gap:5pt}
.grid8{display:grid;grid-template-columns:repeat(8,62pt);justify-content:space-between;row-gap:8pt}
/* swaps */
.swaps2{display:grid;grid-template-columns:1fr 1fr;gap:8pt 14pt}
.swap{display:flex;align-items:center;gap:7pt;background:#f8f4ee;border:.7pt solid #e3d8c7;border-radius:6pt;padding:6pt 8pt;font-size:8.4pt}
.swap .chip{border-radius:4pt;flex:none}
.swap .nm{flex:1;color:#5a463b;display:flex;align-items:center;gap:3pt}
.swap b{flex:1;display:flex;align-items:center;gap:3pt}
.swap .arr{display:flex}
.swaps3{display:grid;grid-template-columns:repeat(3,1fr);gap:6pt 8pt}
.swap.small{padding:5pt 6pt;gap:5pt;font-size:8pt}
.swap.small .nm,.swap.small b{flex:1;line-height:1.15}
/* tips */
.tips2{display:grid;grid-template-columns:1fr 1fr;gap:5pt 10pt}
.tip{display:flex;gap:8pt;padding:6pt 9pt;align-items:center}.tip p{font-size:8.4pt;line-height:1.45}
.combos3{display:grid;grid-template-columns:repeat(3,1fr);gap:8pt 9pt}
.look{padding:7pt 8pt 8pt}.look .lt{font-weight:700;font-size:9pt;margin-top:7pt}.look .ld{font-size:8.2pt;margin-top:5pt;line-height:1.4}
/* wardrobe */
.wcard{padding:9pt 11pt 10pt;margin-bottom:8pt}
.wt{display:flex;gap:7pt;align-items:baseline;margin-bottom:7pt}.wt b{font-size:10pt}.wt span{font-size:8.2pt;color:#5a463b}
.metals{display:flex;align-items:center;gap:13pt;padding:11pt 12pt;margin-top:2pt}.metals>b{font-size:10pt;margin-right:auto;white-space:nowrap}
.mt{display:flex;align-items:center;gap:4pt;font-size:8.4pt;white-space:nowrap}.mt i{width:22pt;height:22pt;border-radius:50%;border:.5pt solid rgba(59,44,36,.15);margin-right:3pt}
/* hair */
.hn2{display:grid;grid-template-columns:1fr 1fr;gap:6pt 9pt}
.hn{padding:7pt 8pt 8pt}.hn>b{font-size:9.2pt;display:block;margin-bottom:5pt}
.row5{display:grid;grid-template-columns:repeat(5,1fr);gap:4pt}.row5 .sw{width:auto!important}
.hb4{display:grid;grid-template-columns:repeat(4,1fr);gap:7pt 8pt}
.hb{padding:7pt}.hb .hchip{height:30pt;border-radius:4pt;margin-bottom:6pt}.hb b{font-size:9pt}.hb p{font-size:8pt;margin-top:2pt;line-height:1.35}
.ht3{display:grid;grid-template-columns:repeat(3,1fr);gap:8pt}
.ht{display:flex;gap:8pt;padding:8pt;align-items:center}.ht .pill{width:22pt;height:46pt;border-radius:11pt 11pt 4pt 4pt;flex:none}.ht b{font-size:9pt}.ht p{font-size:8pt;line-height:1.35;margin-top:2pt}
.avoidbox{border:.8pt dashed #d9c3b8;border-radius:7pt;padding:9pt 11pt;margin-top:10pt;display:flex;gap:12pt;align-items:center}
.avoidbox b{display:flex;align-items:center;gap:3pt;white-space:nowrap;font-size:9pt}
.avoidbox .al{display:flex;flex-wrap:wrap;gap:5pt 12pt}.avoidbox .al span{display:flex;align-items:center;gap:4pt;font-size:8.2pt}
.avoidbox .al i{width:16pt;height:16pt;border-radius:3pt;border:.5pt solid rgba(59,44,36,.18)}
.avoidbox.row .dl{display:flex;gap:4pt}.avoidbox.row .dl i{width:17pt;height:17pt;border-radius:50%}.avoidbox.row .ad{font-size:8.2pt}
.bul2{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:4pt 18pt;margin-top:9pt;font-size:8.3pt;line-height:1.45}
.bul2 li::before{content:"•";margin-right:4pt}
/* makeup */
.fdn{display:flex;gap:16pt;align-items:center}.fdots{display:flex;gap:0}.fdn p{font-size:8.4pt;line-height:1.5}
.lips6{display:grid;grid-template-columns:repeat(6,1fr);gap:6pt}
.lip{display:flex;flex-direction:column;align-items:center;padding:7pt 3pt 6pt}.lip .lbl{margin-top:5pt}
.two{display:grid;grid-template-columns:1fr 1.1fr;gap:20pt;margin-top:12pt}.two.tight{gap:10pt;margin-top:10pt;grid-template-columns:1fr 1fr}
.dots4{display:grid;grid-template-columns:repeat(4,1fr);row-gap:6pt}
.dots6{display:grid;grid-template-columns:repeat(6,1fr);row-gap:6pt}
.br4{display:grid;grid-template-columns:repeat(4,1fr);gap:8pt;margin-top:12pt}
.brw{padding:8pt}.brw b{font-size:8.8pt}.brw .sq{display:flex;gap:3pt;margin:6pt 0 5pt}.brw .sq i{width:22pt;height:22pt;border-radius:3pt}.brw p{font-size:8pt;line-height:1.35}
.looks4{display:grid;grid-template-columns:repeat(4,1fr);gap:8pt}
.looks3{display:grid;grid-template-columns:repeat(3,1fr);gap:8pt}
/* bold */
.lips8{display:grid;grid-template-columns:repeat(8,1fr);gap:5pt}
.dots4b{display:grid;grid-template-columns:repeat(4,1fr)}
.dots4c{display:grid;grid-template-columns:repeat(4,1fr);row-gap:5pt}
.ln{padding:8pt 10pt}.ln b{font-size:9.4pt}
.lines{display:grid;grid-template-columns:repeat(4,1fr);gap:6pt;margin-top:8pt}.lines div{display:flex;flex-direction:column;align-items:center;font-size:8pt;text-align:center;line-height:1.2}.lines i{display:block;width:100%;height:7pt;border-radius:4pt;margin-bottom:4pt}
.nails{display:grid;grid-template-columns:repeat(6,1fr);margin-top:7pt}.nails div{display:flex;flex-direction:column;align-items:center;font-size:8pt;text-align:center;line-height:1.2}.nails i{display:block;width:16pt;height:22pt;border-radius:8pt 8pt 3pt 3pt;margin-bottom:4pt}
.rules{grid-template-columns:1fr 1fr}
/* nails page */
.nailbox{background:#f8f4ee;border-radius:10pt;padding:12pt 9pt 10pt}
.ncols,.ngrid{display:grid;grid-template-columns:repeat(6,1fr);gap:0 8pt}
.nh{display:flex;flex-direction:column;align-items:center;margin-bottom:12pt}.nh i{width:100%;height:58pt;border-radius:7pt;margin-bottom:7pt}.nh b{font-size:9pt}.nh span{font-size:8pt;color:#6b574a}
.ngrid{row-gap:7pt}.np{display:flex;flex-direction:column;align-items:center}.np i{width:100%;height:16pt;border-radius:8pt;border:.5pt solid rgba(59,44,36,.15);background-clip:padding-box;box-shadow:inset 0 -3pt 0 rgba(0,0,0,.06)}.np span{font-size:7.8pt;font-weight:600;margin-top:3pt}
/* combos + pocket card */
.c12{row-gap:9pt}
.pocket{display:flex;gap:22pt}
.pk{border:.8pt dashed #b9a99a;border-radius:7pt;padding:10pt 12pt;width:244pt}
.pkh{display:flex;justify-content:space-between;align-items:center;margin-bottom:7pt}.pkh b{font-family:Montserrat;font-weight:800;font-size:11.5pt}.pkh span{display:flex;gap:3pt;align-items:center;font-size:8pt;color:#6b574a}
.pg{display:grid;grid-template-columns:repeat(8,1fr);gap:2.5pt}.pg i{height:21pt;border-radius:2pt}
.pkf{font-size:7.8pt;color:#6b574a;margin-top:8pt}
.kr{display:flex;align-items:center;gap:3pt;margin-bottom:6pt}.kr span{width:40pt;font-weight:600;font-size:8.2pt;display:flex;align-items:center;gap:2pt}
.kr i{width:18pt;height:19pt;border-radius:2pt}.kr i.r{border-radius:50%;height:18pt}.kr i.w{border:.5pt solid #d6cfc8}
/* tips */
.steps{display:grid;grid-template-columns:repeat(5,1fr);gap:7pt}
.st{padding:9pt 9pt 10pt}.st b{display:block;font-size:9pt;margin:7pt 0 4pt;line-height:1.25}.st p{font-size:8.2pt;line-height:1.45}
.tg{display:grid;grid-template-columns:1fr 1fr;gap:9pt;margin-top:12pt}
.tb{padding:10pt 11pt}.tb>b{display:flex;align-items:center;gap:3pt;font-size:9.6pt;margin-bottom:6pt}
.tb ul{list-style:none;font-size:8.3pt;line-height:1.45}.tb li{margin-bottom:3pt}.tb li::before{content:"•";margin-right:4pt}
.mix{display:flex;height:19pt;border-radius:4pt;overflow:hidden;margin:2pt 0 7pt}.mix i{font-style:normal;color:#fff;font-weight:600;font-size:8pt;padding:4pt 6pt}
.ys{display:grid;grid-template-columns:48pt 19pt 19pt 19pt 1fr;align-items:center;gap:2pt;margin:5pt 0}.ys span{font-weight:700;font-size:8.6pt}.ys i{width:19pt;height:19pt;border-radius:3pt}.ys em{font-style:normal;font-size:8.2pt;margin-left:8pt}
/* cover */
.cover{padding-top:30pt}
.clogo{display:flex;justify-content:center}.clogo img{height:66pt}
.hero{margin:22pt 15pt 0;height:225pt}
.ccaps{text-align:center;font-weight:600;font-size:8.2pt;letter-spacing:3pt;color:#8c5a6a;margin-top:20pt}
.ctitle{text-align:center;font-family:Montserrat;font-weight:800;font-size:38pt;color:#3b2c24;margin-top:7pt;line-height:1.1}
.ckeys{display:flex;align-items:center;justify-content:center;gap:12pt;font-size:9.8pt;color:#3b2c24;margin-top:9pt}.ckeys i{width:42pt;height:.7pt;background:#d9c3b8}
.cgrid{display:grid;grid-template-columns:1fr .9fr;gap:22pt;margin:24pt 15pt 0}
.who{border:.8pt solid #eaded3;border-radius:12pt;padding:16pt 15pt;height:226pt}
.wl{font-weight:600;font-size:7.6pt;letter-spacing:1.4pt;color:#8c5a6a}
.wv{border-bottom:.7pt solid #d9c3b8;height:24pt;margin:4pt 0 18pt;font-size:11pt;padding-top:6pt;color:#3b2c24}
.toc{background:#fbf6f1;border-radius:12pt;padding:16pt 15pt}
.ti{display:flex;align-items:center;gap:8pt;font-size:8.8pt;margin-top:5.5pt;color:#463730}
.toc .wl{margin-bottom:5pt}
.cfoot{position:absolute;left:48pt;right:48pt;bottom:42pt}
.gbar{height:4pt;border-radius:2pt}
.crow{display:flex;justify-content:space-between;align-items:flex-end;margin-top:9pt}
.disc{display:flex;gap:7pt;font-size:8pt;color:#6b574a;line-height:1.5;align-items:flex-start}.disc svg{margin-top:2pt}
.url{font-size:8pt;color:#705c50;letter-spacing:.6pt}
`;

export function bookHtml(b: Book, who: { name?: string; date?: string } = {}, site = "ucolor.mn") {
  // A bought book names its owner on every page, which discourages passing the file around.
  const owner = who.name ? `<div class="owner">${esc(who.name)}-д зориулав · ${esc(site)}</div></section>` : "</section>";
  const inner = [palettePage, basePage, brightPage, wardrobePage, hairPage, makeupPage, boldPage, nailsPage, combosPage, tipsPage]
    .map((page) => page(b).replace(/<\/section>\s*$/, owner)).join("");
  return `<!doctype html><html lang="mn"><head><meta charset="utf-8"><title>Хувийн өнгөний ном</title>
  <style>${FONT_CSS}${CSS}.owner{position:absolute;left:0;right:0;bottom:24pt;text-align:center;font-size:6.5pt;letter-spacing:.3pt;color:#a8968a}</style></head><body>
  ${cover(b, who, site)}${inner}
  </body></html>`;
}

export { hx };
