// Sends email through Resend (server-only).
const RESEND_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM ?? "UColor <onboarding@resend.dev>";

// Replies to automatic emails go to the support inbox (e.g. a Gmail address), not the no-reply sender.
export const REPLY_TO = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || undefined;

export const mailConfigured = () => Boolean(RESEND_KEY);

export async function sendMail(m: { to: string; subject: string; html: string; text: string; attachments?: { filename: string; content: string }[]; replyTo?: string }) {
  if (!RESEND_KEY) throw new Error("Email not configured");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text, attachments: m.attachments, reply_to: m.replyTo ?? REPLY_TO }),
  });
  if (!res.ok) throw new Error(`resend ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
  return ((await res.json().catch(() => ({}))) as { id?: string }).id;
}
