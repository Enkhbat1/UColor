// Prints the book HTML to a PDF with headless Chromium.
// - Vercel / Linux serverless: @sparticuz/chromium ships a compatible Chromium build.
// - Local dev (Windows/macOS): uses the installed Chrome or Edge (or CHROME_PATH).
import fs from "node:fs";
import type { Browser } from "puppeteer-core";

const LOCAL = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean) as string[];

let shared: Promise<Browser> | null = null;

async function launch(): Promise<Browser> {
  const puppeteer = (await import("puppeteer-core")).default;
  const local = process.env.VERCEL ? undefined : LOCAL.find((p) => fs.existsSync(p));
  if (local) return puppeteer.launch({ executablePath: local, headless: true, args: ["--no-sandbox"] });
  const chromium = (await import("@sparticuz/chromium")).default;
  return puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
}

async function browser() {
  if (shared) {
    const b = await shared.catch(() => null);
    if (b?.connected) return b;
  }
  shared = launch();
  return shared;
}

export async function htmlToPdf(html: string): Promise<Buffer> {
  const b = await browser();
  const page = await b.newPage();
  try {
    // No network needed: fonts and images are inlined. Block everything else just in case.
    await page.setRequestInterception(true);
    page.on("request", (r) => (r.url().startsWith("data:") ? r.continue() : r.abort()));
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
    return Buffer.from(pdf);
  } finally {
    await page.close().catch(() => {});
  }
}
