#!/usr/bin/env node
/**
 * Takes PNG screenshots of the Admin panel into admin/screenshots/ (git-ignored).
 *
 *   npm run build && npm run screenshots     # starts the practice server and `next start` itself
 *   npm run screenshots -- profile           # only shots whose name contains "profile"
 *   BASE_URL=http://localhost:3000 npm run screenshots   # a running `npm run dev:mock` instead
 *
 * The shots are listed per area in scripts/screens/<area>.mjs (loaded automatically). A shot with
 * `signIn: "<account>"` signs in through the real sign-in page first (accounts: lib/accounts.mjs).
 * Uses Playwright's Chromium (in CI: `npx playwright install --with-deps chromium`).
 */
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { accounts, signIn } from "./lib/accounts.mjs";
import { root, startApp, startPracticeServer, waitForUrl } from "./lib/stack.mjs";

const outDir = path.join(root, "screenshots");
export const viewports = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844, mobile: true },
  smallPhone: { width: 360, height: 780, mobile: true },
};

async function loadShots() {
  const folder = path.join(root, "scripts", "screens");
  const files = (await readdir(folder)).filter((name) => name.endsWith(".mjs")).sort();
  const shots = [];
  for (const file of files) {
    const loaded = await import(pathToFileURL(path.join(folder, file)).href);
    shots.push(...loaded.default);
  }
  const names = new Set();
  for (const shot of shots) {
    if (names.has(shot.name)) throw new Error(`Two screenshots are called ${shot.name}`);
    names.add(shot.name);
  }
  return shots;
}

async function main() {
  const filter = process.argv[2];
  const external = process.env.BASE_URL?.replace(/\/$/, "");
  const mock = external ? null : await startPracticeServer();
  const app = external ? { baseUrl: external, ready: () => waitForUrl(`${external}/en/login`), stop: () => {} } : await startApp({ mockPort: mock.port, quiet: true });
  let browser;
  try {
    await app.ready();
    const shots = (await loadShots()).filter((shot) => !filter || shot.name.includes(filter));
    if (!filter) await rm(outDir, { recursive: true, force: true });
    await mkdir(outDir, { recursive: true });

    browser = await chromium.launch();
    const failures = [];
    for (const shot of shots) {
      await mock?.reset();
      const viewport = viewports[shot.viewport] ?? shot.viewport;
      const locale = shot.url.startsWith("/ar") ? "ar" : "en";
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        isMobile: Boolean(viewport.mobile),
        hasTouch: Boolean(viewport.mobile),
        colorScheme: shot.colorScheme ?? "light",
        reducedMotion: "reduce",
        locale: locale === "ar" ? "ar-KW" : "en-GB",
      });
      context.setDefaultTimeout(20_000);
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      try {
        if (shot.signIn) await signIn(page, app.baseUrl, accounts[shot.signIn], { locale });
        const response = await page.goto(`${app.baseUrl}${shot.url}`, { waitUntil: "networkidle" });
        const status = response?.status() ?? 0;
        const expected = shot.expectStatus ?? 200;
        if (status !== expected) failures.push(`${shot.name}: HTTP ${status}, expected ${expected}`);
        await page.evaluate(() => document.fonts.ready);
        if (shot.before) await shot.before(page, { baseUrl: app.baseUrl, accounts, mockUrl: mock?.url });
        // Let transitions and the success/focus states settle.
        await page.waitForTimeout(150);
        const file = path.join(outDir, `${shot.name}.png`);
        await page.screenshot({ path: file, fullPage: Boolean(shot.fullPage) });
        console.log(`saved ${path.relative(root, file)}`);
      } catch (error) {
        failures.push(`${shot.name}: ${String(error?.message ?? error).split("\n")[0]}`);
      }
      if (pageErrors.length > 0) failures.push(`${shot.name}: ${pageErrors.join("; ")}`);
      await context.close();
    }
    if (failures.length > 0) {
      console.error(`\nProblems:\n- ${failures.join("\n- ")}`);
      process.exitCode = 1;
    }
  } finally {
    await browser?.close();
    app.stop();
    await mock?.stop();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
