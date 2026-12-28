/**
 * All accounts (batch W6), against the practice server's GET /user/all-accounts
 * (mock/routes/accounts.mjs) and the accounts of the other areas' data.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { accounts, signIn } from "../lib/accounts.mjs";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();

const AL_NOOR = "66c000000000000000000001";

const tests = [
  {
    name: "accounts: the owner finds people by name and type and opens them",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      const menu = page.getByRole("navigation", { name: "Main menu" });
      const items = (await menu.getByRole("link").allInnerTexts()).map((text) => text.split("\n")[0].trim());
      assert.deepEqual(items.slice(0, 3), ["Dashboard", "All accounts", "Companies"]);
      await menu.getByRole("link", { name: "All accounts" }).click();
      await page.waitForURL(/\/en\/accounts$/);
      await page.getByRole("heading", { name: "All accounts", level: 1 }).waitFor();
      await page.getByText(/^\d{2,} accounts$/).waitFor();
      // The signed-in admin is marked and opens My account.
      const me = page.getByRole("row", { name: /Fahad Al-Mutairi/ });
      await me.getByText("You", { exact: true }).waitFor();
      await me.getByRole("link", { name: "Open Fahad Al-Mutairi" }).waitFor();

      await page.getByRole("searchbox", { name: "Search by name, email or mobile" }).fill("  abdul ");
      await page.waitForURL(/search=abdul$/);
      await page.getByRole("row", { name: /Abdullah Al Shammari/ }).waitFor();
      await page.getByLabel("Account type", { exact: true }).selectOption({ label: "Company owners" });
      await page.waitForURL(/type=company-owner/);
      await page.getByText("1 account matches these filters", { exact: true }).waitFor();
      const owner = page.getByRole("row", { name: /Abdullah Salem Al Enezi/ });
      await owner.getByText("Company owner", { exact: true }).waitFor();
      await owner.getByRole("link", { name: "Al Noor Security Services" }).waitFor();
      await owner.getByRole("link", { name: "Open Abdullah Salem Al Enezi" }).click();
      await page.waitForURL(new RegExp(`/en/companies/${AL_NOOR}$`));
      await page.getByRole("heading", { name: "Al Noor Security Services" }).waitFor();

      // Back keeps the filters; then company staff, who open the details dialog.
      await page.goBack();
      await page.waitForURL(/\/en\/accounts\?search=abdul&type=company-owner$/);
      await page.getByRole("button", { name: "Clear filters" }).click();
      await page.waitForURL(/\/en\/accounts$/);
      await page.getByLabel("Account type", { exact: true }).selectOption({ label: "Company staff" });
      await page.waitForURL(/type=company-staff/);
      // Other areas' practice data adds company staff, so look her up rather than count on page 1.
      await page.getByRole("searchbox", { name: "Search by name, email or mobile" }).fill("Sara Khalid");
      await page.waitForURL(/search=Sara/);
      const sara = page.getByRole("row", { name: /Sara Khalid Al Mutawa/ });
      await sara.getByText("HR and payroll").waitFor();
      await sara.getByRole("button", { name: "Open Sara Khalid Al Mutawa" }).click();
      const dialog = page.getByRole("dialog", { name: "Sara Khalid Al Mutawa" });
      await dialog.getByText("This account is managed by its company in the company panel.").waitFor();
      await dialog.getByText("Company staff", { exact: true }).waitFor();
      await dialog.getByRole("link", { name: "Al Noor Security Services" }).waitFor();
      // The full-width Close at the bottom (the X at the top has the same name).
      await dialog.getByRole("button", { name: "Close", exact: true }).last().click();
      await dialog.waitFor({ state: "hidden" });

      // An employee opens their page inside the company.
      await page.getByLabel("Account type", { exact: true }).selectOption({ label: "Employees" });
      await page.getByRole("searchbox", { name: "Search by name, email or mobile" }).fill("Ravi Kumar");
      await page.waitForURL(/search=Ravi/);
      // Three companies have an employee of this name; Al Noor's comes first (sorted by name, then id).
      await page.getByRole("link", { name: "Open Ravi Kumar Nair" }).first().click();
      await page.waitForURL(new RegExp(`/en/companies/${AL_NOOR}/employees/[a-f0-9]{24}$`));
      await page.getByRole("heading", { name: "Ravi Kumar Nair" }).waitFor();
    },
  },
  {
    name: "accounts: shows an empty list with Clear filters",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/accounts?search=Zubair%20Qasim`);
      await page.getByText("No accounts match these filters.").waitFor();
      await page.getByRole("main").getByRole("link", { name: "Clear filters" }).click();
      await page.waitForURL(/\/en\/accounts$/);
      await page.getByRole("row", { name: /Fahad Al-Mutairi/ }).waitFor();
    },
  },
  {
    name: "accounts: downloads the filtered list as a CSV file",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/accounts?type=site-supervisor`);
      await page.getByText("6 accounts match these filters", { exact: true }).waitFor();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: "Download list" }).click(),
      ]);
      assert.match(download.suggestedFilename(), /^maham-accounts-\d{4}-\d{2}-\d{2}\.csv$/);
      const text = await readFile(await download.path(), "utf8");
      assert.ok(text.startsWith("\uFEFF"), "the file starts with a byte order mark");
      const lines = text.slice(1).trimEnd().split("\r\n");
      assert.equal(lines[0], '"Name","Account type","Role","Company","Email","Mobile","Status","Last sign-in","Created"');
      assert.equal(lines.length, 7);
      assert.ok(lines.some((line) => line.startsWith('"Waleed Al Saleh","Site supervisor","No role","Al Noor Security Services"')));
      assert.ok(lines.some((line) => line.startsWith('"عبدالله فهد العتيبي","Site supervisor"')));
      // Mobile numbers start with "+": they are kept as text, never as a formula.
      assert.ok(lines.slice(1).every((line) => line.includes(`"'+965 `)));
      await toast(page, `${download.suggestedFilename()} is downloaded with 6 accounts.`).waitFor();
    },
  },
  {
    name: "accounts: a sub admin has no All accounts item and no access to the page",
    async run({ page, base }) {
      await signIn(page, base, accounts.fatima);
      const menu = page.getByRole("navigation", { name: "Main menu" });
      await menu.getByRole("link", { name: "Dashboard" }).waitFor();
      assert.equal(await menu.getByRole("link", { name: "All accounts" }).count(), 0);
      await page.goto(`${base}/en/accounts`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Download list" }).count(), 0);
    },
  },
];

export default tests;
