/**
 * Dashboard, companies and packages (batch W2), against the practice server's data in
 * mock/data/companies.mjs and packages.mjs.
 */
import assert from "node:assert/strict";

import { accounts, PASSWORD, signIn } from "../lib/accounts.mjs";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();

const HAWALLY = "66c00000000000000000000a";
const BAYAN = "66c000000000000000000007";
const AL_NOOR = "66c000000000000000000001";
const SILVER = "66b0a0000000000000000003";
const GOLD = "66b0a0000000000000000004";

/** `YYYY-MM-DD` some days from now (the date fields take this form). */
function dayFromNow(days) {
  const date = new Date(Date.now() + days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

const tests = [
  {
    name: "companies: adds a company, finds it, opens it and edits it",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/companies`);
      await page.getByRole("link", { name: "Add company" }).click();
      await page.waitForURL(/\/en\/companies\/new/);

      // Nothing filled in: every problem is named next to its field.
      await page.getByRole("button", { name: "Add company" }).click();
      await page.getByText("Enter the company name.").waitFor();
      await page.getByText("Enter the owner's name.").waitFor();
      await page.getByText("Choose a package.").waitFor();
      await page.getByText("Choose the day the package ends.").waitFor();

      await page.getByLabel("Company name").fill("Jleeb Shuyoukh Guards");
      await page.getByLabel("Owner's full name").fill("Hasan Al Jasem");
      await page.getByLabel("Email", { exact: true }).fill("hasan@jleeb-guards.example");
      await page.getByRole("textbox", { name: "Mobile number" }).fill("66554433");
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByLabel("Package", { exact: true }).selectOption(GOLD);
      await page.getByLabel("Package ends on").fill(dayFromNow(90));
      await page.getByRole("button", { name: "Add company" }).click();

      await page.waitForURL(/\/en\/companies$/);
      await toast(page, "Company created successfully.").waitFor();
      // The search covers the owner's name, email and mobile number (like the server).
      await page.getByRole("searchbox", { name: "Search" }).fill("  Hasan Al Jasem ");
      await page.waitForURL(/search=Hasan/);
      await page.getByText("1 company", { exact: true }).waitFor();
      const row = page.getByRole("row", { name: /Jleeb Shuyoukh Guards/ });
      await row.getByText("Owner: Hasan Al Jasem").waitFor();
      await row.getByText("Gold").waitFor();

      await row.getByRole("link", { name: "Open Jleeb Shuyoukh Guards" }).click();
      await page.getByRole("heading", { name: "Jleeb Shuyoukh Guards" }).waitFor();
      await page.getByText("+965 66554433").waitFor();
      await page.getByRole("link", { name: "Edit", exact: true }).click();
      await page.waitForURL(/\/edit/);
      // The package still runs: it is shown, not offered.
      await page.getByText(/The package can be changed after it ends on/).waitFor();
      await page.getByLabel("Company name").fill("Jleeb Shuyoukh Guard Services");
      await page.getByRole("button", { name: "Save changes" }).click();
      await toast(page, "Company updated successfully.").waitFor();
      await page.getByRole("heading", { name: "Jleeb Shuyoukh Guard Services" }).waitFor();
      assert.doesNotMatch(new URL(page.url()).pathname, /\/edit$/);
    },
  },
  {
    name: "companies: turns a company on, then deletes it after its name is typed",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/companies/${HAWALLY}`);
      await page.getByRole("heading", { name: "Hawally Night Watch" }).waitFor();
      await page.getByRole("button", { name: "Turn on" }).click();
      const on = page.getByRole("dialog", { name: "Turn on Hawally Night Watch?" });
      const buttons = await on.getByRole("button").allInnerTexts();
      // The safe choice comes first.
      assert.equal(buttons[0], "Keep it off");
      await on.getByRole("button", { name: buttons[1] }).click();
      await toast(page, "Company activated successfully.").waitFor();
      await page.getByRole("button", { name: "Turn off" }).waitFor();

      await page.getByRole("button", { name: "Delete company" }).click();
      const remove = page.getByRole("dialog", { name: "Delete Hawally Night Watch?" });
      await remove.getByRole("textbox").fill("Hawally");
      await remove.getByRole("button", { name: "Delete company" }).click();
      await remove.getByText("Type the company name exactly as shown.").waitFor();
      await remove.getByRole("textbox").fill("hawally night watch");
      await remove.getByRole("button", { name: "Delete company" }).click();
      await page.waitForURL(/\/en\/companies$/);
      await toast(page, "Company deleted successfully.").waitFor();
      await page.getByRole("searchbox", { name: "Search" }).fill("bader@hawally");
      await page.getByText("No companies match these filters.").waitFor();
      await page.getByRole("link", { name: "Clear filters" }).first().click();
      await page.waitForURL(/\/en\/companies$/);
    },
  },
  {
    name: "companies: renews a package that has ended",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/companies/${BAYAN}`);
      await page.getByText("Ended 3 days ago").first().waitFor();
      await page.getByRole("button", { name: "Renew package" }).click();
      const dialog = page.getByRole("dialog", { name: "Renew package for Bayan Safe Guard" });
      await dialog.getByLabel("Package", { exact: true }).selectOption(SILVER);
      await dialog.getByLabel("Package ends on").fill(dayFromNow(30));
      await dialog.getByRole("button", { name: "Renew package" }).click();
      await toast(page, "Company updated successfully.").waitFor();
      await page.getByText(/^(29|30) days left$/).first().waitFor();
      await page.getByText("Silver", { exact: true }).first().waitFor();
    },
  },
  {
    name: "companies: shows employees and sites of a company in their own tabs",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/companies/${AL_NOOR}`);
      await page.getByRole("link", { name: "Employees" }).click();
      await page.waitForURL(/tab=employees/);
      await page.getByText("28 employees").waitFor();
      await page.getByLabel("Only employees with expired documents").click();
      await page.waitForURL(/expired=1/);
      await page.getByRole("link", { name: "Open Ravi Kumar Nair" }).waitFor({ state: "detached" });
      await page.getByRole("button", { name: "Clear filters" }).click();
      await page.waitForURL((url) => !url.search.includes("expired"));
      await page.getByRole("link", { name: "Open Ravi Kumar Nair" }).click();
      await page.getByRole("heading", { name: "Ravi Kumar Nair" }).waitFor();
      await page.goto(`${base}/en/companies/${AL_NOOR}?tab=sites`);
      await page.getByText("12 sites").waitFor();
    },
  },
  {
    name: "companies: a sub admin who may only see the list gets no add, edit or delete",
    async run({ page, base }) {
      await signIn(page, base, accounts.subAdmin);
      await page.goto(`${base}/en/companies`);
      await page.getByRole("heading", { name: "Companies", exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add company" }).count(), 0);
      assert.equal(await page.getByRole("link", { name: /^Edit / }).count(), 0);
      const menu = page.getByRole("navigation", { name: "Main menu" });
      assert.equal(await menu.getByRole("link", { name: "Packages" }).count(), 0);

      await page.getByRole("link", { name: "Open Al Noor Security Services" }).click();
      await page.getByRole("heading", { name: "Al Noor Security Services" }).waitFor();
      for (const name of ["Edit", "Renew package", "Change password", "Turn off", "Delete company", "Employees"]) {
        assert.equal(await page.getByRole("button", { name, exact: true }).count(), 0, name);
        assert.equal(await page.getByRole("link", { name, exact: true }).count(), 0, name);
      }
      await page.goto(`${base}/en/companies/new`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
    },
  },
  {
    name: "packages: adds, edits and deletes a package",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/packages`);
      await page.getByRole("link", { name: "Add package" }).click();
      await page.getByRole("button", { name: "Add package" }).click();
      await page.getByText("Enter the package name.").waitFor();
      await page.getByLabel("Package name").fill("Ramadan Nights");
      await page.getByLabel("Price (KWD)").fill("35.2505");
      await page.getByLabel("Employees allowed").fill("40");
      await page.getByLabel("Sites allowed").fill("4");
      await page.getByRole("button", { name: "Add package" }).click();
      await page.getByText("Enter a price above 0 with up to 3 decimals, like 25 or 25.500.").waitFor();
      await page.getByLabel("Price (KWD)").fill("35.250");
      await page.getByRole("button", { name: "Add package" }).click();
      await page.waitForURL(/\/en\/packages$/);
      await toast(page, "Package created successfully.").waitFor();

      const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Ramadan Nights" }) });
      await card.getByText("KWD 35.250").waitFor();
      await card.getByText("Up to 40 employees").waitFor();
      await card.getByText("No company uses it").waitFor();
      await card.getByRole("link", { name: "Edit Ramadan Nights" }).click();
      await page.getByLabel("Price (KWD)").fill("36");
      await page.getByRole("button", { name: "Save changes" }).click();
      await toast(page, "Package updated successfully.").waitFor();
      await card.getByText("KWD 36.000").waitFor();

      // Nobody uses it: a plain question is enough.
      await card.getByRole("button", { name: "Delete Ramadan Nights" }).click();
      const dialog = page.getByRole("dialog", { name: "Delete Ramadan Nights?" });
      assert.deepEqual(await dialog.getByRole("button").allInnerTexts(), ["Keep package", "Delete package"]);
      await dialog.getByRole("button", { name: "Delete package" }).click();
      await toast(page, "Package deleted successfully.").waitFor();
      await page.getByRole("heading", { name: "Ramadan Nights" }).waitFor({ state: "detached" });

      // A package in use asks for its name.
      await page.getByRole("button", { name: "Delete Gold" }).click();
      const used = page.getByRole("dialog", { name: "Delete Gold?" });
      await used.getByText(/companies use Gold/).waitFor();
      await used.getByRole("button", { name: "Keep package" }).click();
    },
  },
  {
    name: "dashboard: needs attention first, totals open their list, revenue by year",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.getByRole("heading", { name: "Needs your attention" }).waitFor();
      await page.getByText("3 open support tickets from companies").waitFor();
      await page.getByRole("link", { name: "View delete requests" }).waitFor();
      await page.getByText(/^Last year/).click();
      await page.waitForURL(/year=\d{4}/);
      const lastYear = new URL(page.url()).searchParams.get("year");
      await page.getByText(new RegExp(`^Total for ${lastYear}:`)).waitFor();
      await page.getByRole("link", { name: /Open the companies list/ }).click();
      await page.waitForURL(/\/en\/companies$/);

      // A sub admin without the dashboard permission gets a welcome and their pages.
      await page.context().clearCookies();
      await signIn(page, base, accounts.subAdmin);
      await page.getByRole("heading", { name: "Your pages" }).waitFor();
      assert.equal(await page.getByRole("heading", { name: "Totals" }).count(), 0);
    },
  },
];

export default tests;
