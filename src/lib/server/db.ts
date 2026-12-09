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

/**
 * Shared rate limit across all server instances (database function public.rate_hit).
 * True when `key` already had `max` hits in the last `windowSec` seconds. If the database
 * can't be reached it lets the request through: the in-memory limiters still apply.
 */
export async function sharedLimited(key: string, max: number, windowSec: number): Promise<boolean> {
  if (!dbConfigured()) return false;
  try {
    return Boolean(await rest<boolean>("rpc/rate_hit", { method: "POST", body: { p_key: key.slice(0, 200), p_max: max, p_window: windowSec } }));
  } catch (e) {
    console.error("rate_hit", e);
    return false;
  }
}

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
