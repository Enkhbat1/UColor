// QPay Merchant API v2 client (server-only). Credentials never leave the server.
// Docs: https://developer.qpay.mn  — sandbox: https://merchant-sandbox.qpay.mn/v2
const BASE = (process.env.QPAY_BASE_URL || "https://merchant-sandbox.qpay.mn/v2").replace(/\/$/, "");
// QPay calls these client_id / client_secret (older docs: username / password). Either name works.
const USER = process.env.QPAY_CLIENT_ID || process.env.QPAY_USERNAME;
const PASS = process.env.QPAY_CLIENT_SECRET || process.env.QPAY_PASSWORD;
const INVOICE_CODE = process.env.QPAY_INVOICE_CODE;

export const qpayConfigured = () => Boolean(USER && PASS && INVOICE_CODE);

let cached: { token: string; until: number } | null = null;

async function token(force = false): Promise<string> {
  if (!force && cached && Date.now() < cached.until) return cached.token;
  const r = await fetch(`${BASE}/auth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${USER}:${PASS}`).toString("base64")}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`qpay auth ${r.status}`);
  const j = (await r.json()) as { access_token: string; expires_in?: number };
  // expires_in is a unix timestamp (seconds) in QPay v2; treat small values as a duration. Refresh a minute early.
  const exp = j.expires_in ?? 0;
  const until = exp > 1e9 ? exp * 1000 : Date.now() + (exp || 3600) * 1000;
  cached = { token: j.access_token, until: Math.min(until, Date.now() + 50 * 60_000) - 60_000 };
  return cached.token;
}

async function call<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(`${BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await token(attempt > 0)}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if ((r.status === 401 || r.status === 403) && attempt === 0) continue; // token rejected → new token, retry once
    if (!r.ok) throw new Error(`qpay ${path} ${r.status}: ${(await r.text().catch(() => "")).slice(0, 300)}`);
    const text = await r.text(); // DELETE endpoints may answer with an empty body
    return (text ? JSON.parse(text) : {}) as T;
  }
  throw new Error("qpay unauthorized");
}

/** DELETE /v2/invoice/{id}: cancels an unpaid invoice so its QR code can no longer be paid. */
export function cancelInvoice(invoiceId: string) {
  return call<unknown>(`/invoice/${encodeURIComponent(invoiceId)}`, undefined, "DELETE");
}

/** e-barimt (VAT receipt) through QPay, enabled with QPAY_EBARIMT=true. */
export const ebarimtEnabled = () => process.env.QPAY_EBARIMT === "true";

/**
 * POST /v2/ebarimt_v3/create for a paid payment. Receiver type CITIZEN: an anonymous citizen receipt
 * unless a phone / register number is given. ⚠️ Confirm the required fields with QPay before enabling.
 */
export function createEbarimt(paymentId: string, receiver?: string) {
  return call<Record<string, unknown>>("/ebarimt_v3/create", {
    payment_id: paymentId,
    ebarimt_receiver_type: "CITIZEN",
    ...(receiver ? { ebarimt_receiver: receiver } : {}),
  });
}

export interface QpayInvoice {
  invoice_id: string;
  qr_text: string;
  qr_image: string; // base64 PNG
  qPay_shortUrl?: string;
  urls?: { name: string; description: string; logo: string; link: string }[];
}

export function createInvoice(p: { senderInvoiceNo: string; receiverCode: string; description: string; amount: number; callbackUrl: string }) {
  return call<QpayInvoice>("/invoice", {
    invoice_code: INVOICE_CODE,
    sender_invoice_no: p.senderInvoiceNo,
    invoice_receiver_code: p.receiverCode,
    invoice_description: p.description,
    amount: p.amount,
    callback_url: p.callbackUrl,
  });
}

export interface QpayPaymentRow {
  payment_id: string;
  payment_status: string; // "PAID" | "FAILED" | "REFUNDED" | …
  payment_amount: string | number;
  payment_date?: string;
  payment_currency?: string;
  payment_wallet?: string;
  transaction_type?: string;
}

/** Asks QPay (not the browser, not the callback) whether an invoice has been paid. */
export async function checkInvoice(invoiceId: string) {
  const r = await call<{ count: number; paid_amount?: number; rows?: QpayPaymentRow[] }>("/payment/check", {
    object_type: "INVOICE",
    object_id: invoiceId,
    offset: { page_number: 1, page_limit: 100 },
  });
  const paid = (r.rows ?? []).filter((x) => x.payment_status === "PAID");
  const total = paid.reduce((s, x) => s + Number(x.payment_amount || 0), 0);
  return { paid, total, rows: r.rows ?? [] };
}
