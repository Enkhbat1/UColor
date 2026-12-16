// POST /api/result { skin, eyeL, hairL, lightingOk, answers } → the color type (season).
// Paid mode: the season exists only on the server until the signed-in user has paid, so it can't be read in DevTools.
//   no token → 401, not paid → 402 { locked: true } (nothing derived from the result), paid → 200.
// Free mode: anyone gets the result. Only numbers come in (never the photo); bodies are never logged.
import { NextResponse } from "next/server";
import { paymentsEnabled } from "@/lib/business";
import { clientIp, dbConfigured, rateLimiter, sharedLimited, userFromRequest } from "@/lib/server/db";
import { hasPaid } from "@/lib/server/orders";
import { computeResult, MAX_RESULT_BODY, parseResultPayload } from "@/lib/server/result";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const ipLimited = rateLimiter(600, 3600_000);
const userLimited = rateLimiter(60, 3600_000);
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
const fail = (status: number, error: string) => json({ error }, status);

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (ipLimited(ip) || await sharedLimited(`result:ip:${ip}`, 600, 3600)) return fail(429, "Хэт олон хүсэлт. Түр хүлээгээд дахин оролдоно уу.");

  let text: string;
  try { text = await req.text(); } catch { return fail(400, "Буруу хүсэлт."); }
  if (text.length > MAX_RESULT_BODY) return fail(413, "Хүсэлт хэт том байна.");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return fail(400, "Буруу хүсэлт."); }
  const payload = parseResultPayload(raw);
  if (!payload) return fail(400, "Буруу хүсэлт.");

  let userId: string | null = null;
  if (paymentsEnabled()) {
    const user = await userFromRequest(req);
    if (!user) return fail(401, "Үр дүнгээ харахын тулд нэвтэрнэ үү.");
    if (!dbConfigured()) return fail(503, "Үйлчилгээ одоогоор идэвхгүй байна.");
    userId = user.id;
    if (userLimited(userId) || await sharedLimited(`result:user:${userId}`, 60, 3600)) return fail(429, "Хэт олон хүсэлт. Түр хүлээгээд дахин оролдоно уу.");
  }

  if (userId) {
    let paid = false;
    try { paid = await hasPaid(userId); } catch (e) { console.error("result: hasPaid", (e as Error).message); return fail(503, "Төлбөрийг шалгаж чадсангүй. Дахин оролдоно уу."); }
    if (!paid) return json({ locked: true }, 402);
  }
  return json(computeResult(payload));
}
