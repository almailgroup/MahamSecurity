#!/usr/bin/env node
/**
 * Takes PNG screenshots of the Admin panel into admin/screenshots/ (git-ignored).
 *
 *   npm run build && npm run screenshots          # starts `next start` itself on a free port
 *   BASE_URL=http://localhost:3000 npm run screenshots   # or uses a server that is already running
 *
 * It builds nothing: run `npm run build` first when it starts the server itself.
 * Uses Playwright's Chromium (in CI: `npx playwright install --with-deps chromium`).
 */
import { spawn } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "screenshots");

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const smallPhone = { width: 360, height: 780 };

/** Each shot: file name, path, viewport, and optional steps before the picture. */
const shots = [
  { name: "01-login-en", url: "/en/login", viewport: desktop },
  { name: "02-login-ar", url: "/ar/login", viewport: desktop },
  { name: "03-dashboard-en-desktop", url: "/en/dashboard", viewport: desktop },
  { name: "04-dashboard-ar-desktop", url: "/ar/dashboard", viewport: desktop },
  { name: "05-dashboard-en-phone", url: "/en/dashboard", viewport: phone, mobile: true },
  {
    name: "06-dashboard-en-phone-menu-open",
    url: "/en/dashboard",
    viewport: phone,
    mobile: true,
    async before(page) {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await page.locator("dialog.drawer[open]").waitFor();
    },
  },
  { name: "07-design-en-desktop-full", url: "/en/design", viewport: desktop, fullPage: true },
  { name: "08-not-found-en", url: "/en/this-page-does-not-exist", viewport: desktop, expectStatus: 404 },
  // Extra: the design page on a small phone, to check that button rows stack and nothing is cut.
  { name: "09-design-en-phone-360-full", url: "/en/design", viewport: smallPhone, mobile: true, fullPage: true },
  { name: "10-design-ar-desktop-full", url: "/ar/design", viewport: desktop, fullPage: true },
];

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/en/login`, { redirect: "manual" });
      if (response.status < 500) return;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The server at ${baseUrl} did not start in time: ${lastError?.message ?? "no answer"}`);
}

async function startServer() {
  const port = await freePort();
  const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: root,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "inherit", "inherit"],
  });
  let stopping = false;
  child.once("exit", (code) => {
    if (!stopping && code !== null && code !== 0) console.error(`next start exited with code ${code}`);
  });
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    stop: () => {
      stopping = true;
      child.kill("SIGTERM");
    },
  };
}

async function main() {
  const external = process.env.BASE_URL?.replace(/\/$/, "");
  const server = external ? { baseUrl: external, stop: () => {} } : await startServer();
  let browser;
  try {
    await waitForServer(server.baseUrl);
    await rm(outDir, { recursive: true, force: true });
    await mkdir(outDir, { recursive: true });

    browser = await chromium.launch();
    const failures = [];
    for (const shot of shots) {
      const context = await browser.newContext({
        viewport: shot.viewport,
        deviceScaleFactor: 1,
        isMobile: Boolean(shot.mobile),
        hasTouch: Boolean(shot.mobile),
        colorScheme: "light",
        reducedMotion: "reduce",
        locale: shot.url.startsWith("/ar") ? "ar-KW" : "en-GB",
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      const response = await page.goto(`${server.baseUrl}${shot.url}`, { waitUntil: "networkidle" });
      const status = response?.status() ?? 0;
      const expected = shot.expectStatus ?? 200;
      if (status !== expected) failures.push(`${shot.name}: HTTP ${status}, expected ${expected}`);
      await page.evaluate(() => document.fonts.ready);
      if (shot.before) await shot.before(page);
      const file = path.join(outDir, `${shot.name}.png`);
      await page.screenshot({ path: file, fullPage: Boolean(shot.fullPage) });
      if (pageErrors.length > 0) failures.push(`${shot.name}: ${pageErrors.join("; ")}`);
      console.log(`saved ${path.relative(root, file)}`);
      await context.close();
    }
    if (failures.length > 0) {
      console.error(`\nProblems:\n- ${failures.join("\n- ")}`);
      process.exitCode = 1;
    }
  } finally {
    await browser?.close();
    server.stop();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
