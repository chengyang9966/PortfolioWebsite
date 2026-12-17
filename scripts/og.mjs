// Captures the link-preview images (1200×630) from the built site. Run after `pnpm build`:
//   pnpm og  -> src/app/opengraph-image.png (home hero) and src/app/cv/opengraph-image.png (CV)
// Then rebuild so the new images are picked up.
import { spawn } from "node:child_process";
import puppeteer from "puppeteer-core";

const PORT = 4320;
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const server = spawn("pnpm", ["exec", "next", "start", "-p", String(PORT)], { stdio: "ignore" });

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://localhost:${PORT}/`)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server did not start; run `pnpm build` first.");
}

async function capture(browser, path, out, prepare) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  // Skip the preloader and intro motion so the capture is the settled page.
  await page.evaluateOnNewDocument(() => sessionStorage.setItem("cy-seen", "1"));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(`http://localhost:${PORT}${path}`, { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);
  if (prepare) await page.evaluate(prepare);
  await new Promise((r) => setTimeout(r, 800));
  await page.screenshot({ path: out, type: "png" });
  await page.close();
  console.log(`og: wrote ${out}`);
}

try {
  await waitForServer();
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  await capture(browser, "/", "src/app/opengraph-image.png", () => {
    // The hero only, as in the original card: hide the fixed header and the skills marquee.
    document.querySelector("header")?.style.setProperty("visibility", "hidden");
  });
  await capture(browser, "/cv", "src/app/cv/opengraph-image.png", () => {
    document.querySelector(".cv-toolbar")?.remove();
    document.querySelector(".cv-page").style.paddingTop = "48px";
  });
  await browser.close();
} finally {
  server.kill();
}
