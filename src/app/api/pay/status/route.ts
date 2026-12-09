// GET /api/pay/status?order=<id>           → the order as stored in our database (cheap, safe to poll).
// GET /api/pay/status?order=<id>&check=1   → also asks QPay's /payment/check, at most once per 20 s per order.
// QPay forbids polling /payment/check on a timer: payment normally arrives through the callback,
// and the explicit check is only for the "I've paid" button in case the callback was missed.
import { NextResponse } from "next/server";
import { dbConfigured, userFromRequest } from "@/lib/server/db";
import { qpayConfigured } from "@/lib/server/qpay";
import { getOrder, publicOrder, syncPayment } from "@/lib/server/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });
const lastCheck = new Map<string, number>();
const CHECK_EVERY_MS = 20_000;

export async function GET(req: Request) {
  if (!qpayConfigured() || !dbConfigured()) return fail(503, "Төлбөрийн үйлчилгээ идэвхгүй байна.");
  const user = await userFromRequest(req);
  if (!user) return fail(401, "Нэвтэрнэ үү.");
  const url = new URL(req.url);
  let order = await getOrder(url.searchParams.get("order") ?? "");
  if (!order || order.user_id !== user.id) return fail(404, "Захиалга олдсонгүй.");

  if (url.searchParams.get("check") === "1" && order.status === "pending") {
    const last = lastCheck.get(order.id) ?? 0;
    if (Date.now() - last >= CHECK_EVERY_MS) {
      lastCheck.set(order.id, Date.now());
      if (lastCheck.size > 5000) lastCheck.clear();
      try { order = await syncPayment(order); } catch (e) { console.error("pay/status", e); }
    }
  }
  return NextResponse.json(publicOrder(order), { headers: { "Cache-Control": "no-store" } });
}
