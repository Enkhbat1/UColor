"use client";
// Optional account layer (Supabase). Everything here is opt-in: guests never touch it,
// and no photo is ever sent — only computed numbers and hex codes.
import type { SupabaseClient, Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { SeasonId } from "./palettes";
import type { ResultOk, ResultPayload } from "./resultTypes";
import { paymentsEnabled } from "./business";
import type { Product } from "./match";
import catalog from "@/data/catalog.json";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// supabase-js is loaded lazily, and only when accounts are configured, to keep first load small.
let clientP: Promise<SupabaseClient> | null = null;
export function supabase(): Promise<SupabaseClient> | null {
  if (!URL_ || !KEY) return null;
  if (!clientP) clientP = import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(URL_, KEY, { auth: { persistSession: true, detectSessionInUrl: true } }));
  return clientP;
}
export const accountsEnabled = () => Boolean(URL_ && KEY);

/** Current session, kept live. `undefined` while loading. */
export function useSession(): Session | null | undefined {
  const [s, setS] = useState<Session | null | undefined>(accountsEnabled() ? undefined : null);
  useEffect(() => {
    const p = supabase();
    if (!p) return;
    let unsub = () => {};
    let alive = true;
    p.then((sb) => {
      if (!alive) return;
      sb.auth.getSession().then(({ data }) => alive && setS(data.session));
      const { data } = sb.auth.onAuthStateChange((_e, session) => alive && setS(session));
      unsub = () => data.subscription.unsubscribe();
    });
    return () => { alive = false; unsub(); };
  }, []);
  return s;
}

async function must() {
  const p = supabase();
  if (!p) throw new Error("Бүртгэлийн үйлчилгээ тохируулаагүй байна.");
  return p;
}
async function uid() {
  const { data } = await (await must()).auth.getUser();
  if (!data.user) throw new Error("Нэвтрээгүй байна.");
  return data.user.id;
}
const check = <T,>(r: { data: T; error: { message: string } | null }) => {
  if (r.error) throw new Error(friendly(r.error.message));
  return r.data;
};

// ---------- Auth: 6-digit email code (also works as a magic link) ----------
export async function sendCode(email: string) {
  const r = await (await must()).auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: location.origin + "/account" },
  });
  if (r.error) throw new Error(friendly(r.error.message));
}
/** Turns network / rate-limit errors into Mongolian messages. */
function friendly(msg: string): string {
  if (/fetch|network|Load failed/i.test(msg)) return "Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.";
  if (/rate|seconds|too many/i.test(msg)) return "Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу.";
  if (/invalid.*email|email.*invalid/i.test(msg)) return "Имэйл хаяг буруу байна.";
  return msg;
}
export async function verifyCode(email: string, token: string) {
  const r = await (await must()).auth.verifyOtp({ email, token, type: "email" });
  if (r.error) throw new Error("Код буруу эсвэл хугацаа нь дууссан байна.");
}
export async function signOut() { await (await must()).auth.signOut(); }

/** Google (Gmail) sign-in; returns to the page the user started on. */
export async function signInWithGoogle(next = location.pathname) {
  const r = await (await must()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin + next, queryParams: { prompt: "select_account" } },
  });
  if (r.error) throw new Error(friendly(r.error.message));
}

/**
 * Google sign-in that happens on our own domain (Google Identity Services button), so Google's
 * screen names ucolor.mn instead of the Supabase project URL. `nonce` is the raw value whose
 * SHA-256 was given to Google.
 */
export async function signInWithGoogleIdToken(token: string, nonce: string) {
  const r = await (await must()).auth.signInWithIdToken({ provider: "google", token, nonce });
  if (r.error) throw new Error(friendly(r.error.message));
}

// ---------- Email the result to the signed-in user ----------
export async function emailResult(r: { season: SeasonId; runnerUp: SeasonId; skinHex: string; undertone: string; depthLabel: string }): Promise<{ to: string; pdf: boolean }> {
  const { data } = await (await must()).auth.getSession();
  if (!data.session) throw new Error("Нэвтрээгүй байна.");
  let res: Response;
  try {
    res = await fetch("/api/email-result", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
      body: JSON.stringify(r),
    });
  } catch { throw new Error(friendly("fetch")); }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Имэйл илгээж чадсангүй.");
  return { to: body.to as string, pdf: Boolean(body.pdf) };
}

// ---------- Paid color book (QPay) ----------
export type { PublicOrder } from "./server/orders";
import type { PublicOrder } from "./server/orders";

async function authed(path: string, init: RequestInit = {}) {
  const { data } = await (await must()).auth.getSession();
  if (!data.session) throw new Error("Нэвтрээгүй байна.");
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${data.session.access_token}` } });
  } catch { throw new Error(friendly("fetch")); }
  return res;
}
async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Алдаа гарлаа. Дахин оролдоно уу.");
  return body as T;
}

/** Opens (or reuses) a QPay invoice for the book. The server works out the season from the numbers; the browser never knows it. */
export async function createBookOrder(payload: ResultPayload): Promise<PublicOrder> {
  return json(await authed("/api/pay/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload, accept: true }) }));
}
/** The color type, worked out on the server. `null` = not paid yet (nothing about the result is sent). Free mode needs no sign-in. */
export async function fetchResult(payload: ResultPayload): Promise<ResultOk | null> {
  const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), cache: "no-store" as const };
  let res: Response;
  if (paymentsEnabled()) res = await authed("/api/result", init);
  else { try { res = await fetch("/api/result", init); } catch { throw new Error(friendly("fetch")); } }
  if (res.status === 402) return null;
  return json<ResultOk>(res);
}
/** check=true also asks QPay (rate-limited on the server); otherwise only our database is read. */
export async function bookOrderStatus(id: string, check = false): Promise<PublicOrder> {
  return json(await authed(`/api/pay/status?order=${encodeURIComponent(id)}${check ? "&check=1" : ""}`));
}
/** Downloads the paid PDF (the request carries the user's token, so a plain link can't be shared). */
export async function downloadPaidBook(orderId: string) {
  return downloadFrom(`/api/book?order=${encodeURIComponent(orderId)}`);
}
/** Any season's book, for a user who has paid once (one payment unlocks every season). */
export async function downloadSeasonBook(season: SeasonId) {
  return downloadFrom(`/api/book?season=${encodeURIComponent(season)}`);
}
async function downloadFrom(path: string) {
  const res = await authed(path);
  if (!res.ok) await json(res);
  const blob = await res.blob();
  const cd = res.headers.get("content-disposition") ?? "";
  const m = /filename\*=UTF-8''([^;]+)/.exec(cd);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = m ? decodeURIComponent(m[1]) : "UColor.pdf";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
export interface MyOrder { id: string; order_no: string; season: SeasonId; amount: number; status: string; paid_at: string | null; created_at: string }
export async function listMyOrders(): Promise<MyOrder[]> {
  const r = await (await must()).from("orders").select("id,order_no,season,amount,status,paid_at,created_at")
    .in("status", ["paid", "refunded"]).order("created_at", { ascending: false });
  if (r.error) return []; // table not migrated yet → just show nothing
  return r.data as MyOrder[];
}

// ---------- Consent ----------
export async function getConsent(): Promise<boolean> {
  const id = await uid();
  const r = await (await must()).from("profiles").select("history_consent").eq("id", id).maybeSingle();
  return Boolean(check(r)?.history_consent);
}
export async function setConsent(v: boolean) {
  const id = await uid();
  check(await (await must()).from("profiles").upsert({ id, history_consent: v, consent_at: v ? new Date().toISOString() : null }));
}

// ---------- Analyses ----------
export interface SavedAnalysis {
  id: string;
  season: SeasonId;
  runner_up: SeasonId;
  skin_hex: string;
  undertone: string;
  depth_label: string;
  confidence: number | null;
  created_at: string;
}
export async function saveAnalysis(a: Omit<SavedAnalysis, "id" | "created_at"> & { traits?: unknown }) {
  const user_id = await uid();
  check(await (await must()).from("analyses").insert({ ...a, user_id }));
}
export async function listAnalyses(): Promise<SavedAnalysis[]> {
  return check(await (await must()).from("analyses").select("*").order("created_at", { ascending: false }).limit(50)) ?? [];
}
export async function deleteAnalysis(id: string) {
  check(await (await must()).from("analyses").delete().eq("id", id));
}

// ---------- Saved colors ----------
export async function listFavorites(): Promise<string[]> {
  const rows = check(await (await must()).from("saved_colors").select("hex").order("created_at")) ?? [];
  return rows.map((r: { hex: string }) => r.hex.toUpperCase());
}
export async function setFavorite(hex: string, on: boolean) {
  const user_id = await uid();
  if (on) check(await (await must()).from("saved_colors").upsert({ user_id, hex }));
  else check(await (await must()).from("saved_colors").delete().eq("user_id", user_id).eq("hex", hex));
}

// ---------- Wardrobe ----------
export interface WardrobeItem { id: string; name: string; category: string; hex: string; created_at: string }
export async function listWardrobe(): Promise<WardrobeItem[]> {
  return check(await (await must()).from("wardrobe_items").select("*").order("created_at", { ascending: false })) ?? [];
}
export async function addWardrobe(item: { name: string; category: string; hex: string }) {
  const user_id = await uid();
  check(await (await must()).from("wardrobe_items").insert({ ...item, user_id }));
}
export async function removeWardrobe(id: string) {
  check(await (await must()).from("wardrobe_items").delete().eq("id", id));
}

/** Deletes every row this user owns (history, colors, wardrobe, profile). */
export async function deleteAllMyData() {
  const id = await uid();
  const sb = await must();
  for (const t of ["analyses", "saved_colors", "wardrobe_items"]) check(await sb.from(t).delete().eq("user_id", id));
  check(await sb.from("profiles").delete().eq("id", id));
}

// ---------- Products ----------
let productsP: Promise<Product[]> | null = null;
/** Products from Supabase when configured (falls back to the bundled sample catalog). */
export function loadProducts(): Promise<Product[]> {
  if (!productsP) {
    const p = supabase();
    const fallback = catalog as Product[];
    const timeout = new Promise<Product[]>((res) => setTimeout(() => res(fallback), 3000));
    productsP = !p
      ? Promise.resolve(fallback)
      : Promise.race([
          p.then((sb) => sb.from("products").select("id,name,brand,category,kind,hex,url").eq("active", true))
            .then((r) => (r.error || !r.data?.length ? fallback : (r.data as Product[])))
            .catch(() => fallback),
          timeout,
        ]);
  }
  return productsP;
}
