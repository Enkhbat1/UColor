// GET /api/pay/status?order=<id> → current status of the user's own order.
// A pending order is re-checked with QPay's API here, so payment is confirmed even if the callback is late.
import { NextResponse } from "next/server";
import { dbConfigured, userFromRequest } from "@/lib/server/db";
import { qpayConfigured } from "@/lib/server/qpay";
import { getOrder, publicOrder, syncPayment } from "@/lib/server/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
  if (!qpayConfigured() || !dbConfigured()) return fail(503, "Төлбөрийн үйлчилгээ идэвхгүй байна.");
  const user = await userFromRequest(req);
  if (!user) return fail(401, "Нэвтэрнэ үү.");
  const id = new URL(req.url).searchParams.get("order") ?? "";
  let order = await getOrder(id);
  if (!order || order.user_id !== user.id) return fail(404, "Захиалга олдсонгүй.");
  try { order = await syncPayment(order); } catch (e) { console.error("pay/status", e); }
  return NextResponse.json(publicOrder(order), { headers: { "Cache-Control": "no-store" } });
}
