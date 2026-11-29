// Share links carry only computed numbers in the URL hash (never sent to the server, never the photo).
import { SEASONS, SeasonId } from "./palettes";

export interface SharedResult {
  season: SeasonId;
  runnerUp: SeasonId;
  skinHex: string;
  undertone: string;
  depthLabel: string;
}

export function encodeShare(r: SharedResult): string {
  const json = JSON.stringify([r.season, r.runnerUp, r.skinHex, r.undertone, r.depthLabel]);
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${location.origin}${location.pathname}#r=${b64}`;
}

export function decodeShare(hash: string): SharedResult | null {
  const m = hash.match(/r=([\w-]+)/);
  if (!m) return null;
  try {
    const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const [season, runnerUp, skinHex, undertone, depthLabel] = JSON.parse(new TextDecoder().decode(bytes));
    if (!(season in SEASONS) || !(runnerUp in SEASONS) || !/^#[0-9A-F]{6}$/i.test(skinHex)) return null;
    return { season, runnerUp, skinHex, undertone: String(undertone).slice(0, 20), depthLabel: String(depthLabel).slice(0, 30) };
  } catch {
    return null;
  }
}
