// Server-only Supabase access with the service key (bypasses RLS). Never import from client code.
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SB_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const dbConfigured = () => Boolean(SB_URL && SB_ANON && SB_SERVICE);

function headers(extra?: Record<string, string>): Record<string, string> {
  const h: Record<string, string> = { apikey: SB_SERVICE!, "Content-Type": "application/json", ...extra };
  // Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys go in apikey only.
  if (SB_SERVICE!.startsWith("eyJ")) h.Authorization = `Bearer ${SB_SERVICE}`;
  return h;
}

/** PostgREST request. `path` like "orders?id=eq.123". Returns parsed JSON (rows) or throws. */
export async function rest<T = unknown>(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<T> {
  if (!dbConfigured()) throw new Error("Database not configured");
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: headers(init.prefer ? { Prefer: init.prefer } : undefined),
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`db ${r.status}: ${(await r.text().catch(() => "")).slice(0, 300)}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : null) as T;
}

export interface AuthUser { id: string; email?: string; email_confirmed_at?: string; user_metadata?: { full_name?: string; name?: string } }

/** Verifies the user's access token from `Authorization: Bearer …`. Null if missing/invalid. */
export async function userFromRequest(req: Request): Promise<AuthUser | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !SB_URL || !SB_ANON) return null;
  const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_ANON, Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!u.ok) return null;
  return (await u.json()) as AuthUser;
}

export const displayName = (u: AuthUser) => String(u.user_metadata?.full_name ?? u.user_metadata?.name ?? "").trim() || undefined;

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

/** Best-effort in-memory rate limiter (per server instance). */
export function rateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string) => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return true;
    recent.push(now); hits.set(key, recent);
    if (hits.size > 5000) hits.clear();
    return false;
  };
}
