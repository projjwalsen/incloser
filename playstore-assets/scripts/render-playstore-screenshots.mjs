#!/usr/bin/env node
/**
 * Renders Play Store phone screenshots from HTML mockups (1080×1920 JPEG).
 * Uses real InCloser assets from ../../../assets/images.
 */
import { chromium } from "playwright";
import { createServer } from "http";
import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { mkdir } from "fs/promises";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const MOCKUPS = path.join(ROOT, "playstore-assets/mockups");
const OUT_DIR = path.join(ROOT, "playstore-assets/phone-screenshots");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const SCREENS = [
  { html: "welcome.html", out: "01-welcome-1920.jpg" },
  { html: "home-voice.html", out: "02-home-connect-1920.jpg" },
  { html: "video-call.html", out: "03-video-call-1920.jpg" },
  { html: "chat-active.html", out: "04-chat-1920.jpg" },
  { html: "profile.html", out: "05-create-profile-1920.jpg" },
];

function createStaticServer() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
        const rel = urlPath === "/" ? "/welcome.html" : urlPath;
        const filePath = path.normalize(path.join(ROOT, rel.replace(/^\//, "")));
        if (!filePath.startsWith(ROOT)) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
        const data = await readFile(filePath);
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const { server, port } = await createStaticServer();
  const base = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1,
  });

  for (const { html, out } of SCREENS) {
    const page = await context.newPage();
    const mockupPath = path.join(MOCKUPS, html);
    const url = `${base}/playstore-assets/mockups/${html}`;
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const outPath = path.join(OUT_DIR, out);
    await page.screenshot({
      path: outPath,
      type: "jpeg",
      quality: 92,
      fullPage: false,
    });
    console.log("Wrote", outPath);
    await page.close();
  }

  // Feature graphic 1024×500
  const fgPage = await context.newPage();
  await fgPage.setViewportSize({ width: 1024, height: 500 });
  await fgPage.goto(`${base}/playstore-assets/mockups/feature-graphic.html`, {
    waitUntil: "networkidle",
  });
  await fgPage.waitForTimeout(300);
  const fgPath = path.join(ROOT, "playstore-assets/feature-graphic-1024x500.jpg");
  await fgPage.screenshot({ path: fgPath, type: "jpeg", quality: 92 });
  console.log("Wrote", fgPath);
  await fgPage.close();

  await browser.close();
  server.close();
  console.log("Done.", SCREENS.length, "screenshots in", OUT_DIR);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
