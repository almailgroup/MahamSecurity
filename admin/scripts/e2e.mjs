#!/usr/bin/env node
/**
 * End-to-end smoke test: the real app (last `npm run build`) against the practice server, in
 * Playwright's Chromium. No internet needed.
 *
 *   npm run build && npm run e2e
 *
 * Access tokens from the practice server last 125 seconds here, so the app renews them (it does so
 * when less than 2 minutes are left) a few seconds after signing in: the refresh test checks that
 * this happens without the person noticing.
 */
import assert from "node:assert/strict";
import { mkdir, readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

import { chromium } from "playwright";

import { accounts, AUTHENTICATOR_CODE, CONTACT_CODE, PASSWORD, signIn } from "./lib/accounts.mjs";
import { root, startApp, startPracticeServer } from "./lib/stack.mjs";

const NEW_PASSWORD = "Secret@456";

const tests = [
  {
    name: "signs in with email and greets the person",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      assert.match(new URL(page.url()).pathname, /^\/en\/dashboard$/);
      await page.getByRole("heading", { name: "Hello, Fahad" }).waitFor();
    },
  },
  {
    name: "shows the server's message for a wrong password",
    async run({ page, base }) {
      await page.goto(`${base}/en/login`);
      await page.getByLabel("Email or mobile number", { exact: true }).fill(accounts.owner.email);
      await page.getByLabel("Password", { exact: true }).fill("Wrong@123");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByText("Password does not match.").waitFor();
      assert.match(new URL(page.url()).pathname, /\/en\/login$/);
    },
  },
  {
    name: "signs in with a mobile number",
    async run({ page, base }) {
      await page.goto(`${base}/en/login`);
      // A Kuwaiti number needs no country code; Kuwait is chosen first.
      await page.getByRole("textbox", { name: "Email or mobile number" }).fill(accounts.owner.mobile);
      await page.getByLabel("Country code").waitFor();
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.waitForURL(/\/en\/dashboard$/);
    },
  },
  {
    name: "signs in with a two-step code",
    async run({ page, base }) {
      await page.goto(`${base}/en/login`);
      await page.getByLabel("Email or mobile number", { exact: true }).fill(accounts.twoStep.email);
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByRole("heading", { name: "Enter your sign-in code" }).waitFor();
      // A wrong code first: the server's message shows and the person stays on the code step.
      await page.getByLabel("6-digit code").fill("000000");
      await page.getByText("Google 2fa otp is invalid.").waitFor();
      await page.getByLabel("6-digit code").fill(AUTHENTICATOR_CODE);
      await page.waitForURL(/\/en\/dashboard$/);
      await page.getByRole("heading", { name: "Hello, Yousef" }).waitFor();
    },
  },
  {
    name: "resets a forgotten password and signs in with the new one",
    async run({ page, base }) {
      await page.goto(`${base}/en/login`);
      await page.getByRole("link", { name: "Forgot password?" }).click();
      await page.waitForURL(/\/en\/forgot-password$/);
      await page.getByLabel("Email or mobile number", { exact: true }).fill(accounts.owner.email);
      await page.getByRole("button", { name: "Send code" }).click();
      await page.waitForURL(/\/en\/forgot-password\/code$/);
      // The reset token stays in an httpOnly cookie, never in the address.
      assert.doesNotMatch(page.url(), /token=/);
      await page.getByLabel("4-digit code").fill(CONTACT_CODE);
      await page.waitForURL(/\/en\/forgot-password\/new-password$/);
      await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
      await page.getByLabel("Type the new password again", { exact: true }).fill(NEW_PASSWORD);
      await page.getByRole("button", { name: "Save new password" }).click();
      await page.waitForURL(/\/en\/login\?reason=reset$/);
      await page.getByText("Your password is changed. Sign in with your new password.").waitFor();
      await signIn(page, base, accounts.owner, { password: NEW_PASSWORD });
      assert.match(new URL(page.url()).pathname, /^\/en\/dashboard$/);
    },
  },
  {
    name: "renews the session without the person noticing",
    async run({ page, base, mock }) {
      await signIn(page, base, accounts.owner);
      const before = (await mock.stats()).refreshes;
      // With 125-second tokens, less than 2 minutes are left after 5 seconds.
      await page.waitForTimeout(6_000);
      await page.goto(`${base}/en/profile`);
      await page.getByRole("heading", { name: "Profile", exact: true }).waitFor();
      assert.match(new URL(page.url()).pathname, /^\/en\/profile$/);
      const after = await mock.stats();
      assert.ok(after.refreshes > before, `expected a refresh, stats: ${JSON.stringify(after)}`);
      assert.equal(after.refreshFailures, 0);
      // The renewed session keeps working for in-page actions too (menu counts via a Server Action).
      await page.waitForTimeout(6_000);
      await page.getByRole("link", { name: "Account delete requests" }).first().click();
      await page.waitForURL(/\/en\/delete-requests/);
      assert.ok((await mock.stats()).refreshes > after.refreshes);
    },
  },
  {
    name: "returns to the page that was asked for after signing in",
    async run({ page, base }) {
      await page.goto(`${base}/en/profile`);
      await page.waitForURL(/\/en\/login\?next=%2Fen%2Fprofile$/);
      await page.getByLabel("Email or mobile number", { exact: true }).fill(accounts.owner.email);
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.waitForURL(/\/en\/profile$/);
    },
  },
  {
    name: "signs out after confirming",
    async run({ page, base, mock }) {
      await signIn(page, base, accounts.owner);
      await page.getByRole("button", { name: /^Account menu/ }).click();
      await page.getByRole("button", { name: "Sign out", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Sign out of Maham Admin?" });
      await dialog.waitFor();
      await dialog.getByRole("button", { name: "Sign out", exact: true }).click();
      await page.waitForURL(/\/en\/login\?reason=signed-out$/);
      await page.getByText("You are signed out.").waitFor();
      assert.equal((await mock.stats()).logouts, 1);
      await page.goto(`${base}/en/dashboard`);
      await page.waitForURL(/\/en\/login/);
    },
  },
  {
    name: "a sub admin sees only allowed menu items and a calm page elsewhere",
    async run({ page, base }) {
      await signIn(page, base, accounts.subAdmin);
      const menu = page.getByRole("navigation", { name: "Main menu" });
      const items = (await menu.getByRole("link").allInnerTexts()).map((text) => text.split("\n")[0].trim());
      assert.deepEqual(items, [
        "Dashboard",
        "Companies",
        "Account delete requests",
        "Chat",
        "Support tickets",
        "Notes",
        "SOS alerts",
      ]);
      await page.goto(`${base}/en/roles`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
      await page.getByRole("link", { name: "Go to Dashboard" }).click();
      await page.waitForURL(/\/en\/dashboard$/);
      await page.goto(`${base}/en/delete-requests?who=sub-admin`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
    },
  },
  {
    name: "turns on two-step sign-in and then asks for the code",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/profile/two-step`);
      await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
      await page.getByRole("img", { name: "QR code to add Maham Security to Google Authenticator" }).waitFor();
      // The code sends itself at the sixth digit.
      await page.getByLabel("6-digit code").fill(AUTHENTICATOR_CODE);
      await page.getByText("Two-step sign-in is on.").first().waitFor();
      await page.context().clearCookies();
      await page.goto(`${base}/en/login`);
      await page.getByLabel("Email or mobile number", { exact: true }).fill(accounts.owner.email);
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByRole("heading", { name: "Enter your sign-in code" }).waitFor();
    },
  },
  {
    name: "changes another person's password, who then signs in with it",
    async run({ page, base }) {
      await signIn(page, base, accounts.twoStep);
      await page.goto(`${base}/en/design`);
      const dialog = page.getByRole("dialog", { name: "Change password for Fatima Al-Kandari" });
      // Right after a full page load the button is drawn before it works; click again, as a person would.
      for (let tries = 0; tries < 20 && !(await dialog.count()); tries++) {
        await page.getByRole("button", { name: "Change password for Fatima Al-Kandari" }).click();
        await dialog.waitFor({ timeout: 500 }).catch(() => undefined);
      }
      await dialog.getByLabel("6-digit code").fill(AUTHENTICATOR_CODE);
      await dialog.getByText("Fatima Al-Kandari will be signed out everywhere").waitFor();
      await dialog.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
      await dialog.getByLabel("Type the new password again", { exact: true }).fill(NEW_PASSWORD);
      await dialog.getByRole("button", { name: "Change password" }).click();
      await page.getByText("The password for Fatima Al-Kandari is changed.").first().waitFor();
      await page.context().clearCookies();
      await signIn(page, base, accounts.fatima, { password: NEW_PASSWORD });
      assert.match(new URL(page.url()).pathname, /^\/en\/dashboard$/);
    },
  },
  {
    name: "explains why an account cannot sign in",
    async run({ page, base }) {
      const cases = [
        [accounts.inactive, "Your account is inactive"],
        [accounts.roleOff, "Your role is inactive."],
        // Sign-in no longer sends a panel type, so the server's own refusals show (see e2e/company-shell.mjs).
        [{ email: "nobody@example.com" }, "User not found."],
      ];
      await page.goto(`${base}/en/login`);
      for (const [account, message] of cases) {
        await page.getByLabel("Email or mobile number", { exact: true }).fill(account.email);
        await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await page.getByText(message, { exact: true }).waitFor();
      }
    },
  },
];

/** More tests per area in scripts/e2e/<area>.mjs (default export: a list like `tests`), loaded automatically. */
async function loadAreaTests() {
  const folder = path.join(root, "scripts", "e2e");
  const files = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith(".mjs")).sort();
  const loaded = [];
  for (const file of files) loaded.push(...(await import(pathToFileURL(path.join(folder, file)).href)).default);
  return loaded;
}

async function main() {
  const only = process.argv[2];
  const allTests = [...tests, ...(await loadAreaTests())];
  const mock = await startPracticeServer({ accessTtl: 125 });
  const app = await startApp({ mode: "start", mockPort: mock.port, quiet: true });
  let browser;
  const failures = [];
  try {
    await app.ready();
    browser = await chromium.launch();
    for (const test of allTests) {
      if (only && !test.name.includes(only)) continue;
      await mock.reset();
      const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: "en-GB" });
      context.setDefaultTimeout(20_000);
      const page = await context.newPage();
      if (process.env.E2E_CPU) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.E2E_CPU) });
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      const started = Date.now();
      try {
        await test.run({ page, base: app.baseUrl, mock });
        assert.deepEqual(pageErrors, [], "errors in the page");
        console.log(`  ok   ${test.name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
      } catch (error) {
        failures.push(test.name);
        console.log(`  FAIL ${test.name}\n       ${String(error?.message ?? error).split("\n").join("\n       ")}`);
        await mkdir(path.join(root, "test-results"), { recursive: true });
        await page.screenshot({ path: path.join(root, "test-results", `e2e-${failures.length}.png`) }).catch(() => undefined);
      }
      await context.close();
    }
  } finally {
    await browser?.close();
    app.stop();
    await mock.stop();
  }
  if (failures.length > 0) {
    console.error(`\n${failures.length} end-to-end test(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log("\nAll end-to-end tests passed.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
