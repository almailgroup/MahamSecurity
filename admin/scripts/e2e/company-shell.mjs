/**
 * The one sign-in and the Company and Site panels (batch C1), against the practice accounts in
 * mock/data/company-shell.mjs (password Maham@12345).
 *
 * The two-address test starts a second app on one port with MAHAM_PANEL_ORIGINS pointing at
 * welcome.localhost, admin.localhost, company.localhost and site.localhost. Chromium sends every
 * *.localhost name to this machine and treats it as secure, so no hosts file or certificates are
 * needed. Links to the old portal (maham.solutions) are only checked, never opened.
 */
import assert from "node:assert/strict";

import { AUTHENTICATOR_CODE, CONTACT_CODE, signIn } from "../lib/accounts.mjs";
import { freePort, startApp } from "../lib/stack.mjs";

const PASSWORD = "Maham@12345";
const people = {
  owner: { email: "nawaf.owner@albayan-security.example", mobile: "55120001", name: "Nawaf Nasser Al Suwaidan", id: "67b000000000000000000001" },
  twoStep: { email: "bashayer.2fa@alwaha-guarding.example", name: "Bashayer Saad Al Otaibi" },
  expired: { email: "mutlaq.expired@jahra-watch.example" },
  staff: { email: "haya.staff@albayan-security.example", name: "Haya Adel Al Mansour", id: "67b100000000000000000001" },
  roleOff: { email: "mishal.roleoff@albayan-security.example" },
  site: { email: "sharq.site@albayan-security.example", name: "Sharq Pearl Residence", id: "67b300000000000000000001" },
  guard: { email: "dil.guard@albayan-security.example" },
  supervisor: { email: "sunil.supervisor@albayan-security.example" },
};
const LEAVE_DESK_ROLE = "67b200000000000000000001";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();

async function fillSignIn(page, identity, password = PASSWORD) {
  await page.getByLabel("Email or mobile number", { exact: true }).fill(identity);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

const practice = (mock, path, body) =>
  fetch(`${mock.url}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }).then(
    (response) => response.json(),
  );

/** Waits until the person's page has its live connection to the practice server. */
async function waitForSocket(mock, userId) {
  for (let tries = 0; tries < 80; tries += 1) {
    const { connected } = await fetch(`${mock.url}/__mock-realtime/connected?user=${userId}`).then((response) => response.json());
    if (connected > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("no live connection");
}

const tests = [
  {
    name: "company-shell: each account type opens its own panel on one address",
    async run({ page, base }) {
      await signIn(page, base, { email: people.owner.email }, { password: PASSWORD });
      assert.match(new URL(page.url()).pathname, /^\/en\/company\/dashboard$/);
      await page.getByRole("heading", { name: "Hello, Nawaf" }).waitFor();
      await page.getByText("Al Bayan Security Services").first().waitFor();
      // An Admin page sends a company account to its own Dashboard.
      await page.goto(`${base}/en/companies`);
      await page.waitForURL(/\/en\/company\/dashboard$/);
      await page.goto(`${base}/en/site/dashboard`);
      await page.waitForURL(/\/en\/company\/dashboard$/);

      await page.context().clearCookies();
      await signIn(page, base, { email: people.site.email }, { password: PASSWORD });
      assert.match(new URL(page.url()).pathname, /^\/en\/site\/dashboard$/);
      await page.getByRole("heading", { name: "Hello, Sharq Pearl Residence" }).waitFor();
      await page.getByRole("heading", { name: "Today" }).waitFor();

      // An admin is sent back from the Company panel to the Admin Dashboard.
      await page.context().clearCookies();
      await signIn(page, base, { email: "fahad.admin@example.com" });
      await page.goto(`${base}/en/company/dashboard`);
      await page.waitForURL(/\/en\/dashboard$/);
      // The old portal's sign-in addresses open the one sign-in.
      await page.context().clearCookies();
      for (const old of ["company", "admin", "site"]) {
        await page.goto(`${base}/en/${old}/auth/login`);
        await page.waitForURL(/\/en\/login$/);
      }
    },
  },
  {
    name: "company-shell: signs in with a mobile number with its country code",
    async run({ page, base }) {
      await page.goto(`${base}/en/login`);
      await page.getByText("Maham Security", { exact: true }).first().waitFor();
      await page.getByLabel("Email or mobile number", { exact: true }).fill("+965 5512 0001");
      // The number has its own code, so no country choice is shown.
      assert.equal(await page.getByLabel("Country code").count(), 0);
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.waitForURL(/\/en\/company\/dashboard$/);
    },
  },
  {
    name: "company-shell: two-step sign-in with one box that sends itself",
    async run({ page, base }) {
      await page.goto(`${base}/en/login`);
      await fillSignIn(page, people.twoStep.email);
      await page.getByRole("heading", { name: "Enter your sign-in code" }).waitFor();
      await page.getByLabel("6-digit code").fill("000000");
      await page.getByText("Google 2fa otp is invalid.").waitFor();
      await page.getByLabel("6-digit code").fill(AUTHENTICATOR_CODE);
      await page.waitForURL(/\/en\/company\/dashboard$/);
      await page.getByRole("heading", { name: "Hello, Bashayer" }).waitFor();
    },
  },
  {
    name: "company-shell: forgot password with a mobile number",
    async run({ page, base }) {
      await page.goto(`${base}/en/forgot-password`);
      await page.getByLabel("Email or mobile number", { exact: true }).fill(people.owner.mobile);
      await page.getByRole("button", { name: "Send code" }).click();
      await page.waitForURL(/\/en\/forgot-password\/code$/);
      await page.getByLabel("4-digit code").fill(CONTACT_CODE);
      await page.waitForURL(/\/en\/forgot-password\/new-password$/);
      await page.getByLabel("New password", { exact: true }).fill("Maham@67890");
      await page.getByLabel("Type the new password again", { exact: true }).fill("Maham@67890");
      await page.getByRole("button", { name: "Save new password" }).click();
      await page.waitForURL(/\/en\/login\?reason=reset$/);
      await fillSignIn(page, people.owner.mobile, "Maham@67890");
      await page.waitForURL(/\/en\/company\/dashboard$/);
    },
  },
  {
    name: "company-shell: guards and site supervisors are sent to the app",
    async run({ page, base, mock }) {
      await page.goto(`${base}/en/login`);
      for (const person of [people.guard, people.supervisor]) {
        await fillSignIn(page, person.email);
        const heading = page.getByRole("heading", { name: "Please use the Maham app" });
        await heading.waitFor();
        const play = page.getByRole("link", { name: "Get it on Google Play" }).first();
        assert.equal(await play.getAttribute("href"), "https://play.google.com/store/apps/details?id=solutions.maham");
        assert.equal(await play.getAttribute("target"), "_blank");
        await page.getByText("On iPhone, search for Maham Security in the App Store.").first().waitFor();
        assert.match(new URL(page.url()).pathname, /\/en\/login$/);
        await page.getByRole("button", { name: "Back to sign-in" }).click();
      }
      // The site supervisor got tokens and was signed out again at once, on the same device.
      assert.equal((await mock.stats()).logouts, 1);
      const cookies = await page.context().cookies();
      assert.equal(cookies.some((cookie) => /session/i.test(cookie.name) && cookie.value), false);
    },
  },
  {
    name: "company-shell: shows the server's reason when a company account cannot sign in",
    async run({ page, base }) {
      await page.goto(`${base}/en/login`);
      for (const [person, message] of [
        [people.expired, "Company package has expired."],
        [people.roleOff, "Your role is inactive."],
      ]) {
        await fillSignIn(page, person.email);
        await page.getByText(message, { exact: true }).waitFor();
      }
    },
  },
  {
    name: "company-shell: the owner's dashboard, See all, and no old portal link",
    async run({ page, base }) {
      await signIn(page, base, { email: people.owner.email }, { password: PASSWORD });
      const action = page.getByRole("region", { name: "Needs your action" });
      await action.waitFor();
      const leave = action.getByRole("link", { name: /^Leave requests: employees: 2 waiting/ });
      // Leave is in this panel now (batch C4), so the tile opens it here.
      assert.equal(await leave.getAttribute("href"), "/en/company/leave?companyStatus=pending");
      assert.equal(await leave.getAttribute("target"), null);
      // A tile with nothing waiting is not a link.
      await action.getByText("Penalties to review").waitFor();
      assert.equal(await action.getByRole("link", { name: /^Penalties to review/ }).count(), 0);
      const today = page.getByRole("region", { name: "Today" });
      await today.getByRole("heading", { name: "Employees" }).waitFor();
      await today.getByRole("heading", { name: "Site supervisors" }).waitFor();
      // 12 employees from this area's practice data and 18 from mock/data/company-people.mjs.
      await page.getByRole("region", { name: "Totals" }).getByText("30", { exact: true }).waitFor();

      const menu = page.getByRole("navigation", { name: "Main menu" }).first();
      // Every page is rebuilt: the menu no longer links to the old portal.
      await menu.getByRole("link", { name: "Dashboard", exact: true }).waitFor();
      assert.equal(await menu.locator('a[href^="https://maham.solutions"]').count(), 0);

      await page.getByRole("link", { name: "See all: sites, employees and availability" }).click();
      await page.waitForURL(/\/en\/company\/dashboard\/all$/);
      await page.getByRole("cell", { name: "Sharq Pearl Residence" }).first().waitFor();
      // The main menu has Employees and Availability pages too, so use the See all tabs.
      const views = page.getByRole("navigation", { name: "Sites and employees" });
      await views.getByRole("link", { name: "Employees", exact: true }).click();
      await page.waitForURL(/view=employees/);
      await page.getByText("Ramkumar Pillai Nair").first().waitFor();
      await views.getByRole("link", { name: "Availability", exact: true }).click();
      await page.getByRole("heading", { name: "Schedules ending within 7 days" }).waitFor();
      await page.getByText("Khaled Fahad Al Kandari").first().waitFor();
      await page.getByText("Bader Saleh Al Mutawa").first().waitFor();
    },
  },
  {
    name: "company-shell: a staff member sees only the tiles and pages of their role",
    async run({ page, base, mock }) {
      await signIn(page, base, { email: people.staff.email }, { password: PASSWORD });
      await page.waitForURL(/\/en\/company\/dashboard$/);
      const action = page.getByRole("region", { name: "Needs your action" });
      await action.waitFor();
      const tiles = await action.locator("a, div.rounded-card").count();
      assert.equal(tiles, 2);
      await action.getByText("Leave requests: employees").waitFor();
      await action.getByText("Leave requests: site supervisors").waitFor();
      assert.equal(await page.getByRole("region", { name: "Today" }).count(), 0);

      // A page the role does not include names the missing permission.
      await page.goto(`${base}/en/company/account/email`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
      await page.getByText("Your role does not include “Edit my account”.").waitFor();
      await page.getByText("The company owner can add it to your role.").waitFor();
      await page.getByRole("link", { name: "Go to Dashboard" }).click();
      await page.waitForURL(/\/en\/company\/dashboard$/);

      // The owner gives the role today's attendance: the page follows at once.
      await waitForSocket(mock, people.staff.id);
      await practice(mock, "/__mock-company/role-updated", {
        roleId: LEAVE_DESK_ROLE,
        permissions: ["company_dashboard", "leave_list", "company_profile_view", "company_changes_password", "attendance_list"],
      });
      await page.getByRole("region", { name: "Today" }).waitFor();

      // The server signs her out: the sign-in page says why in plain words.
      await waitForSocket(mock, people.staff.id);
      await practice(mock, "/__mock-company/force-logout", { userId: people.staff.id, reason: "Your Role has been deactivated" });
      await page.waitForURL(/\/en\/login\?reason=forced&why=role/);
      await page.getByText("You were signed out because your role was turned off.").waitFor();
    },
  },
  {
    name: "company-shell: an SOS shows as a red banner on every panel page",
    async run({ page, base, mock }) {
      await signIn(page, base, { email: people.owner.email }, { password: PASSWORD });
      await page.goto(`${base}/en/company/account`);
      await waitForSocket(mock, people.owner.id);
      await practice(mock, "/__mock-company/sos", {});
      // The sender is the company's first employee in the practice data, which other areas add to.
      const banner = page.getByRole("alert").filter({ hasText: "Someone is trying to force the car park gate." });
      await banner.waitFor();

      await page.context().clearCookies();
      await signIn(page, base, { email: people.site.email }, { password: PASSWORD });
      await waitForSocket(mock, people.site.id);
      await practice(mock, "/__mock-company/sos", { message: "Water leak in the basement car park." });
      await page.getByRole("alert").filter({ hasText: "Water leak in the basement car park." }).waitFor();
    },
  },
  {
    name: "company-shell: My account asks for the typed name before a delete request, then signs out",
    async run({ page, base }) {
      await signIn(page, base, { email: people.owner.email }, { password: PASSWORD });
      await page.getByRole("button", { name: /^Account menu/ }).click();
      await page.getByRole("link", { name: "My account" }).last().click();
      await page.waitForURL(/\/en\/company\/account$/);
      await page.getByRole("main").getByText("Company owner").waitFor();
      await page.getByRole("button", { name: "Ask to delete my account" }).click();
      const dialog = page.getByRole("dialog", { name: `Ask to delete your account, ${people.owner.name}?` });
      await dialog.waitFor();
      assert.deepEqual(await dialog.getByRole("button").allInnerTexts(), ["Keep my account", "Send the request"]);
      await dialog.getByLabel("Type your name to confirm").fill("Nawaf");
      await dialog.getByRole("button", { name: "Send the request" }).click();
      await dialog.getByText(`Type your name exactly as shown: ${people.owner.name}`).waitFor();
      await dialog.getByLabel("Type your name to confirm").fill(people.owner.name.toLowerCase());
      await dialog.getByRole("button", { name: "Send the request" }).click();
      await toast(page, "Your request is sent.").waitFor();

      await page.getByRole("region", { name: "Sign out" }).getByRole("button", { name: "Sign out" }).click();
      const confirm = page.getByRole("dialog", { name: "Sign out of Maham Security?" });
      await confirm.getByRole("button", { name: "Sign out", exact: true }).click();
      await page.waitForURL(/\/en\/login\?reason=signed-out$/);
      await page.getByText("You are signed out.").waitFor();
    },
  },
  {
    name: "company-shell: with panel addresses, signs in on the welcome address and hands over",
    async run({ page, mock }) {
      const port = await freePort();
      const at = (name) => `http://${name}.localhost:${port}`;
      const origins = ["welcome", "admin", "company", "site"].map((name) => `${name}=${at(name)}`).join(",");
      const app = await startApp({ mode: "start", mockPort: mock.port, port, quiet: true, env: { MAHAM_PANEL_ORIGINS: origins } });
      try {
        await app.ready();
        const seen = [];
        page.on("request", (request) => seen.push(request.url()));

        // The welcome address has only the sign-in; another panel's page opens on that panel's
        // address, which asks to sign in and comes back (C8a).
        await page.goto(`${at("welcome")}/en/companies`);
        await page.waitForURL((url) => url.origin === at("welcome") && url.pathname === "/en/login" && url.searchParams.get("next") === "/en/companies");
        await page.goto(`${at("welcome")}/en/company/auth/login`);
        await page.waitForURL(`${at("welcome")}/en/login`);
        // A panel address without a session opens the welcome sign-in.
        await page.goto(`${at("company")}/en/company/dashboard`);
        await page.waitForURL((url) => url.origin === at("welcome") && url.pathname === "/en/login");
        // A new address is a new site for the browser: let the page start before typing.
        await page.waitForLoadState("networkidle");
        await fillSignIn(page, people.owner.email);
        await page.waitForURL(`${at("company")}/en/company/dashboard`);
        await page.getByRole("heading", { name: "Hello, Nawaf" }).waitFor();
        // Bare paths on the panel address go to the panel's own pages.
        await page.goto(`${at("company")}/en/dashboard`);
        await page.waitForURL(`${at("company")}/en/company/dashboard`);
        // The welcome address keeps no session.
        const welcomeCookies = await page.context().cookies(at("welcome"));
        assert.equal(welcomeCookies.some((cookie) => /session/i.test(cookie.name)), false);
        assert.equal(seen.some((url) => /token|pass=/i.test(url)), false, "no pass or token in any address");

        // Sign-out on the panel address ends at the welcome sign-in.
        await page.getByRole("button", { name: /^Account menu/ }).click();
        await page.getByRole("button", { name: "Sign out", exact: true }).click();
        await page.getByRole("dialog", { name: "Sign out of Maham Security?" }).getByRole("button", { name: "Sign out", exact: true }).click();
        await page.waitForURL(`${at("welcome")}/en/login?reason=signed-out`);
        await page.getByText("You are signed out.").waitFor();
        await page.waitForLoadState("networkidle");

        // An admin lands on the Admin address.
        await fillSignIn(page, "fahad.admin@example.com", "Secret@123");
        await page.waitForURL(`${at("admin")}/en/dashboard`);
        // Another panel's page opens on that panel's address (which has no session yet, so it asks to sign in).
        await page.goto(`${at("admin")}/en/company/dashboard`);
        await page.waitForURL((url) => url.origin === at("welcome") && url.searchParams.get("next") === "/en/company/dashboard");
      } finally {
        app.stop();
      }
    },
  },
];

export default tests;
