// POST /api/contact → stores a question / complaint / refund request in support_requests
// and (when email is configured) forwards it to the support inbox and confirms to the sender.
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { BUSINESS } from "@/lib/business";
import { clientIp, dbConfigured, rateLimiter, rest, sharedLimited, userFromRequest } from "@/lib/server/db";
import { mailConfigured, sendMail } from "@/lib/server/mail";

export const runtime = "nodejs";

const limited = rateLimiter(5, 3600_000);
const TOPICS: Record<string, string> = {
  payment: "Төлбөр", refund: "Төлбөр буцаалт", complaint: "Гомдол", question: "Асуулт", other: "Бусад",
};
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export async function POST(req: Request) {
  if (!dbConfigured()) return fail(503, `Маягт одоогоор ажиллахгүй байна. ${BUSINESS.email} хаягаар бичнэ үү.`);
  if (limited(clientIp(req)) || await sharedLimited(`contact:ip:${clientIp(req)}`, 5, 3600)) return fail(429, "Хэт олон хүсэлт. Түр хүлээгээд дахин оролдоно уу.");

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail(400, "Буруу хүсэлт."); }
  if (b.website) return NextResponse.json({ ok: true }); // honeypot

  const s = (k: string, max: number) => String(b[k] ?? "").trim().slice(0, max);
  const name = s("name", 100), email = s("email", 200), phone = s("phone", 30), orderNo = s("orderNo", 40), message = s("message", 4000);
  const topic = String(b.topic ?? "");
  if (!name || !message) return fail(400, "Нэр болон агуулгаа бөглөнө үү.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, "Имэйл хаяг буруу байна.");
  if (!(topic in TOPICS)) return fail(400, "Сэдвээ сонгоно уу.");

  const user = await userFromRequest(req).catch(() => null);
  const ticketNo = `T-${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString("hex").toUpperCase()}`;
  try {
    await rest("support_requests", {
      method: "POST",
      body: { ticket_no: ticketNo, user_id: user?.id ?? null, name, email, phone: phone || null, topic, order_no: orderNo || null, message },
    });
  } catch (e) {
    console.error("contact", e);
    return fail(500, `Хадгалж чадсангүй. ${BUSINESS.email} хаягаар бичнэ үү.`);
  }

  if (mailConfigured()) {
    const lines = [
      ["Хүсэлтийн дугаар", ticketNo], ["Сэдэв", TOPICS[topic]], ["Нэр", name], ["Имэйл", email],
      ["Утас", phone || "—"], ["Захиалгын дугаар", orderNo || "—"],
    ];
    const table = lines.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#6b5560">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join("");
    const body = `<div style="white-space:pre-wrap;background:#fdf6f8;border-radius:12px;padding:12px">${esc(message)}</div>`;
    // Inbox notification (only if a real support address is set) and confirmation to the sender.
    if (/^[^\s@[\]]+@[^\s@]+$/.test(BUSINESS.email)) {
      await sendMail({
        to: BUSINESS.email, replyTo: email, subject: `[${TOPICS[topic]}] ${ticketNo} — ${name}`,
        html: `<table style="font:14px Arial,sans-serif">${table}</table>${body}`,
        text: `${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${message}`,
      }).catch((e) => console.error("contact mail", e));
    }
    // Confirm only to a verified, signed-in address: otherwise anyone could make us email any stranger.
    if (user?.email && user.email_confirmed_at) await sendMail({
      to: user.email, subject: `Таны хүсэлтийг хүлээн авлаа — ${ticketNo}`,
      html: `<p style="font:15px/1.5 Arial,sans-serif">Сайн байна уу, ${esc(name)}.</p><p style="font:15px/1.5 Arial,sans-serif">Таны «${esc(TOPICS[topic])}» хүсэлтийг <b>${ticketNo}</b> дугаартай бүртгэлээ. Бид ажлын ${BUSINESS.replyDays} өдөрт багтаан хариу өгнө.</p>${body}<p style="font:12px Arial,sans-serif;color:#9a8790">UColor · ${esc(BUSINESS.email)}${BUSINESS.phone ? ` · ${esc(BUSINESS.phone)}` : ""}</p>`,
      text: `Таны хүсэлтийг ${ticketNo} дугаартай бүртгэлээ. Бид ажлын ${BUSINESS.replyDays} өдөрт багтаан хариу өгнө.\n\n${message}`,
    }).catch((e) => console.error("contact confirm", e));
  }
  return NextResponse.json({ ok: true, ticketNo, confirmed: Boolean(mailConfigured() && user?.email && user.email_confirmed_at) });
}
