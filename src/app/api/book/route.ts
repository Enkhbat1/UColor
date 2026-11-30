// GET /api/book?season=soft-autumn → the 11-page personal color book (PDF) for that season.
// Contains only palette data for the season and today's date — no photo, no personal data.
import { NextResponse } from "next/server";
import { SEASONS, SeasonId } from "@/lib/palettes";
import { bookPdf, bookFileName } from "@/lib/book/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

// Best-effort per-IP limit (per server instance): 20 books / hour.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= 20) return true;
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

export async function GET(req: Request) {
  const season = new URL(req.url).searchParams.get("season") ?? "";
  if (!(season in SEASONS)) return NextResponse.json({ error: "Буруу улирал." }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (limited(ip)) return NextResponse.json({ error: "Хэт олон хүсэлт. Түр хүлээгээд дахин оролдоно уу." }, { status: 429 });

  try {
    const pdf = await bookPdf(season as SeasonId);
    const name = bookFileName(season as SeasonId);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="UColor.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (e) {
    console.error("book", e);
    return NextResponse.json({ error: "PDF үүсгэж чадсангүй. Дахин оролдоно уу." }, { status: 500 });
  }
}
