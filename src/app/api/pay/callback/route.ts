// QPay calls this URL after a payment. The request itself is not trusted: we only use it as a
// signal to ask QPay's API whether the invoice is really paid (syncPayment), then deliver.
import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { qpayConfigured } from "@/lib/server/qpay";
import { getOrder, logEvent, syncPayment } from "@/lib/server/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(req: Request) {
  if (!qpayConfigured() || !dbConfigured()) return new NextResponse("DISABLED", { status: 503 });
  const url = new URL(req.url);
  // QPay may append its own "?qpay_payment_id=…" to our URL, so pick the order UUID out leniently.
  const id = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(url.search)?.[0] ?? "";
  const order = await getOrder(id);
  if (!order) return new NextResponse("NOT FOUND", { status: 404 });
  await logEvent(order.id, "callback", { payment_id: url.searchParams.get("qpay_payment_id") });
  try {
    await syncPayment(order);
  } catch (e) {
    console.error("pay/callback", e);
    return new NextResponse("ERROR", { status: 500 }); // QPay retries
  }
  return new NextResponse("SUCCESS", { status: 200 });
}

export const GET = handle;
export const POST = handle;
