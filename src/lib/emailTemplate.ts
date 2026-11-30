// Server-side HTML for the "your colors" email. Built only from our own palette data plus
// a few validated fields, so nothing the client sends ends up in the email unescaped.
import { SEASONS, METALS, SeasonId } from "./palettes";
import { colorName, textOn } from "./color";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function grid(colors: string[], perRow = 6) {
  const rows: string[] = [];
  for (let i = 0; i < colors.length; i += perRow) {
    rows.push(`<tr>${colors.slice(i, i + perRow).map((c) => `
      <td style="padding:4px;width:${Math.floor(100 / perRow)}%;vertical-align:top">
        <div style="background:${c};border-radius:10px;height:52px;text-align:center;font:600 10px Arial,sans-serif;line-height:52px;color:${textOn(c).color}">${c}</div>
        <div style="font:11px Arial,sans-serif;color:#6b5560;text-align:center;padding-top:3px">${esc(colorName(c))}</div>
      </td>`).join("")}</tr>`);
  }
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${rows.join("")}</table>`;
}

export function resultEmail(r: { season: SeasonId; runnerUp: SeasonId; skinHex: string; undertone: string; depthLabel: string }, link: string) {
  const s = SEASONS[r.season];
  const h = (t: string) => `<h3 style="font:600 16px Georgia,serif;color:#3b1d2a;margin:28px 0 8px">${t}</h3>`;
  const html = `<!doctype html><html lang="mn"><body style="margin:0;background:#fdf6f8">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fdf6f8"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:24px;padding:28px">
    <tr><td style="font:700 22px Arial,sans-serif;color:#c2456e">UColor</td></tr>
    <tr><td style="padding-top:20px;font:600 12px Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#c2456e">${esc(s.family)} · таны улирал</td></tr>
    <tr><td style="font:600 34px Georgia,serif;color:#3b1d2a;padding-top:4px">${esc(s.name)}</td></tr>
    <tr><td style="font:15px/1.5 Arial,sans-serif;color:#5b4651;padding-top:8px">${esc(s.summary)}</td></tr>
    <tr><td style="padding-top:14px"><div style="background:#fdf6f8;border-radius:14px;padding:12px 14px;font:14px/1.5 Arial,sans-serif;color:#3b1d2a">📎 <b>Хувийн өнгөний ном (PDF)</b> хавсралтаар ирлээ: палитр, хувцас, үс, нүүр будалт, хумс, хослол, халаасны карт — 11 хуудас. Хэвлэхдээ A4, «100%» сонгоорой.</div></td></tr>
    <tr><td style="padding-top:16px">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td style="background:${r.skinHex};width:22px;height:22px;border-radius:11px"></td>
        <td style="font:14px Arial,sans-serif;color:#3b1d2a;padding-left:10px">Арьс: <b>${esc(r.depthLabel)}</b> · Суурь өнгө: <b>${esc(r.undertone)}</b> · Хоёрдугаар магадлал: ${esc(SEASONS[r.runnerUp].name)}</td>
      </tr></table>
    </td></tr>
    <tr><td>${h("Үндсэн саармаг өнгө")}${grid(s.neutrals)}</td></tr>
    <tr><td>${h("Тод өнгө")}${grid(s.accents)}</td></tr>
    <tr><td>${h("Зайлсхийх өнгө")}${grid(s.avoid)}</td></tr>
    <tr><td>${h("Зохих металл")}<p style="font:14px Arial,sans-serif;color:#3b1d2a;margin:0">${s.metals.map((m) => esc(METALS[m].name)).join(", ")}</p></td></tr>
    <tr><td align="center" style="padding-top:28px">
      <a href="${esc(link)}" style="display:inline-block;background:#c2456e;color:#fff;font:600 15px Arial,sans-serif;text-decoration:none;padding:14px 26px;border-radius:999px">Палитраа вэб дээр нээх</a>
    </td></tr>
    <tr><td style="padding-top:24px;font:12px/1.5 Arial,sans-serif;color:#9a8790">
      Таны зураг манай серверт хэзээ ч илгээгдээгүй — энэ имэйлд зөвхөн өнгөний код байгаа.
      Та UColor-д нэвтэрч үр дүнгээ имэйлээр авахыг хүссэн тул энэ захидлыг илгээв.
    </td></tr>
  </table></td></tr></table></body></html>`;
  const text = `UColor — таны улирал: ${s.name}\n\n${s.summary}\n\nТод өнгө: ${s.accents.join(", ")}\nСаармаг: ${s.neutrals.join(", ")}\nЗайлсхийх: ${s.avoid.join(", ")}\n\n${link}`;
  return { subject: `Таны өнгө: ${s.name} — UColor`, html, text };
}
