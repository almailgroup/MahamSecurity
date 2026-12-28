/**
 * Starts the practice server (mock/) and the Next.js app against it, for `npm run dev:mock`,
 * `npm run e2e` and `npm run screenshots`. Settings come from .env.mock (FAKE test values).
 */
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadMockEnv } from "../../mock/lib/env.mjs";
import { startMock } from "../../mock/index.mjs";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

export async function waitForUrl(url, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`${url} did not answer in time: ${lastError?.message ?? "no answer"}`);
}

/** The app's settings for a practice server on `mockPort` (its Socket.IO answers on the same port). */
export function appEnvFor(mockPort) {
  const mockEnv = loadMockEnv();
  const settings = Object.fromEntries(Object.entries(mockEnv).filter(([key]) => key.startsWith("MAHAM_")));
  return {
    ...settings,
    MAHAM_API_BASE_URL: `http://127.0.0.1:${mockPort}`,
    MAHAM_IMAGE_BASE_URL: `http://127.0.0.1:${mockPort}/__s3`,
    MAHAM_SOCKET_URL: `http://127.0.0.1:${mockPort}`,
  };
}

/** The practice server in this process. `port: 0` picks a free one. */
export async function startPracticeServer({ port = 0, quiet = true, accessTtl } = {}) {
  if (accessTtl) process.env.MOCK_ACCESS_TTL = String(accessTtl);
  const mock = await startMock({ port, quiet });
  const url = `http://127.0.0.1:${mock.port}`;
  return {
    ...mock,
    url,
    reset: () => fetch(`${url}/__mock/reset`, { method: "POST" }).then((response) => response.json()),
    stats: () => fetch(`${url}/__mock/stats`).then((response) => response.json()),
    stop: () => new Promise((resolve) => mock.server.close(() => resolve())),
  };
}

/** `next start` (the last build) or `next dev`, with the practice server's settings (and `env` on top). */
export async function startApp({ mode = "start", mockPort, port, quiet = false, env = {} }) {
  const appPort = port ?? (await freePort());
  const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
  // Tests bind to 127.0.0.1 only; `next dev` keeps its default so http://localhost works everywhere.
  const host = mode === "start" ? ["-H", "127.0.0.1"] : [];
  const child = spawn(process.execPath, [nextBin, mode, "-p", String(appPort), ...host], {
    cwd: root,
    env: { ...process.env, ...appEnvFor(mockPort), ...env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", quiet ? "ignore" : "inherit", "inherit"],
  });
  let stopping = false;
  child.once("exit", (code) => {
    if (!stopping && code !== null && code !== 0) console.error(`next ${mode} exited with code ${code}`);
  });
  // `localhost` (not 127.0.0.1) so the browser treats the page as secure and keeps Secure cookies.
  const baseUrl = `http://localhost:${appPort}`;
  return {
    baseUrl,
    child,
    ready: () => waitForUrl(`http://127.0.0.1:${appPort}/en/login`),
    stop: () => {
      stopping = true;
      child.kill("SIGTERM");
    },
  };
}
