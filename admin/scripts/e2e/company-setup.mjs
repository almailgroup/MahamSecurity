/**
 * Company setup in the Company panel (batch C7): profile change and account delete requests, the
 * company profile, common settings, selfie reminders, holidays and attendance grace, against
 * mock/data/company-setup.mjs (people and sites from company-shell.mjs and company-people.mjs,
 * password Maham@12345). The ids are the practice data's own.
 */
import assert from "node:assert/strict";

import { signIn } from "../lib/accounts.mjs";

const PASSWORD = "Maham@12345";
const people = {
  owner: { email: "nawaf.owner@albayan-security.example" },
  recordsDesk: { email: "maryam.records@albayan-security.example" },
  site: { email: "sharq.site@albayan-security.example" },
};
const GATE_GROUP = "67c740000000000000000002";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();
const dialog = (page, name) => page.getByRole("dialog", { name });
const alert = (page, name) => page.getByRole("dialog", { name });
/** A settings section: the page heading is "Company settings", the section is the current tab. */
const section = async (page, name) => {
  await page.getByRole("heading", { name: "Company settings", level: 1 }).waitFor();
  await page.locator('[aria-current="page"]').filter({ hasText: name }).first().waitFor();
};
const signInAs = (page, base, person) => signIn(page, base, { email: person.email }, { password: PASSWORD });

/** A `YYYY-MM-DD` day in Kuwait, `days` from today. */
const kuwaitDay = (days) => new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

const tests = [
  {
    name: "company-setup: the owner approves one profile change and refuses another with a reason",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/profile-requests?companyStatus=pending`);
      await page.getByRole("heading", { name: "Profile change requests", level: 1 }).waitFor();

      await page.getByLabel("Search by name", { exact: true }).fill("Dil Bahadur");
      await page.waitForURL(/search=Dil/);
      await page.getByRole("button", { name: "Review the changes asked by Dil Bahadur Gurung", exact: true }).click();
      const review = dialog(page, "Changes asked by Dil Bahadur Gurung");
      await review.getByText("+965 55129931").waitFor();
      await review.getByText("Block 2, Street 14, House 9, Salmiya, Kuwait").waitFor();
      await review.getByRole("button", { name: "Approve", exact: true }).click();
      await toast(page, "updated successfully").waitFor();
      await page.getByText("No requests match these filters.").waitFor();

      await page.getByLabel("Search by name", { exact: true }).fill("Joseph");
      await page.waitForURL(/search=Joseph/);
      await page.getByRole("button", { name: "Review the changes asked by Joseph Thomas Kurian", exact: true }).click();
      await dialog(page, "Changes asked by Joseph Thomas Kurian").getByRole("button", { name: "Refuse", exact: true }).click();
      const refuse = dialog(page, "Refuse the changes asked by Joseph Thomas Kurian?");
      await refuse.getByLabel("Reason", { exact: false }).fill("Too short");
      await refuse.getByRole("button", { name: "Refuse", exact: true }).click();
      await refuse.getByText("Write a reason of 10 to 250 characters.").waitFor();
      await refuse.getByLabel("Reason", { exact: false }).fill("Please send a copy of the diploma first.");
      await refuse.getByRole("button", { name: "Refuse", exact: true }).click();
      await toast(page, "updated successfully").waitFor();

      // Refused requests keep their reason in the list.
      await page.goto(`${base}/en/company/profile-requests?companyStatus=rejected&search=Joseph`);
      await page.getByRole("table").getByText("Please send a copy of the diploma first.").waitFor();
      await page.getByRole("button", { name: "View the changes asked by Joseph Thomas Kurian", exact: true }).waitFor();
    },
  },
  {
    name: "company-setup: the owner refuses an employee's delete request and approves a site's after typing its name",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/delete-requests?companyStatus=pending`);
      await page.getByRole("heading", { name: "Account delete requests", level: 1 }).waitFor();

      await page.getByRole("button", { name: "Refuse deleting the account of Khaled Fahad Al Kandari", exact: true }).click();
      const refuse = dialog(page, "Refuse deleting the account of Khaled Fahad Al Kandari?");
      await refuse.getByRole("button", { name: "Refuse", exact: true }).click();
      await refuse.getByText("Write a reason.").waitFor();
      await refuse.getByLabel("Reason", { exact: false }).fill("Return the radio and uniform first.");
      await refuse.getByRole("button", { name: "Refuse", exact: true }).click();
      await toast(page, "updated successfully").waitFor();
      await page.getByRole("button", { name: "Refuse deleting the account of Khaled Fahad Al Kandari", exact: true }).waitFor({ state: "detached" });

      await page.getByLabel("From", { exact: true }).selectOption("site");
      await page.waitForURL(/requester=site/);
      await page.getByRole("button", { name: "Approve deleting the account of Fintas Marina Walk", exact: true }).click();
      const approve = alert(page, "Delete the account of Fintas Marina Walk?");
      await approve.getByText("Its employees stay").waitFor();
      await approve.getByLabel("Type the site's name to confirm").fill("Fintas");
      await approve.getByRole("button", { name: "Approve and delete", exact: true }).click();
      await approve.getByText("The name does not match.").waitFor();
      await approve.getByLabel("Type the site's name to confirm").fill("Fintas Marina Walk");
      await approve.getByRole("button", { name: "Approve and delete", exact: true }).click();
      await toast(page, "updated successfully").waitFor();
      await page.getByRole("button", { name: "Approve deleting the account of Fintas Marina Walk", exact: true }).waitFor({ state: "detached" });
    },
  },
  {
    name: "company-setup: the owner saves the company profile and common settings, and sees the limits",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/settings`);
      await section(page, "Company profile");
      await page.getByRole("link", { name: "Change email" }).waitFor();
      const name = page.getByLabel("Company name", { exact: true });
      await name.fill("A");
      await page.getByRole("button", { name: "Save company profile", exact: true }).click();
      await page.getByText("Write a company name of 2 to 100 characters.").waitFor();
      await name.fill("Al Bayan Security Services Co.");
      await page.getByLabel("Postcode", { exact: true }).fill("15464");
      await page.getByRole("button", { name: "Save company profile", exact: true }).click();
      await toast(page, "Company settings updated successfully.").waitFor();
      await page.reload();
      assert.equal(await page.getByLabel("Postcode", { exact: true }).inputValue(), "15464");

      await page.getByRole("link", { name: "Common settings", exact: true }).click();
      await page.waitForURL(/\/en\/company\/settings\/common$/);
      const early = page.getByLabel("Earliest check-in", { exact: true });
      await early.fill("200");
      await page.getByRole("button", { name: "Save check-in times", exact: true }).click();
      await page.getByText("Enter a whole number of minutes from 5 to 120.").waitFor();
      await early.fill("45");
      await page.getByText("Employees can check in up to 45 minutes before their shift starts.").waitFor();
      await page.getByRole("button", { name: "Save check-in times", exact: true }).click();
      await toast(page, "Settings updated successfully.").waitFor();
      await page.reload();
      assert.equal(await page.getByLabel("Earliest check-in", { exact: true }).inputValue(), "45");
    },
  },
  {
    name: "company-setup: the owner changes the selfie reminders and turns them off for one site",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/settings/selfie-reminders`);
      await section(page, "Selfie reminders");
      const count = page.getByLabel("Reminders per shift", { exact: true });
      await count.fill("25");
      await page.getByRole("button", { name: "Save selfie reminders", exact: true }).click();
      await page.getByText("Enter a number of reminders from 1 to 20.").waitFor();
      await count.fill("4");
      await page.getByRole("button", { name: "Save selfie reminders", exact: true }).click();
      await toast(page, "Settings updated successfully.").waitFor();

      await page.getByRole("button", { name: "Change the selfie reminder settings of Jabriya Clinic Block C", exact: true }).click();
      const site = dialog(page, "Settings for Jabriya Clinic Block C");
      await site.getByRole("switch", { name: "Send selfie reminders", exact: true }).uncheck();
      await site.getByRole("button", { name: "Save site settings", exact: true }).click();
      await site.waitFor({ state: "hidden" });
      await page.getByRole("row", { name: /Jabriya Clinic Block C\s+Off/ }).waitFor();
      await page.reload();
      assert.equal(await page.getByLabel("Reminders per shift", { exact: true }).inputValue(), "4");
      // Both sites are now off, and both stay listed.
      await page.getByRole("button", { name: "Use company settings for Jabriya Clinic Block C", exact: true }).waitFor();
      await page.getByRole("button", { name: "Use company settings for Salmiya Gate Offices", exact: true }).click();
      await alert(page, "Let Salmiya Gate Offices use the company settings?").getByRole("button", { name: "Use company settings", exact: true }).click();
      await page.getByRole("button", { name: "Use company settings for Salmiya Gate Offices", exact: true }).waitFor({ state: "detached" });
    },
  },
  {
    name: "company-setup: the owner adds a holiday, is told when the date is taken, and deletes it",
    async run({ page, base }) {
      const day = kuwaitDay(40);
      const year = day.slice(0, 4);
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/settings/holidays?year=${year}`);
      await section(page, "Holidays");
      await page.getByRole("button", { name: "Add a holiday", exact: true }).click();
      let form = dialog(page, "Add a holiday");
      await form.getByLabel("Name", { exact: true }).fill("Year-end");
      await form.getByLabel("Date", { exact: true }).fill(kuwaitDay(0));
      await form.getByRole("button", { name: "Add holiday", exact: true }).click();
      await form.getByText("Use letters, digits and spaces only.").waitFor();
      await form.getByText("Choose a date after today.").waitFor();
      await form.getByLabel("Name", { exact: true }).fill("Staff family day");
      await form.getByLabel("Date", { exact: true }).fill(day);
      await form.getByRole("button", { name: "Add holiday", exact: true }).click();
      await toast(page, "The holiday Staff family day was added.").waitFor();
      await page.getByRole("table").getByText("Staff family day", { exact: true }).waitFor();

      await page.getByRole("button", { name: "Add a holiday", exact: true }).click();
      form = dialog(page, "Add a holiday");
      await form.getByLabel("Name", { exact: true }).fill("Second try");
      await form.getByLabel("Date", { exact: true }).fill(day);
      await form.getByRole("button", { name: "Add holiday", exact: true }).click();
      await form.getByText("This date already has a holiday: Staff family day.").waitFor();
      await form.getByRole("button", { name: "Cancel", exact: true }).click();

      await page.getByRole("button", { name: "Delete the holiday Staff family day", exact: true }).click();
      await alert(page, "Delete the holiday Staff family day?").getByRole("button", { name: "Delete holiday", exact: true }).click();
      await toast(page, "The holiday was deleted.").waitFor();
      await page.getByRole("button", { name: "Delete the holiday Staff family day", exact: true }).waitFor({ state: "detached" });
    },
  },
  {
    name: "company-setup: the owner saves the grace default and builds a group with its own grace",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/settings/grace`);
      await section(page, "Attendance grace");
      const late = page.getByLabel("Late check-in grace", { exact: true });
      await late.fill("300");
      await page.getByRole("button", { name: "Save company default", exact: true }).click();
      await page.getByText("Enter a whole number of minutes from 0 to 240 (4 hours).").waitFor();
      await late.fill("12");
      await page.getByRole("button", { name: "Save company default", exact: true }).click();
      await toast(page, "Grace configuration updated successfully.").waitFor();

      await page.goto(`${base}/en/company/settings/grace/groups/${GATE_GROUP}`);
      await page.getByRole("heading", { name: "فريق البوابات الرئيسية في المجمعات السكنية" }).first().waitFor();
      await page.getByRole("button", { name: "Add a person", exact: true }).click();
      const add = dialog(page, "Add a person to فريق البوابات الرئيسية في المجمعات السكنية");
      // Someone in another group is listed with that group, and the server refuses them.
      await add.getByLabel("Person", { exact: true }).selectOption({ label: "Khaled Fahad Al Kandari (in Night shift patrol team)" });
      await add.getByRole("button", { name: "Add to group", exact: true }).click();
      await add.getByText("is already in the group Night shift patrol team").waitFor();
      await add.getByLabel("Person", { exact: true }).selectOption({ label: "Joseph Thomas Kurian" });
      await add.getByRole("button", { name: "Add to group", exact: true }).click();
      await toast(page, "Member added to the group.").waitFor();
      await page.getByRole("cell", { name: "Joseph Thomas Kurian", exact: true }).waitFor();

      await page.getByRole("button", { name: "Set grace", exact: true }).click();
      const grace = dialog(page, "Grace for فريق البوابات الرئيسية في المجمعات السكنية");
      await grace.getByLabel("Late check-in grace", { exact: true }).fill("25");
      await grace.getByLabel("Early check-out grace", { exact: true }).fill("10");
      await grace.getByRole("button", { name: "Save grace", exact: true }).click();
      await toast(page, "Grace configuration created successfully.").waitFor();
      await page.getByText("Late: 25 minutes · Early: 10 minutes").first().waitFor();

      // Who gets what: Joseph now follows the group.
      await page.goto(`${base}/en/company/settings/grace?view=check`);
      await page.getByLabel("Person", { exact: true }).selectOption({ label: "Joseph Thomas Kurian" });
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await page.getByText("Grace for Joseph Thomas Kurian today").waitFor();
      await page.getByText("Group: فريق البوابات الرئيسية في المجمعات السكنية.").waitFor();
    },
  },
  {
    name: "company-setup: limited staff see only the profile requests and holidays they may see, without buttons",
    async run({ page, base }) {
      await signInAs(page, base, people.recordsDesk);
      await page.goto(`${base}/en/company/profile-requests?companyStatus=pending`);
      await page.getByRole("heading", { name: "Profile change requests", level: 1 }).waitFor();
      await page.getByRole("button", { name: /^View the changes asked by/ }).first().click();
      const review = page.getByRole("dialog");
      await review.getByText("Asked for").first().waitFor();
      assert.equal(await review.getByRole("button", { name: "Approve", exact: true }).count(), 0);
      await review.getByRole("button", { name: "Close", exact: true }).last().click();

      const nav = page.getByRole("navigation", { name: "Main" }).first();
      assert.equal(await nav.getByRole("link", { name: "Account deletions", exact: true }).count(), 0);
      await page.goto(`${base}/en/company/delete-requests`);
      await page.getByText("Your role does not include").or(page.getByText("You do not have access")).first().waitFor();

      // Settings open on the one section the role allows: holidays, read only.
      await page.goto(`${base}/en/company/settings`);
      await page.waitForURL(/\/en\/company\/settings\/holidays/);
      await page.getByText("You can see the holidays. Your role cannot add or delete them.").waitFor();
      assert.equal(await page.getByRole("button", { name: "Add a holiday", exact: true }).count(), 0);
      assert.equal(await page.getByRole("link", { name: "Common settings", exact: true }).count(), 0);
    },
  },
  {
    name: "company-setup: site management has no setup pages",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      for (const path of ["/en/company/settings", "/en/company/profile-requests", "/en/company/delete-requests"]) {
        await page.goto(`${base}${path}`);
        await page.waitForURL(/\/en\/site\/dashboard$/);
      }
      assert.equal(await page.getByRole("link", { name: "Company settings", exact: true }).count(), 0);
      assert.equal(await page.getByRole("link", { name: "Profile changes", exact: true }).count(), 0);
    },
  },
];

export default tests;
