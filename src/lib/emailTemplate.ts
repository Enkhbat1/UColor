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

export function resultEmail(r: { season: SeasonId; runnerUp: SeasonId; skinHex: string; undertone: string; depthLabel: string }, link: string, withBook = true) {
  const s = SEASONS[r.season];
  const h = (t: string) => `<h3 style="font:600 16px Georgia,serif;color:#3b1d2a;margin:28px 0 8px">${t}</h3>`;
  const html = `<!doctype html><html lang="mn"><body style="margin:0;background:#fdf6f8">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fdf6f8"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:24px;padding:28px">
    <tr><td style="font:700 22px Arial,sans-serif;color:#c2456e">UColor</td></tr>
    <tr><td style="padding-top:20px;font:600 12px Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#c2456e">${esc(s.family)} · таны улирал</td></tr>
    <tr><td style="font:600 34px Georgia,serif;color:#3b1d2a;padding-top:4px">${esc(s.name)}</td></tr>
    <tr><td style="font:15px/1.5 Arial,sans-serif;color:#5b4651;padding-top:8px">${esc(s.summary)}</td></tr>
    ${withBook ? `<tr><td style="padding-top:14px"><div style="background:#fdf6f8;border-radius:14px;padding:12px 14px;font:14px/1.5 Arial,sans-serif;color:#3b1d2a">📎 <b>Хувийн өнгөний ном (PDF)</b> хавсралтаар ирлээ: палитр, хувцас, үс, нүүр будалт, хумс, хослол, халаасны карт — 11 хуудас. Хэвлэхдээ A4, «100%» сонгоорой.</div></td></tr>` : ""}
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

/** Purchase receipt + delivery email for a paid color book. The PDF goes along as an attachment. */
export function receiptEmail(o: {
  orderNo: string; season: SeasonId; amount: string; paidAt: string; email: string;
  merchant: string; registerNo: string; supportEmail: string; supportPhone: string; siteUrl: string;
}) {
  const s = SEASONS[o.season];
  const row = (k: string, v: string) => `<tr><td style="padding:6px 0;font:14px Arial,sans-serif;color:#6b5560">${esc(k)}</td><td style="padding:6px 0;font:600 14px Arial,sans-serif;color:#3b1d2a;text-align:right">${esc(v)}</td></tr>`;
  const html = `<!doctype html><html lang="mn"><body style="margin:0;background:#fdf6f8">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fdf6f8"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:24px;padding:28px">
    <tr><td style="font:700 22px Arial,sans-serif;color:#c2456e">UColor</td></tr>
    <tr><td style="font:600 26px Georgia,serif;color:#3b1d2a;padding-top:18px">Төлбөр амжилттай. Баярлалаа!</td></tr>
    <tr><td style="font:15px/1.5 Arial,sans-serif;color:#5b4651;padding-top:8px">Таны <b>${esc(s.name)}</b> улирлын хувийн өнгөний ном (PDF, 11 хуудас) энэ имэйлд хавсралтаар ирлээ. Мөн «Миний профайл» хэсгээс хүссэн үедээ дахин татаж болно.</td></tr>
    <tr><td style="padding-top:20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #f0e4e9;border-bottom:1px solid #f0e4e9">
      ${row("Захиалгын дугаар", o.orderNo)}
      ${row("Бүтээгдэхүүн", `Хувийн өнгөний ном — ${s.name}`)}
      ${row("Төлсөн дүн", o.amount)}
      ${row("Төлсөн огноо", o.paidAt)}
      ${row("Төлбөрийн хэрэгсэл", "QPay")}
      ${row("Хүлээн авагч", o.email)}
    </table></td></tr>
    <tr><td style="padding-top:20px;font:13px/1.6 Arial,sans-serif;color:#6b5560">
      Асуулт, гомдол, төлбөр буцаалтын хүсэлтээ <a href="mailto:${esc(o.supportEmail)}" style="color:#c2456e">${esc(o.supportEmail)}</a>${o.supportPhone ? `, ${esc(o.supportPhone)}` : ""} эсвэл
      <a href="${esc(o.siteUrl)}/contact" style="color:#c2456e">холбоо барих хуудсаар</a> илгээнэ үү. Захиалгын дугаараа заавал бичээрэй.
      <a href="${esc(o.siteUrl)}/refund" style="color:#c2456e">Төлбөр буцаалтын журам</a> · <a href="${esc(o.siteUrl)}/terms" style="color:#c2456e">Үйлчилгээний нөхцөл</a>
    </td></tr>
    <tr><td style="padding-top:18px;font:12px/1.5 Arial,sans-serif;color:#9a8790">Худалдагч: ${esc(o.merchant)} · РД: ${esc(o.registerNo)}</td></tr>
  </table></td></tr></table></body></html>`;
  const text = `UColor — төлбөр амжилттай\n\nЗахиалга: ${o.orderNo}\nБүтээгдэхүүн: Хувийн өнгөний ном — ${s.name}\nДүн: ${o.amount}\nОгноо: ${o.paidAt}\nТөлбөр: QPay\n\nPDF ном хавсралтаар ирлээ.\nАсуулт, гомдол: ${o.supportEmail}${o.supportPhone ? `, ${o.supportPhone}` : ""}\nБуцаалтын журам: ${o.siteUrl}/refund\n\nХудалдагч: ${o.merchant} · РД: ${o.registerNo}`;
  return { subject: `Таны өнгөний ном — захиалга ${o.orderNo}`, html, text };
}
