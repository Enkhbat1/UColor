// QPay calls this URL (GET) after a payment. The request itself is not trusted: we only use it as a
// signal to ask QPay's API whether the invoice is really paid (syncPayment), then deliver.
// QPay's spec: the answer must always be exactly HTTP 200 with body "SUCCESS" — no other format.
// If our own processing fails, it is logged; the buyer's "I've paid" button re-checks the payment.
import { NextResponse } from "next/server";
import { clientIp, dbConfigured, rateLimiter } from "@/lib/server/db";
import { qpayConfigured } from "@/lib/server/qpay";
import { getOrder, logEvent, syncPayment } from "@/lib/server/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ok = () => new NextResponse("SUCCESS", { status: 200, headers: { "Content-Type": "text/plain" } });

// Anyone can call this URL, so repeated hits are throttled: per IP, and per order (one QPay check / 5 s).
const ipLimited = rateLimiter(60, 600_000);
const lastHit = new Map<string, number>();

async function handle(req: Request) {
  try {
    if (!qpayConfigured() || !dbConfigured()) return ok();
    if (ipLimited(clientIp(req))) return ok();
    const url = new URL(req.url);
    // QPay may append its own "?qpay_payment_id=…" to our URL, so pick the order UUID out leniently.
    const id = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(url.search)?.[0] ?? "";
    if (!id) return ok();
    const key = id.toLowerCase();
    if (Date.now() - (lastHit.get(key) ?? 0) < 5_000) return ok();
    lastHit.set(key, Date.now());
    if (lastHit.size > 5000) lastHit.clear();
    const order = await getOrder(id);
    // Already settled (paid / refunded / failed): nothing to ask QPay, nothing to log.
    if (!order || (order.status !== "pending" && order.status !== "expired")) return ok();
    await logEvent(order.id, "callback", { payment_id: url.searchParams.get("qpay_payment_id") });
    try {
      await syncPayment(order);
    } catch (e) {
      console.error("pay/callback", e);
      await logEvent(order.id, "callback_failed", { error: String((e as Error).message).slice(0, 300) });
    }
  } catch (e) {
    console.error("pay/callback", e);
  }
  return ok();
}

export const GET = handle;
export const POST = handle;
