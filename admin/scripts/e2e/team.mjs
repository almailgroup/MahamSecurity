/**
 * Sub admins, roles and permissions, account delete requests and settings (batch W3), against the
 * practice server's data in mock/data/team.mjs, delete-requests.mjs and admin-settings.mjs.
 */
import assert from "node:assert/strict";

import { accounts, PASSWORD, signIn } from "../lib/accounts.mjs";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();

/** The visible "N of M permissions selected" line as numbers. */
async function selectedCount(page) {
  const text = await page.getByText(/^\d+ of \d+ permissions selected$/).innerText();
  const [selected, total] = text.match(/\d+/g).map(Number);
  return { selected, total };
}

const tests = [
  {
    name: "team: adds a sub admin with a role, who can then sign in with it",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/sub-admins`);
      await page.getByRole("link", { name: "Add a sub admin" }).click();
      await page.waitForURL(/\/en\/sub-admins\/new/);

      // Nothing filled in: every problem is named next to its field.
      await page.getByRole("button", { name: "Add sub admin" }).click();
      await page.getByText("Enter the full name.").waitFor();
      await page.getByText("Enter the email address.").waitFor();
      await page.getByText("Choose a role.").waitFor();

      await page.getByLabel("Full name").fill("Kawthar Al Rashed");
      await page.getByLabel("Email address").fill("kawthar.rashed@example.com");
      await page.getByRole("textbox", { name: "Mobile number" }).fill("97009988");
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByRole("radio", { name: /^Team viewer/ }).check({ force: true });
      await page.getByRole("button", { name: "Add sub admin" }).click();

      await page.waitForURL(/\/en\/sub-admins$/);
      await toast(page, "Kawthar Al Rashed is added as a sub admin.").waitFor();
      await page.getByRole("searchbox", { name: "Search" }).fill("  Kawthar ");
      await page.waitForURL(/search=Kawthar/);
      await page.getByText("1 sub admin", { exact: true }).waitFor();
      const row = page.getByRole("row", { name: /Kawthar Al Rashed/ });
      await row.getByText("Team viewer").waitFor();
      await row.getByText("+965 97009988").waitFor();

      await page.context().clearCookies();
      await signIn(page, base, { email: "kawthar.rashed@example.com" });
      const menu = page.getByRole("navigation", { name: "Main menu" });
      await menu.getByRole("link", { name: "Sub admins" }).waitFor();
    },
  },
  {
    name: "team: edits a sub admin, turns the account off and deletes it",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/sub-admins?search=Shatti`);
      await page.getByRole("link", { name: "Edit Ghanim Al Shatti" }).click();
      await page.waitForURL(/\/edit/);
      await page.getByRole("heading", { name: "Edit Ghanim Al Shatti" }).waitFor();
      await page.getByLabel("Full name").fill("Ghanim Fahad Al Shatti");
      await page.getByRole("radio", { name: /^Support desk/ }).check({ force: true });
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.waitForURL(/\/en\/sub-admins\?search=Shatti$/);
      await toast(page, "The changes to Ghanim Fahad Al Shatti are saved.").waitFor();
      const row = page.getByRole("row", { name: /Ghanim Fahad Al Shatti/ });
      await row.getByText("Support desk").waitFor();

      await row.getByRole("button", { name: "Turn off Ghanim Fahad Al Shatti" }).click();
      const off = page.getByRole("dialog", { name: "Turn off the account of Ghanim Fahad Al Shatti?" });
      // The safe choice comes first.
      assert.deepEqual(await off.getByRole("button").allInnerTexts(), ["Keep it on", "Turn off account"]);
      await off.getByRole("button", { name: "Turn off account" }).click();
      await toast(page, "The account of Ghanim Fahad Al Shatti is turned off.").waitFor();
      await row.getByText("Turned off").waitFor();
      await row.getByRole("button", { name: "Turn on Ghanim Fahad Al Shatti" }).waitFor();

      await row.getByRole("link", { name: "Ghanim Fahad Al Shatti", exact: true }).click();
      await page.getByRole("heading", { name: "Ghanim Fahad Al Shatti" }).waitFor();
      await page.getByRole("button", { name: "Delete sub admin" }).click();
      const remove = page.getByRole("dialog", { name: "Delete the sub admin Ghanim Fahad Al Shatti?" });
      await remove.getByRole("button", { name: "Delete sub admin" }).click();
      await page.waitForURL(/\/en\/sub-admins(\?.*)?$/);
      await toast(page, "Ghanim Fahad Al Shatti is deleted.").waitFor();
      await page.getByText("No sub admins match these filters.").waitFor();
    },
  },
  {
    name: "team: adds a role with the permission editor, edits, turns off and deletes it",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/roles`);
      await page.getByRole("link", { name: "Add a role" }).click();
      await page.waitForURL(/\/en\/roles\/new/);

      await page.getByRole("button", { name: "Add role" }).click();
      await page.getByText("Enter a role name.").waitFor();
      await page.getByText("Tick at least one permission.").waitFor();

      await page.getByLabel("Role name").fill("Weekend supervisors");
      const { total } = await selectedCount(page);
      await page.getByRole("searchbox", { name: "Find a permission" }).fill("company");
      const company = page.getByRole("region", { name: "Company", exact: true });
      await company.getByRole("button", { name: "Select all in this group: Company" }).click();
      const picked = (await selectedCount(page)).selected;
      assert.ok(picked > 0, "select all in the group ticks something");
      await company.getByText(`${picked} of ${picked} selected`).waitFor();
      await page.getByRole("searchbox", { name: "Find a permission" }).fill("");
      await page.getByRole("checkbox", { name: "View settings" }).check({ force: true });
      assert.deepEqual(await selectedCount(page), { selected: picked + 1, total });
      await page.getByRole("button", { name: "Add role" }).click();

      await page.waitForURL(/\/en\/roles$/);
      await toast(page, "The role Weekend supervisors is added.").waitFor();
      await page.getByRole("searchbox", { name: "Search" }).fill("Weekend");
      await page.waitForURL(/search=Weekend/);
      const row = page.getByRole("row", { name: /Weekend supervisors/ });
      await row.getByText("Can manage Company; can see Setting.").waitFor();

      await row.getByRole("link", { name: "Edit Weekend supervisors" }).click();
      await page.getByRole("heading", { name: "Edit the role Weekend supervisors" }).waitFor();
      await page.getByText(`${picked + 1} of ${total} permissions selected`).waitFor();
      await page.getByRole("checkbox", { name: "Change settings" }).check({ force: true });
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.waitForURL(/\/en\/roles\?search=Weekend$/);
      await toast(page, "The changes to the role Weekend supervisors are saved.").waitFor();

      await row.getByRole("button", { name: "Turn off Weekend supervisors" }).click();
      const off = page.getByRole("dialog", { name: "Turn off the role Weekend supervisors?" });
      await off.getByText("Nobody has this role yet.").waitFor();
      await off.getByRole("button", { name: "Turn off role" }).click();
      await toast(page, "The role Weekend supervisors is turned off.").waitFor();
      await row.getByText("Turned off").waitFor();

      await row.getByRole("button", { name: "Delete Weekend supervisors" }).click();
      const remove = page.getByRole("dialog", { name: "Delete the role Weekend supervisors?" });
      await remove.getByRole("button", { name: "Delete role" }).click();
      await toast(page, "The role Weekend supervisors is deleted.").waitFor();
      await page.getByText("No roles match these filters.").waitFor();

      // A role that people still have cannot be deleted: the reason is given at once.
      await page.goto(`${base}/en/roles?search=Team+viewer`);
      await page.getByRole("button", { name: "Delete Team viewer" }).first().click();
      await toast(page, "You cannot delete this role while 1 person has it. Give them another role first.").waitFor();
    },
  },
  {
    name: "team: approves a company delete request after typing its name, rejects another with a reason",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/delete-requests`);
      const tabs = page.getByRole("navigation", { name: "Requests from" });
      await tabs.getByRole("link", { name: /Companies.*6 waiting for a decision/ }).waitFor();
      await tabs.getByRole("link", { name: /Sub admins.*2 waiting for a decision/ }).waitFor();
      await page.getByText("6 requests", { exact: true }).waitFor();
      await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: /Account delete requests/ }).filter({ hasText: "8" }).waitFor();

      await page.getByRole("button", { name: "Approve: Gulf Shield Security Co." }).click();
      const approve = page.getByRole("dialog", { name: "Delete the company Gulf Shield Security Co. and everything in it?" });
      // How many employee and site accounts go with it (counted from the companies area's lists).
      await approve.getByText(/^(\d+|no) employee accounts?$/).waitFor();
      await approve.getByText(/^(\d+|no) site accounts?$/).waitFor();
      await approve.getByRole("textbox").fill("Gulf Shield");
      await approve.getByRole("button", { name: "Approve and delete" }).click();
      await approve.getByText("Type the name exactly as shown: Gulf Shield Security Co.").waitFor();
      await approve.getByRole("textbox").fill("gulf shield security co.");
      await approve.getByRole("button", { name: "Approve and delete" }).click();
      await toast(page, "The request from Gulf Shield Security Co. is approved. The company and its accounts are deleted.").waitFor();

      await page.getByRole("button", { name: "Reject: Al Noor Guarding Services" }).click();
      const reject = page.getByRole("dialog", { name: "Reject the request from Al Noor Guarding Services?" });
      await reject.getByRole("button", { name: "Reject request" }).click();
      await reject.getByText("Write why you are rejecting the request.").waitFor();
      await reject.getByLabel("Reason for rejecting").fill("Please pay the last invoice first.");
      await reject.getByRole("button", { name: "Reject request" }).click();
      await toast(page, "The request from Al Noor Guarding Services is rejected.").waitFor();

      await tabs.getByRole("link", { name: /Companies.*4 waiting for a decision/ }).waitFor();
      // The menu badge (company and sub admin requests waiting) follows: 8 before, 6 now.
      const menuItem = page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: /Account delete requests/ });
      await menuItem.filter({ hasText: "6" }).waitFor();
      await page.getByText("4 requests", { exact: true }).waitFor();
      await page.getByLabel("Show").selectOption("rejected");
      await page.waitForURL(/status=rejected/);
      await page.getByRole("table").getByText("Reason: Please pay the last invoice first.").waitFor();
      await page.getByRole("button", { name: "Clear filters" }).or(page.getByRole("link", { name: "Clear filters" })).first().click();
      await page.waitForURL(/\/en\/delete-requests(\?who=company)?$/);
    },
  },
  {
    name: "team: approves a sub admin's delete request",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/delete-requests?who=sub-admin`);
      await page.getByRole("link", { name: "Reem Al Bloushi" }).waitFor();
      await page.getByRole("button", { name: "Approve: Reem Al Bloushi" }).click();
      const dialog = page.getByRole("dialog", { name: "Delete the account of Reem Al Bloushi?" });
      await dialog.getByRole("button", { name: "Approve and delete" }).click();
      await toast(page, "The request from Reem Al Bloushi is approved. The account is deleted.").waitFor();
      await page.getByRole("navigation", { name: "Requests from" }).getByRole("link", { name: /Sub admins.*1 waiting for a decision/ }).waitFor();
    },
  },
  {
    name: "team: saves settings in hours and days and keeps the reminder before the hand-back",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/settings`);
      const reminder = page.getByRole("group", { name: "Remind the sub admin after" });
      const escalation = page.getByRole("group", { name: "Give the ticket back after" });
      const chat = page.getByRole("group", { name: "Messages can be changed for" });
      // 1440 and 2880 minutes are shown as whole days, 15 minutes as minutes.
      assert.equal(await reminder.getByLabel("Number").inputValue(), "1");
      assert.equal(await reminder.getByLabel("Unit").inputValue(), "days");
      assert.equal(await escalation.getByLabel("Number").inputValue(), "2");
      assert.equal(await chat.getByLabel("Number").inputValue(), "15");

      await reminder.getByLabel("Number").fill("3");
      await page.getByRole("button", { name: "Save settings" }).click();
      await page.getByText("The reminder must come before the ticket is given back.", { exact: false }).first().waitFor();

      await reminder.getByLabel("Number").fill("6");
      await reminder.getByLabel("Unit").selectOption("hours");
      await chat.getByLabel("Number").fill("1");
      await chat.getByLabel("Unit").selectOption("hours");
      await page.getByRole("button", { name: "Save settings" }).click();
      await toast(page, "The settings are saved.").waitFor();

      await page.reload();
      assert.equal(await page.getByRole("group", { name: "Remind the sub admin after" }).getByLabel("Number").inputValue(), "6");
      assert.equal(await page.getByRole("group", { name: "Remind the sub admin after" }).getByLabel("Unit").inputValue(), "hours");
      assert.equal(await page.getByRole("group", { name: "Messages can be changed for" }).getByLabel("Number").inputValue(), "1");
      assert.equal(await page.getByRole("group", { name: "Messages can be changed for" }).getByLabel("Unit").inputValue(), "hours");
    },
  },
  {
    name: "team: a sub admin who may only look sees sub admins, roles and settings without changing them",
    async run({ page, base }) {
      await signIn(page, base, accounts.viewer);
      await page.goto(`${base}/en/sub-admins?search=Salem`);
      const row = page.getByRole("row", { name: /Salem Al Ajmi/ });
      await row.getByText("You", { exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add a sub admin" }).count(), 0);
      assert.equal(await page.getByRole("button", { name: /^Turn (off|on) / }).count(), 0);
      await page.goto(`${base}/en/sub-admins?search=Hessa`);
      assert.equal(await page.getByRole("link", { name: /^Edit / }).count(), 0);
      await page.getByRole("link", { name: "Open Hessa Al Mutawa" }).click();
      await page.getByRole("heading", { name: "Hessa Al Mutawa" }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Delete sub admin" }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Change password" }).count(), 0);
      await page.goto(`${base}/en/sub-admins/new`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();

      await page.goto(`${base}/en/roles?search=viewer`);
      await page.getByRole("row", { name: /Team viewer/ }).getByText("Your role").waitFor();
      assert.equal(await page.getByRole("link", { name: "Add a role" }).count(), 0);
      assert.equal(await page.getByRole("button", { name: /^(Turn (off|on)|Delete) / }).count(), 0);
      assert.equal(await page.getByRole("link", { name: /^Edit / }).count(), 0);
      await page.goto(`${base}/en/roles/66a1b2c3d4e5f60718293b05/edit`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();

      await page.goto(`${base}/en/settings`);
      await page.getByText("You can look at these settings but not change them", { exact: false }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Save settings" }).count(), 0);
      assert.ok(await page.getByRole("group", { name: "Remind the sub admin after" }).getByLabel("Number").isDisabled());

      // Company requests are for every sub admin (the server has no permission for them); sub admin
      // requests only for the platform owner, so there are no tabs.
      await page.goto(`${base}/en/delete-requests`);
      await page.getByRole("button", { name: "Approve: Gulf Shield Security Co." }).waitFor();
      assert.equal(await page.getByRole("navigation", { name: "Requests from" }).count(), 0);
      await page.goto(`${base}/en/delete-requests?who=sub-admin`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
    },
  },
];

export default tests;
