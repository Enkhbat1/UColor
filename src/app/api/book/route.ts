// GET /api/book → the 11-page personal color book (PDF).
// Free mode (no NEXT_PUBLIC_BOOK_PRICE_MNT): /api/book?season=soft-autumn, anyone.
// Paid mode: /api/book?order=<id> with the buyer's `Authorization: Bearer` token; the order must be paid.
// Every paid download is written to order_events as delivery proof.
import { NextResponse } from "next/server";
import { SEASONS, SeasonId } from "@/lib/palettes";
import { bookPdf, bookFileName } from "@/lib/book/pdf";
import { paymentsEnabled } from "@/lib/business";
import { clientIp, displayName, rateLimiter, sharedLimited, userFromRequest } from "@/lib/server/db";
import { getOrder, hasPaid, logEvent, markDelivered } from "@/lib/server/orders";

export const runtime = "nodejs";
export const maxDuration = 60;

// Best-effort per-IP limit (per server instance): 20 books / hour.
const limited = rateLimiter(20, 3600_000);
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const ip = clientIp(req);
  if (limited(ip) || await sharedLimited(`book:ip:${ip}`, 30, 3600)) return fail(429, "Хэт олон хүсэлт. Түр хүлээгээд дахин оролдоно уу.");

  let season: SeasonId;
  let name: string | undefined;
  let orderId: string | null = null;

  if (paymentsEnabled()) {
    const user = await userFromRequest(req);
    if (!user) return fail(401, "Нэвтэрнэ үү.");
    const s = params.get("season");
    if (s && !params.get("order")) {
      // Any paid order unlocks every season's book for this user.
      if (!(s in SEASONS)) return fail(400, "Буруу улирал.");
      if (!(await hasPaid(user.id).catch(() => false))) return fail(402, "Төлбөр төлөгдөөгүй байна.");
      season = s as SeasonId; name = displayName(user);
    } else {
      const order = await getOrder(params.get("order") ?? "").catch(() => null);
      if (!order || order.user_id !== user.id) return fail(404, "Захиалга олдсонгүй.");
      if (order.status !== "paid") return fail(402, "Төлбөр төлөгдөөгүй байна.");
      season = order.season; name = order.customer_name ?? displayName(user); orderId = order.id;
    }
  } else {
    const s = params.get("season") ?? "";
    if (!(s in SEASONS)) return fail(400, "Буруу улирал.");
    season = s as SeasonId;
  }

  try {
    const pdf = await bookPdf(season, name);
    if (orderId) {
      await logEvent(orderId, "downloaded", { ip, ua: req.headers.get("user-agent")?.slice(0, 200) ?? null, bytes: pdf.length });
      await markDelivered(orderId);
    }
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="UColor.pdf"; filename*=UTF-8''${encodeURIComponent(bookFileName(season))}`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (e) {
    console.error("book", e);
    return fail(500, "PDF үүсгэж чадсангүй. Дахин оролдоно уу.");
  }
}
