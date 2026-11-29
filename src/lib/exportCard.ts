// Pocket palette card as PNG. Draws only colors and text — never the user's photo.
import { SEASONS, METALS, SeasonId } from "./palettes";
import { colorName, textOn } from "./color";

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export async function exportPaletteCard(seasonId: SeasonId, skinHex: string, undertone: string): Promise<void> {
  const s = SEASONS[seasonId];
  const W = 1080, PAD = 64, COLS = 6, GAP = 16;
  const sw = (W - PAD * 2 - GAP * (COLS - 1)) / COLS, sh = sw * 0.92;
  const rowsN = Math.ceil(s.neutrals.length / COLS), rowsA = Math.ceil(s.accents.length / COLS), rowsX = Math.ceil(s.avoid.length / COLS);
  const H = PAD + 210 + (rowsN + rowsA + rowsX) * (sh + GAP) + 3 * 64 + 120 + PAD;

  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#FDF6F8"; ctx.fillRect(0, 0, W, H);

  let y = PAD;
  const logo = await loadImage("/logo.webp").catch(() => null);
  if (logo) ctx.drawImage(logo, PAD, y - 6, (44 * logo.width) / logo.height, 44);
  else { ctx.fillStyle = "#C2456E"; ctx.font = `600 26px ${FONT}`; ctx.fillText("UColor", PAD, y + 26); }
  ctx.fillStyle = "#3B1D2A"; ctx.font = `700 64px ${FONT}`; ctx.fillText(s.name, PAD, y + 112);
  ctx.fillStyle = "#555"; ctx.font = `400 28px ${FONT}`;
  ctx.fillText(`Суурь өнгө: ${undertone}   ·   Арьс: ${skinHex}`, PAD, y + 158);
  ctx.fillStyle = skinHex; roundRect(ctx, W - PAD - 110, y + 40, 110, 110, 55); ctx.fill();
  y += 210;

  const section = (title: string, colors: string[]) => {
    ctx.fillStyle = "#1A1A1A"; ctx.font = `600 30px ${FONT}`; ctx.fillText(title, PAD, y + 40); y += 64;
    colors.forEach((hex, i) => {
      const cx = PAD + (i % COLS) * (sw + GAP), cy = y + Math.floor(i / COLS) * (sh + GAP);
      ctx.fillStyle = hex; roundRect(ctx, cx, cy, sw, sh, 14); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.08)"; ctx.lineWidth = 2; ctx.stroke();
      const t = textOn(hex);
      ctx.fillStyle = t.color; ctx.font = `600 18px ${FONT}`;
      ctx.fillText(hex, cx + 12, cy + sh - 14);
      ctx.font = `400 15px ${FONT}`;
      wrap(ctx, colorName(hex), cx + 12, cy + 26, sw - 20);
    });
    y += Math.ceil(colors.length / COLS) * (sh + GAP);
  };
  section("Суурь (саармаг) өнгө", s.neutrals);
  section("Тодотгох өнгө", s.accents);
  section("Зайлсхийх өнгө", s.avoid);

  ctx.fillStyle = "#1A1A1A"; ctx.font = `600 30px ${FONT}`; ctx.fillText("Гоёл чимэглэл", PAD, y + 50);
  ctx.font = `400 28px ${FONT}`; ctx.fillStyle = "#555";
  ctx.fillText(s.metals.map((m) => METALS[m].name).join("  ·  "), PAD + 240, y + 50);

  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `ucolor-${seasonId}.png`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number) {
  const words = text.split(" ");
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += 19; }
    else line = test;
  }
  ctx.fillText(line, x, y);
}
