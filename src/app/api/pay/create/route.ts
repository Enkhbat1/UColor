// POST /api/pay/create { payload, accept } → a QPay invoice for the PDF color book (or the already-paid order).
// The signed-in user is taken from the Supabase token; the price comes from the server, never the client.
// The browser sends the numbers behind its result, never a season: the server works the season out itself.
import { NextResponse } from "next/server";
import { paymentsEnabled } from "@/lib/business";
import { dbConfigured, displayName, rateLimiter, sharedLimited, userFromRequest } from "@/lib/server/db";
import { qpayConfigured } from "@/lib/server/qpay";
import { computeResult, parseResultPayload } from "@/lib/server/result";
import { openOrder, publicOrder, siteUrl } from "@/lib/server/orders";

export const runtime = "nodejs";
export const maxDuration = 60;

const limited = rateLimiter(10, 3600_000);
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (!paymentsEnabled() || !qpayConfigured() || !dbConfigured()) return fail(503, "Төлбөрийн үйлчилгээ одоогоор идэвхгүй байна.");
  const user = await userFromRequest(req);
  if (!user) return fail(401, "Худалдан авахын тулд нэвтэрнэ үү.");
  if (!user.email || !user.email_confirmed_at) return fail(400, "Баталгаажсан имэйл хаяг олдсонгүй.");

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail(400, "Буруу хүсэлт."); }
  const payload = parseResultPayload(b.payload);
  if (!payload) return fail(400, "Буруу хүсэлт.");
  if (b.accept !== true) return fail(400, "Үйлчилгээний нөхцөл, буцаалтын журмыг зөвшөөрнө үү.");
  if (limited(user.id) || await sharedLimited(`pay:user:${user.id}`, 10, 3600)) return fail(429, "Хэт олон хүсэлт. Түр хүлээгээд дахин оролдоно уу.");

  // QPay must be able to reach the callback, so a public https:// site address is required.
  const site = siteUrl();
  if (!site.startsWith("https://")) {
    console.error("pay/create: NEXT_PUBLIC_SITE_URL must be the public https:// address");
    return fail(503, "Төлбөрийн үйлчилгээ одоогоор идэвхгүй байна.");
  }
  try {
    const order = await openOrder({ id: user.id, email: user.email, name: displayName(user) }, computeResult(payload).season, site);
    return NextResponse.json(publicOrder(order));
  } catch (e) {
    console.error("pay/create", e);
    return fail(502, "QPay нэхэмжлэх үүсгэж чадсангүй. Түр хүлээгээд дахин оролдоно уу.");
  }
}
