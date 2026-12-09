// Emails a finished result to the signed-in user's own address.
// - The recipient is always the verified email on the Supabase session, never a client field,
//   so this route can't be used to send mail to anyone else.
// - The body carries only the season id + a few short labels (no photo); everything is validated.
import { NextResponse } from "next/server";
import { SEASONS, SeasonId } from "@/lib/palettes";
import { resultEmail } from "@/lib/emailTemplate";
import { bookPdf, bookFileName } from "@/lib/book/pdf";
import { paymentsEnabled } from "@/lib/business";
import { dbConfigured, sharedLimited } from "@/lib/server/db";
import { paidOrderFor } from "@/lib/server/orders";
import { REPLY_TO } from "@/lib/server/mail";

export const runtime = "nodejs";
export const maxDuration = 60;

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const RESEND_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM ?? "UColor <onboarding@resend.dev>";

// Best-effort per-user limit (per server instance): 5 emails / hour.
const sent = new Map<string, number[]>();
function limited(uid: string) {
  const now = Date.now();
  const recent = (sent.get(uid) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= 5) return true;
  recent.push(now); sent.set(uid, recent);
  return false;
}

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (!SB_URL || !SB_KEY || !RESEND_KEY) return fail(503, "Имэйл илгээх үйлчилгээ тохируулаагүй байна.");

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail(401, "Нэвтэрнэ үү.");
  const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` } });
  if (!u.ok) return fail(401, "Нэвтрэлтийн хугацаа дууссан байна. Дахин нэвтэрнэ үү.");
  const user = (await u.json()) as { id: string; email?: string; email_confirmed_at?: string; user_metadata?: { full_name?: string; name?: string } };
  if (!user.email || !user.email_confirmed_at) return fail(400, "Баталгаажсан имэйл хаяг олдсонгүй.");

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail(400, "Буруу хүсэлт."); }
  const season = String(b.season), runnerUp = String(b.runnerUp), skinHex = String(b.skinHex);
  if (!(season in SEASONS) || !(runnerUp in SEASONS) || !/^#[0-9A-F]{6}$/i.test(skinHex)) return fail(400, "Буруу хүсэлт.");
  const r = {
    season: season as SeasonId, runnerUp: runnerUp as SeasonId, skinHex,
    undertone: String(b.undertone ?? "").slice(0, 20), depthLabel: String(b.depthLabel ?? "").slice(0, 30),
  };

  if (limited(user.id) || await sharedLimited(`email:user:${user.id}`, 5, 3600)) return fail(429, "Хэт олон имэйл илгээлээ. Түр хүлээгээд дахин оролдоно уу.");

  const json = JSON.stringify([r.season, r.runnerUp, r.skinHex, r.undertone, r.depthLabel]);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const link = `${origin}/analyze#r=${Buffer.from(json).toString("base64url")}`;

  // The personal color book (PDF) goes along as an attachment. If it can't be built, the email still goes out.
  // In paid mode it is attached only when this user has bought the book for this season.
  let attachments: { filename: string; content: string }[] | undefined;
  let includeBook = true;
  if (paymentsEnabled()) {
    // Paid mode: the result itself is paid content, so nothing is emailed before payment.
    includeBook = dbConfigured() && Boolean(await paidOrderFor(user.id, r.season).catch(() => null));
    if (!includeBook) return fail(402, "Үр дүнгээ төлбөр төлсний дараа имэйлээр авна.");
  }
  if (includeBook) try {
    const name = String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").trim() || undefined;
    attachments = [{ filename: bookFileName(r.season), content: (await bookPdf(r.season, name)).toString("base64") }];
  } catch (e) {
    console.error("book pdf", e);
  }

  const mail = resultEmail(r, link, Boolean(attachments));
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [user.email], subject: mail.subject, html: mail.html, text: mail.text, attachments, reply_to: REPLY_TO }),
  });
  if (!res.ok) {
    console.error("resend", res.status, await res.text().catch(() => ""));
    return fail(502, "Имэйл илгээж чадсангүй. Дараа дахин оролдоно уу.");
  }
  return NextResponse.json({ ok: true, to: user.email, pdf: Boolean(attachments) });
}
