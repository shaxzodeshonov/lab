/**
 * Renders the still image used on the index and in the share card.
 *
 *   npm run preview -- desk-weather-station
 *
 * Starts the dev server on its own port, opens the project page and saves the
 * first view of the model to public/previews/<slug>.png. Needs Chrome; set
 * CHROME_PATH if it is not installed in the usual place.
 */
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const PORT = 4310;
const SIZE = { width: 1600, height: 1000 };

const slug = process.argv[2];
if (!slug) {
  console.error("Usage: npm run preview -- <slug>");
  process.exit(1);
}

const url = `http://localhost:${PORT}/${slug}`;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(PORT)], {
  stdio: ["ignore", "ignore", "inherit"],
});

async function waitForPage() {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) {
      throw new Error("The dev server stopped. If `npm run dev` is running, stop it first.");
    }
    const response = await fetch(url).catch(() => null);
    if (response?.ok) return;
    if (response?.status === 404) throw new Error(`No project with the slug "${slug}".`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("The dev server did not answer.");
}

let browser;
try {
  await waitForPage();
  const executablePath = process.env.CHROME_PATH;
  browser = await chromium.launch({
    ...(executablePath ? { executablePath } : { channel: "chrome" }),
    // Lets Chrome draw WebGL in software on machines without a graphics card.
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: SIZE, reducedMotion: "reduce" });
  await page.goto(url);
  // The model fills the window, without the page around it.
  await page.addStyleTag({
    content: `
      [data-stage] { position: fixed !important; inset: 0 !important; height: 100vh !important; z-index: 9999 !important; border: 0 !important; }
      [data-stage-controls], nextjs-portal { display: none !important; }
    `,
  });
  await page.waitForSelector("[data-stage-ready]", { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await mkdir("public/previews", { recursive: true });
  const path = `public/previews/${slug}.png`;
  await page.screenshot({ path });
  console.log(`Saved ${path}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
}
