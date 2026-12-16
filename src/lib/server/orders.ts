// Orders for the paid PDF color book (server-only).
// The only thing that marks an order paid is QPay's own /payment/check answer — never the browser,
// never the callback request by itself. Every step is written to order_events as an audit trail.
import { randomBytes } from "node:crypto";
import { rest } from "./db";
import { cancelInvoice, checkInvoice, createEbarimt, createInvoice, ebarimtEnabled, QpayInvoice } from "./qpay";
import { sendMail } from "./mail";
import { receiptEmail } from "../emailTemplate";
import { bookPdf, bookFileName } from "../book/pdf";
import type { SeasonId } from "../palettes";
import { BOOK_PRICE, BUSINESS, mnt } from "../business";

export interface Order {
  id: string;
  order_no: string;
  user_id: string | null;
  email: string;
  customer_name: string | null;
  product: string;
  season: SeasonId;
  amount: number;
  currency: string;
  status: "pending" | "paid" | "refunded" | "expired" | "failed";
  qpay_invoice_id: string | null;
  invoice: Pick<QpayInvoice, "qr_text" | "qr_image" | "qPay_shortUrl" | "urls"> | null;
  qpay_payment_id: string | null;
  paid_amount: number | null;
  paid_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

const enc = encodeURIComponent;
/** Public HTTPS address of the site (needed for QPay's callback and links in emails). */
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/$/, "");
const now = () => new Date().toISOString();

export async function logEvent(orderId: string, type: string, detail?: Record<string, unknown>) {
  try { await rest("order_events", { method: "POST", body: { order_id: orderId, type, detail: detail ?? null } }); }
  catch (e) { console.error("order_events", e); }
}

export async function getOrder(id: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await rest<Order[]>(`orders?id=eq.${enc(id)}&select=*`);
  return rows[0] ?? null;
}

/** Latest paid order this user has for this season, if any. */
export async function paidOrderFor(userId: string, season: SeasonId): Promise<Order | null> {
  const rows = await rest<Order[]>(`orders?user_id=eq.${enc(userId)}&season=eq.${enc(season)}&status=eq.paid&order=paid_at.desc&limit=1&select=*`);
  return rows[0] ?? null;
}

/** Has this user paid at all? One payment unlocks every season's result and book. */
export async function hasPaid(userId: string): Promise<boolean> {
  const rows = await rest<Order[]>(`orders?user_id=eq.${enc(userId)}&status=eq.paid&limit=1&select=id`);
  return rows.length > 0;
}

function newOrderNo() {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).replace(/-/g, "");
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const tail = Array.from(randomBytes(5), (b) => abc[b % abc.length]).join("");
  return `UC-${d}-${tail}`;
}

/**
 * Returns the order to pay for this user + season:
 * - already paid → that order (no new invoice, so nobody pays twice);
 * - an open invoice at today's price → the same one again (also prevents double payment);
 * - otherwise a new order with a new QPay invoice.
 */
export async function openOrder(user: { id: string; email: string; name?: string }, season: SeasonId, siteUrl: string): Promise<Order> {
  const paid = await paidOrderFor(user.id, season);
  if (paid) return paid;

  // Any open invoice of this user is reused whatever the season was: if it were matched by season, whether the
  // same order came back would tell the buyer which results share a season before they pay.
  const pending = await rest<Order[]>(`orders?user_id=eq.${enc(user.id)}&status=eq.pending&order=created_at.desc&limit=1&select=*`);
  if (pending[0]) {
    // It may have been paid while the user was away.
    const synced = await syncPayment(pending[0]);
    if (synced.status === "paid") return synced;
    const fresh = Date.now() - new Date(synced.created_at).getTime() < 24 * 3600_000;
    if (synced.amount === BOOK_PRICE && synced.invoice && fresh) {
      // Same open invoice, but the book it delivers must match the result just computed. Always the same work,
      // whether or not the season changed, so the response doesn't reveal it.
      const [moved] = await rest<Order[]>(`orders?id=eq.${synced.id}&status=eq.pending`, { method: "PATCH", prefer: "return=representation", body: { season, updated_at: now() } });
      await logEvent(synced.id, "season_set", { from: synced.season, to: season });
      if (moved) return moved;
      return (await getOrder(synced.id)) ?? synced;
    }
    await rest(`orders?id=eq.${synced.id}&status=eq.pending`, { method: "PATCH", body: { status: "expired", updated_at: now() } });
    await logEvent(synced.id, "expired", { reason: fresh ? "replaced (price changed or no invoice)" : "older than 24h" });
    // Cancel the old QR at QPay so nobody pays twice. If it fails, a late payment is still delivered (syncPayment).
    if (synced.qpay_invoice_id) {
      await cancelInvoice(synced.qpay_invoice_id)
        .then(() => logEvent(synced.id, "invoice_cancelled", { invoice_id: synced.qpay_invoice_id }))
        .catch((e) => logEvent(synced.id, "invoice_cancel_failed", { error: String((e as Error).message).slice(0, 300) }));
    }
  }

  const [order] = await rest<Order[]>("orders", {
    method: "POST",
    prefer: "return=representation",
    body: { order_no: newOrderNo(), user_id: user.id, email: user.email, customer_name: user.name ?? null, season, amount: BOOK_PRICE },
  });
  await logEvent(order.id, "created", { amount: order.amount, season });

  try {
    const inv = await createInvoice({
      senderInvoiceNo: order.order_no,
      receiverCode: "terminal",
      description: `UColor өнгөний ном (${order.order_no})`,
      amount: order.amount,
      callbackUrl: `${siteUrl}/api/pay/callback?order=${order.id}`,
    });
    const invoice = { qr_text: inv.qr_text, qr_image: inv.qr_image, qPay_shortUrl: inv.qPay_shortUrl, urls: inv.urls };
    const [updated] = await rest<Order[]>(`orders?id=eq.${order.id}`, {
      method: "PATCH",
      prefer: "return=representation",
      body: { qpay_invoice_id: inv.invoice_id, invoice, updated_at: now() },
    });
    await logEvent(order.id, "invoice", { invoice_id: inv.invoice_id });
    return updated;
  } catch (e) {
    await rest(`orders?id=eq.${order.id}`, { method: "PATCH", body: { status: "failed", updated_at: now() } });
    await logEvent(order.id, "invoice_failed", { error: String((e as Error).message).slice(0, 300) });
    throw e;
  }
}

const underpaidLogged = new Set<string>();

/**
 * Asks QPay about an open order and, if it is fully paid, marks it paid (once) and delivers it.
 * "expired" orders are checked too: if someone pays an old QR code, they must still get the book.
 */
export async function syncPayment(order: Order): Promise<Order> {
  if ((order.status !== "pending" && order.status !== "expired") || !order.qpay_invoice_id) return order;
  const { paid, total } = await checkInvoice(order.qpay_invoice_id);
  if (!paid.length) return order;

  if (total < order.amount) {
    if (!underpaidLogged.has(order.id)) { underpaidLogged.add(order.id); await logEvent(order.id, "underpaid", { total, expected: order.amount }); }
    return order;
  }

  // Conditional update: only the first caller (callback or status poll) wins and delivers.
  const rows = await rest<Order[]>(`orders?id=eq.${order.id}&status=in.(pending,expired)`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { status: "paid", paid_amount: total, paid_at: now(), qpay_payment_id: paid.map((p) => p.payment_id).join(","), updated_at: now() },
  });
  if (!rows[0]) return (await getOrder(order.id)) ?? order;
  const done = rows[0];
  await logEvent(done.id, "paid", { total, payments: paid.map((p) => ({ id: p.payment_id, amount: p.payment_amount, date: p.payment_date, wallet: p.payment_wallet })) });
  if (paid.length > 1 || total > done.amount) {
    // Double / over-payment: flag it so it can be refunded (QPay can claw this back otherwise).
    await logEvent(done.id, "overpaid", { total, expected: done.amount, count: paid.length });
  }
  if (order.status === "expired") {
    // An old invoice was paid. If this user already owns this book, it is a duplicate purchase → refund.
    const others = done.user_id ? await rest<Order[]>(`orders?user_id=eq.${done.user_id}&season=eq.${done.season}&status=eq.paid&id=neq.${done.id}&select=id&limit=1`) : [];
    await logEvent(done.id, others.length ? "overpaid" : "paid_late", { reason: others.length ? "duplicate purchase of the same book" : "expired invoice was paid" });
  }
  if (ebarimtEnabled()) {
    // One receipt per QPay payment. Failures are logged so the receipt can be issued by hand.
    for (const p of paid) {
      await createEbarimt(p.payment_id)
        .then((r) => logEvent(done.id, "ebarimt", { payment_id: p.payment_id, response: r }))
        .catch((e) => logEvent(done.id, "ebarimt_failed", { payment_id: p.payment_id, error: String((e as Error).message).slice(0, 300) }));
    }
  }
  await deliverByEmail(done);
  return (await getOrder(done.id)) ?? done;
}

/** Emails the receipt and the PDF. Logged as delivery proof; failures are logged, not thrown. */
export async function deliverByEmail(o: Order) {
  try {
    const pdf = await bookPdf(o.season, o.customer_name ?? undefined);
    const site = siteUrl();
    const paidAt = new Intl.DateTimeFormat("mn-MN", { timeZone: "Asia/Ulaanbaatar", dateStyle: "medium", timeStyle: "short" }).format(new Date(o.paid_at ?? Date.now()));
    const mail = receiptEmail({
      orderNo: o.order_no, season: o.season, amount: mnt(o.paid_amount ?? o.amount), paidAt, email: o.email,
      merchant: BUSINESS.brand, supportEmail: BUSINESS.email, supportPhone: BUSINESS.phone, siteUrl: site,
    });
    const id = await sendMail({ to: o.email, ...mail, attachments: [{ filename: bookFileName(o.season), content: pdf.toString("base64") }] });
    await logEvent(o.id, "emailed", { to: o.email, resend_id: id ?? null, bytes: pdf.length });
    await markDelivered(o.id);
  } catch (e) {
    console.error("deliver", e);
    await logEvent(o.id, "email_failed", { error: String((e as Error).message).slice(0, 300) });
  }
}

export async function markDelivered(orderId: string) {
  await rest(`orders?id=eq.${orderId}&delivered_at=is.null`, { method: "PATCH", body: { delivered_at: now(), updated_at: now() } });
}

/** What the browser is allowed to see about an order. The season (the color type) is shown only once it is paid. */
export function publicOrder(o: Order) {
  return {
    id: o.id, orderNo: o.order_no, season: o.status === "paid" ? o.season : null, amount: o.amount, status: o.status,
    paidAt: o.paid_at, deliveredAt: o.delivered_at, createdAt: o.created_at,
    invoice: o.status === "pending" && o.invoice
      ? { qrImage: o.invoice.qr_image, qrText: o.invoice.qr_text, shortUrl: o.invoice.qPay_shortUrl ?? null, banks: (o.invoice.urls ?? []).map((u) => ({ name: u.name, logo: u.logo, link: u.link })) }
      : null,
  };
}
export type PublicOrder = ReturnType<typeof publicOrder>;
