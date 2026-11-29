// Health check: is the site up, and can it reach Supabase (database + auth) and the email service?
// Returns 200 when everything works, 503 otherwise — usable by uptime monitors too.
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

type Check = { ok: boolean; ms?: number; detail: string };

async function timed(fn: () => Promise<string>): Promise<Check> {
  const t = Date.now();
  try {
    const detail = await fn();
    return { ok: true, ms: Date.now() - t, detail };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, detail: (e as Error).message };
  }
}

async function get(path: string) {
  const r = await fetch(`${SB_URL}${path}`, {
    // New `sb_publishable_` keys go in `apikey` only; they are not JWTs and are rejected as a Bearer token.
    headers: { apikey: SB_KEY! },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function GET() {
  const configured = Boolean(SB_URL && SB_KEY);
  const missing: Check = { ok: false, detail: "Тохируулаагүй" };

  const [database, auth] = configured
    ? await Promise.all([
        timed(async () => {
          const rows = (await get("/rest/v1/products?select=id&limit=1")) as unknown[];
          return rows.length ? "Холбогдсон" : "Холбогдсон (бүтээгдэхүүн хоосон)";
        }),
        timed(async () => {
          const s = (await get("/auth/v1/settings")) as { external?: Record<string, boolean> };
          if (!s.external?.google) throw new Error("Google нэвтрэлт унтраалттай");
          return "Google нэвтрэлт идэвхтэй";
        }),
      ])
    : [missing, missing];

  const email: Check = process.env.RESEND_API_KEY
    ? { ok: true, detail: `Тохируулсан (${(process.env.EMAIL_FROM ?? "").replace(/.*<|>.*/g, "") || "анхдагч хаяг"})` }
    : { ok: false, detail: "RESEND_API_KEY тохируулаагүй" };

  const checks = { website: { ok: true, detail: "Ажиллаж байна" } as Check, database, auth, email };
  const ok = Object.values(checks).every((c) => c.ok);
  return NextResponse.json(
    { status: ok ? "healthy" : "degraded", time: new Date().toISOString(), checks },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
