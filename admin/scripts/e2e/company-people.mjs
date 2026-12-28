/**
 * People and sites (batch C2): employees, employee types, sites and QR codes, staff and roles,
 * against mock/data/company-people.mjs (password Maham@12345). One happy path per main feature,
 * a staff member whose role only sees employees, and a Site Management account.
 */
import assert from "node:assert/strict";

import { signIn } from "../lib/accounts.mjs";

const PASSWORD = "Maham@12345";
const owner = { email: "nawaf.owner@albayan-security.example" };
const peopleDesk = { email: "people.desk@albayan-security.example" };
const site = { email: "sharq.site@albayan-security.example", name: "Sharq Pearl Residence" };

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();
const field = (page, label) => page.getByLabel(label, { exact: true });

/** Types in the list's search box and waits for the row (search waits 400 ms before it asks). */
async function findRow(page, text) {
  await page.getByRole("searchbox").or(page.getByLabel("Search", { exact: true })).first().fill(text);
  await page.getByRole("link", { name: `Open ${text}` }).or(page.getByRole("button", { name: `Open ${text}` })).first().waitFor();
}

async function confirmIn(page, name) {
  const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog")).first();
  await dialog.waitFor();
  await dialog.getByRole("button", { name, exact: true }).click();
}

const tests = [
  {
    name: "company-people: the owner adds an employee and turns them off",
    async run({ page, base }) {
      await signIn(page, base, owner, { password: PASSWORD });
      await page.goto(`${base}/en/company/employees`);
      await page.getByText("30 employees").first().waitFor();
      await page.getByRole("link", { name: "Add employee" }).click();
      await page.waitForURL(/\/en\/company\/employees\/new$/);

      // One try with nothing filled shows every problem at once, the contact one included.
      await page.getByRole("button", { name: "Add employee", exact: true }).click();
      await page.getByText("Enter the full name.").waitFor();
      await page.getByText("Enter an email or a mobile number.").waitFor();
      await page.getByText("Enter a civil ID or a passport number.").waitFor();

      await field(page, "Full name").fill("Hamad Yousef Al Kandari");
      await page.getByLabel("Email").first().fill("hamad.kandari@example.com");
      await field(page, "Password").fill(PASSWORD);
      await page.getByRole("radio", { name: "Male", exact: true }).check();
      await field(page, "Date of birth").fill("1992-03-14");
      await field(page, "Nationality").selectOption({ index: 1 });
      await field(page, "Employee type").selectOption({ index: 1 });
      await field(page, "Leave policy").selectOption({ index: 1 });
      await field(page, "Joined").fill("2026-12-01");
      await field(page, "Address").fill("House 9, Street 4, Salmiya");
      await field(page, "Country").selectOption({ index: 1 });
      await page.getByLabel("Civil ID", { exact: false }).first().fill("292031412345");
      await page.getByLabel("Civil ID ends", { exact: false }).fill("2028-01-31");
      await page.getByRole("button", { name: "Add employee", exact: true }).click();

      await page.waitForURL(/\/en\/company\/employees(\?.*)?$/);
      await toast(page, "The employee was added.").waitFor();
      await findRow(page, "Hamad Yousef Al Kandari");
      await page.getByRole("link", { name: "Open Hamad Yousef Al Kandari" }).first().click();
      await page.getByRole("heading", { name: "Hamad Yousef Al Kandari" }).waitFor();

      await page.getByRole("button", { name: "Turn off", exact: true }).click();
      // The safe choice comes first.
      await page.getByRole("button", { name: "Keep it on" }).waitFor();
      await confirmIn(page, "Turn off");
      await toast(page, "The employee was turned off.").waitFor();
      await page.getByRole("button", { name: "Turn on", exact: true }).waitFor();
    },
  },
  {
    name: "company-people: employee types, a new site and its QR code",
    async run({ page, base }) {
      await signIn(page, base, owner, { password: PASSWORD });
      await page.goto(`${base}/en/company/employee-types`);
      await page.getByRole("button", { name: "Add employee type" }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Name").fill("Mall patrol");
      await dialog.locator("button[type=submit]").click();
      await toast(page, "The employee type was added.").waitFor();

      await page.goto(`${base}/en/company/sites/new`);
      await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
      await field(page, "Site name").fill("Shuwaikh Port Gate 3");
      await page.getByLabel("Email").first().fill("shuwaikh.gate@example.com");
      await field(page, "Mobile number").fill("55299001");
      await field(page, "Password").fill(PASSWORD);
      await field(page, "Address").fill("Block 1, Shuwaikh Port");
      await field(page, "Country").selectOption({ index: 1 });
      await field(page, "Latitude").fill("29.352");
      await field(page, "Longitude").fill("47.929");
      await field(page, "Check-in radius (metres)").fill("250");
      await page.getByRole("button", { name: "Add site", exact: true }).click();
      await page.waitForURL(/\/en\/company\/sites(\?.*)?$/);
      await toast(page, "The site was added.").waitFor();

      await findRow(page, "Shuwaikh Port Gate 3");
      await page.getByRole("link", { name: "Open Shuwaikh Port Gate 3" }).first().click();
      await page.getByText("250 m").first().waitFor();
      await page.getByRole("img", { name: "QR code for Shuwaikh Port Gate 3" }).waitFor();
      await page.getByRole("button", { name: "Make a new code" }).click();
      await page.getByRole("button", { name: "Keep the current code" }).waitFor();
      await confirmIn(page, "Make a new code");
      await toast(page, "A new QR code was made.").waitFor();
    },
  },
  {
    name: "company-people: the owner adds a role and a staff member with it",
    async run({ page, base }) {
      await signIn(page, base, owner, { password: PASSWORD });
      await page.goto(`${base}/en/company/roles`);
      await page.getByRole("link", { name: "Add role" }).click();
      await field(page, "Role name").fill("Gate desk");
      await page.getByRole("button", { name: "Select all in this group: Employees", exact: true }).click();
      await page.getByText("8 of 8 selected").first().waitFor();
      await page.getByRole("button", { name: "Add role", exact: true }).click();
      await page.waitForURL(/\/en\/company\/roles(\?.*)?$/);
      await toast(page, "Role created successfully.").waitFor();

      await page.goto(`${base}/en/company/staff/new`);
      await field(page, "Full name").fill("Maryam Fahad Al Hajri");
      await page.getByLabel("Email").first().fill("maryam.gate@example.com");
      await field(page, "Mobile number").fill("55299002");
      await field(page, "Password").fill(PASSWORD);
      await page.getByRole("radio", { name: "Gate desk" }).check();
      await page.getByRole("button", { name: "Add staff member", exact: true }).click();
      await page.waitForURL(/\/en\/company\/staff(\?.*)?$/);
      await toast(page, "Maryam Fahad Al Hajri was added.").waitFor();

      await findRow(page, "Maryam Fahad Al Hajri");
      await page.getByRole("link", { name: "Open Maryam Fahad Al Hajri" }).first().click();
      await page.getByText("Gate desk").first().waitFor();
      await page.getByRole("button", { name: "Turn off", exact: true }).click();
      await confirmIn(page, "Turn off");
      await toast(page, "Maryam Fahad Al Hajri was turned off.").waitFor();
    },
  },
  {
    name: "company-people: a staff member whose role only sees employees",
    async run({ page, base }) {
      await signIn(page, base, peopleDesk, { password: PASSWORD });
      const menu = page.getByRole("navigation", { name: "Main menu" }).first();
      await menu.getByRole("link", { name: "Employees", exact: true }).click();
      await page.getByRole("heading", { name: "Employees", level: 1 }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add employee" }).count(), 0);
      assert.equal(await menu.getByRole("link", { name: "Sites", exact: true }).count(), 0);
      assert.equal(await menu.getByRole("link", { name: "Roles", exact: true }).count(), 0);
      assert.equal(await menu.getByRole("link", { name: "Staff", exact: true }).count(), 0);

      await page.getByRole("link", { name: /^Open / }).first().click();
      await page.getByRole("heading", { name: "Personal details" }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Turn off" }).count(), 0);
      assert.equal(await page.getByRole("link", { name: "Edit" }).count(), 0);

      for (const path of ["/en/company/sites", "/en/company/employees/new", "/en/company/roles"]) {
        await page.goto(`${base}${path}`);
        await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
      }
    },
  },
  {
    name: "company-people: Site Management sees its own people and its QR code",
    async run({ page, base }) {
      await signIn(page, base, site, { password: PASSWORD });
      await page.goto(`${base}/en/site/employees`);
      await page.getByRole("heading", { name: "Employees", level: 1 }).waitFor();
      await page.getByText("You can see them but not change them.").first().waitFor();
      assert.equal(await page.getByRole("link", { name: "Add employee" }).count(), 0);
      assert.equal(await page.getByRole("link", { name: /^Edit / }).count(), 0);

      await page.goto(`${base}/en/site/site-supervisors`);
      await page.getByRole("link", { name: /^Open / }).first().waitFor();
      assert.equal(await page.getByRole("link", { name: "Add site supervisor" }).count(), 0);

      await page.goto(`${base}/en/site/qr`);
      await page.getByRole("img", { name: `QR code for ${site.name}` }).waitFor();
      await page.getByRole("button", { name: "Print" }).waitFor();

      // The company's own pages are not for a site.
      await page.goto(`${base}/en/company/sites`);
      assert.doesNotMatch(new URL(page.url()).pathname, /^\/en\/company\/sites/);
    },
  },
];

export default tests;
