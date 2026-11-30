// Server-only: the personal color book as a PDF buffer.
import { SeasonId } from "../palettes";
import { bookFor } from "./generate";
import { bookHtml } from "./html";
import { htmlToPdf } from "./render";

/** Today's date in Mongolia, e.g. "2026.11.30". */
export function todayMn() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return p.replace(/-/g, ".");
}

/** Download-safe file name, e.g. "UColor - Намрын зөөлөн.pdf". */
export const bookFileName = (season: SeasonId) => `UColor - ${bookFor(season).title}.pdf`;

// Books without a name are identical for everyone on a given day, so keep a few in memory.
const cache = new Map<string, Buffer>();

export async function bookPdf(season: SeasonId, name?: string): Promise<Buffer> {
  const date = todayMn();
  const key = name ? null : `${season}|${date}`;
  if (key && cache.has(key)) return cache.get(key)!;
  const pdf = await htmlToPdf(bookHtml(bookFor(season), { name: name?.slice(0, 60), date }));
  if (key) {
    if (cache.size > 24) cache.delete(cache.keys().next().value!);
    cache.set(key, pdf);
  }
  return pdf;
}
