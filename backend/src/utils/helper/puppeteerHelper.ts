import fs from "fs";
import os from "os";
import path from "path";
import puppeteer, { type Browser, type LaunchOptions } from "puppeteer";

// --disable-dev-shm-usage: containers often have a tiny /dev/shm, which makes large PDFs crash Chromium.
const DEFAULT_ARGS = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"];

function candidateChromePaths(): string[] {
  const platform = os.platform();
  if (platform === "win32") {
    return [
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      path.join(os.homedir(), "AppData", "Local", "Google", "Chrome", "Application", "chrome.exe"),
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    ];
  }

  if (platform === "darwin") {
    return [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ];
  }

  return [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
    "/snap/bin/chromium",
  ];
}

export function resolveChromeExecutablePath(): string | undefined {
  for (const candidate of candidateChromePaths()) {
    try {
      if (candidate && fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // ignore inaccessible paths
    }
  }
  return undefined;
}

export async function launchPuppeteerBrowser(
  options: LaunchOptions = {}
): Promise<Browser> {
  const executablePath = options.executablePath || resolveChromeExecutablePath();
  return puppeteer.launch({
    headless: true,
    args: DEFAULT_ARGS,
    ...options,
    ...(executablePath ? { executablePath } : {}),
  });
}
