/**
 * Policies in the Company and Site panels (batch C8b), against the practice data in
 * mock/data/company-policies.mjs (27 policies of Al Bayan; people and sites from company-shell.mjs
 * and company-comms.mjs; password Maham@12345). The Admin's policies are in mock/data/content.mjs.
 */
import assert from "node:assert/strict";

import { signIn } from "../lib/accounts.mjs";

const PASSWORD = "Maham@12345";
const people = {
  owner: { email: "nawaf.owner@albayan-security.example" },
  /** "Policy desk": sees, adds, edits, shows and hides the company's policies; no delete. */
  policyDesk: { email: "reem.policies@albayan-security.example" },
  /** "Leave desk": no policy key; reads what was sent to her role or to every role. */
  leaveDesk: { email: "haya.staff@albayan-security.example" },
  site: { email: "sharq.site@albayan-security.example" },
};
const LANGS = ["English", "Arabic", "Hindi", "Urdu"];
/** "Overtime approval and payment": for the Operations Manager role, from the Overtime template. */
const OVERTIME = "67c8b2000000000000000006";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();
const signInAs = (page, base, person) => signIn(page, base, { email: person.email }, { password: PASSWORD });
const tab = (page, name) => page.getByRole("tab", { name: new RegExp(`^${name}`) });
const noAccess = (page) => page.getByRole("heading", { name: "You don't have access to this page" });
const menu = (page) => page.getByRole("navigation").first();

async function writeRich(page, label, words) {
  const editor = page.getByRole("textbox", { name: label, exact: true });
  await editor.click();
  await page.keyboard.type(words);
}

async function switchTo(page, base, person) {
  await page.context().clearCookies();
  await signInAs(page, base, person);
}

const tests = [
  {
    name: "company-policies: the owner adds a policy for staff roles from a template",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/dashboard`);
      await menu(page).getByRole("link", { name: "Policies", exact: true }).click();
      await page.waitForURL(/\/en\/company\/policies$/);
      await page.getByText("27 policies", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Add policy" }).click();
      await page.waitForURL(/\/en\/company\/policies\/new/);

      // Nothing chosen yet: every problem shows at once.
      await page.getByRole("button", { name: "Review and save" }).click();
      await page.getByText("Choose who should get this.").waitFor();
      await page.getByRole("heading", { name: "Start from a template" }).waitFor();
      await page.getByRole("searchbox", { name: "Find a template" }).fill("conduct");
      await page.getByLabel("Policy template", { exact: true }).selectOption({ label: "Code of conduct for guards on duty at client sites (CODE_OF_CONDUCT)" });
      assert.equal(await page.getByRole("textbox", { name: "Title", exact: true }).inputValue(), "Code of conduct for guards on duty at client sites");
      await page.getByRole("radio", { name: /^Our staff/ }).check({ force: true });
      await page.getByRole("button", { name: "Review and save" }).click();
      await page.getByText("Tick at least one role.").waitFor();
      await page.getByRole("checkbox", { name: "Supervisor", exact: true }).check({ force: true });
      for (const lang of LANGS) {
        await tab(page, lang).click();
        await writeRich(page, "Text", `Greet every visitor and stay at your post (${lang}).`);
      }
      await page.getByRole("button", { name: "Review and save" }).click();
      let review = page.getByRole("dialog", { name: "Ready to save?" });
      await review.getByText("our staff with these roles: Supervisor", { exact: false }).waitFor();
      await review.getByRole("button", { name: "Save now" }).click();
      // The company already sent this template to every staff role: the server's refusal in our words.
      await page.getByText("This template was already sent to every staff role.", { exact: false }).first().waitFor();

      await page.getByRole("searchbox", { name: "Find a template" }).fill("privacy");
      await page.getByLabel("Policy template", { exact: true }).selectOption({ label: "Privacy policy (PRIVACY)" });
      await page.getByRole("button", { name: "Review and save" }).click();
      review = page.getByRole("dialog", { name: "Ready to save?" });
      await review.getByRole("button", { name: "Save now" }).click();
      await page.waitForURL(/\/en\/company\/policies$/);
      await toast(page, "Policy added.").waitFor();
      await page.getByText("28 policies", { exact: true }).waitFor();

      const row = page.getByRole("row").filter({ hasText: "Privacy policy" });
      await row.getByRole("link", { name: "Code of conduct for guards on duty at client sites", exact: true }).click();
      await page.getByRole("heading", { name: "Code of conduct for guards on duty at client sites", level: 1 }).waitFor();
      await page.getByText("Our staff: Supervisor", { exact: true }).waitFor();
      await page.getByText("Privacy policy", { exact: true }).waitFor();
    },
  },
  {
    name: "company-policies: the owner edits, hides and deletes policies",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/policies/${OVERTIME}/edit`);
      // The saved role is ticked; the template cannot change.
      await page.getByText("Policy template: Overtime. It cannot be changed.").waitFor();
      assert.equal(await page.getByRole("checkbox", { name: "Operations Manager", exact: true }).isChecked(), true);
      await page.getByRole("checkbox", { name: "HR", exact: true }).check({ force: true });
      const title = page.getByRole("textbox", { name: "Title", exact: true });
      await title.fill("x");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("The title needs at least 2 characters.").first().waitFor();
      await title.fill("Overtime approval, payment and rest days");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.waitForURL(/\/en\/company\/policies$/);
      await toast(page, "Policy saved.").waitFor();

      // Hiding asks first and names the policy; the safe choice comes first.
      await page.getByRole("button", { name: "Hide Overtime approval, payment and rest days" }).click();
      const hide = page.getByRole("dialog", { name: "Hide “Overtime approval, payment and rest days”?" });
      await hide.getByRole("button", { name: "Keep showing" }).click();
      await hide.waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Hide Overtime approval, payment and rest days" }).click();
      await hide.getByRole("button", { name: "Hide policy" }).click();
      await toast(page, "The policy is hidden.").waitFor();
      await page.getByRole("button", { name: "Show Overtime approval, payment and rest days" }).waitFor();

      // Filters live in the address; nothing hidden is for site supervisors.
      await page.getByLabel("Status", { exact: true }).selectOption({ label: "Hidden" });
      await page.waitForURL(/status=off/);
      await page.getByText("8 policies", { exact: true }).waitFor();
      await page.getByLabel("Who it is for", { exact: true }).selectOption({ label: "Our site supervisors" });
      await page.waitForURL(/audience=site_supervisor/);
      await page.getByText("No policies match these filters.").waitFor();
      await page.getByRole("button", { name: "Clear filters" }).first().click();
      await page.getByText("27 policies", { exact: true }).waitFor();

      // Delete from the details page.
      await page.goto(`${base}/en/company/policies/${OVERTIME}`);
      await page.getByRole("heading", { name: "Overtime approval, payment and rest days", level: 1 }).waitFor();
      await page.getByText("Our staff: Operations Manager and HR", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      const remove = page.getByRole("dialog", { name: "Delete “Overtime approval, payment and rest days”?" });
      await remove.getByRole("button", { name: "Delete policy" }).click();
      await page.waitForURL(/\/en\/company\/policies$/);
      await toast(page, "Policy deleted.").waitFor();
      await page.getByText("26 policies", { exact: true }).waitFor();

      // What Admin sent to company owners.
      await page.getByRole("radio", { name: "Sent to me" }).check({ force: true });
      await page.waitForURL(/view=assigned/);
      await page.getByText("7 policies", { exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add policy" }).count(), 0);
    },
  },
  {
    name: "company-policies: Policy desk staff cannot delete; Leave desk staff only read",
    async run({ page, base }) {
      await signInAs(page, base, people.policyDesk);
      await page.goto(`${base}/en/company/policies`);
      await page.getByText("27 policies", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Add policy" }).waitFor();
      await page.getByRole("button", { name: /^Hide / }).first().waitFor();
      assert.equal(await page.getByRole("button", { name: /^Delete / }).count(), 0);
      await page.goto(`${base}/en/company/policies/${OVERTIME}`);
      await page.getByRole("link", { name: "Edit", exact: true }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Delete", exact: true }).count(), 0);

      await switchTo(page, base, people.leaveDesk);
      await menu(page).getByRole("link", { name: "Policies", exact: true }).click();
      await page.waitForURL(/\/en\/company\/policies$/);
      await page.getByText("6 policies", { exact: true }).waitFor();
      assert.equal(await page.getByRole("radio", { name: "Our policies" }).count(), 0);
      assert.equal(await page.getByRole("link", { name: "Add policy" }).count(), 0);
      // Sent to her role this week and not opened yet.
      const card = page.getByRole("listitem").filter({ hasText: "Leave requests during Ramadan and Eid" });
      await card.getByText("New", { exact: true }).waitFor();
      await card.getByRole("link", { name: "Read Leave requests during Ramadan and Eid" }).click();
      await page.getByRole("heading", { name: "Leave requests during Ramadan and Eid", level: 1 }).waitFor();
      await page.getByText("Sent by Nawaf Nasser Al Suwaidan on", { exact: false }).waitFor();
      await page.getByRole("link", { name: "Policies", exact: true }).first().waitFor();
      // The browser notes the opened policy once the page is ready (a person reads it for longer).
      await page.waitForFunction(() => Object.keys(localStorage).some((key) => key.startsWith("maham.policies.read.")));
      await page.goto(`${base}/en/company/policies`);
      await page.getByRole("listitem").filter({ hasText: "Leave requests during Ramadan and Eid" }).getByRole("link", { name: /^Read / }).waitFor();
      // The server draws the list without that note; the browser then takes the mark away.
      await page.getByRole("listitem").filter({ hasText: "Leave requests during Ramadan and Eid" }).getByText("New", { exact: true }).waitFor({ state: "detached" });
      await page.getByRole("searchbox", { name: "Search policies" }).fill("no policy has these words");
      await page.getByText("No policies match this search.").waitFor();

      await page.goto(`${base}/en/company/policies/new`);
      await noAccess(page).waitFor();
      await page.goto(`${base}/en/company/policies/${OVERTIME}/edit`);
      await noAccess(page).waitFor();
    },
  },
  {
    name: "company-policies: site management reads the policies sent to its site",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      await menu(page).getByRole("link", { name: "Policies", exact: true }).click();
      await page.waitForURL(/\/en\/site\/policies$/);
      await page.getByText("8 policies", { exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add policy" }).count(), 0);
      await page.getByRole("link", { name: /^Read Uniform and appearance on duty/ }).click();
      await page.waitForURL(/\/en\/site\/policies\/[a-f\d]{24}/);
      await page.getByRole("heading", { name: /^Uniform and appearance on duty/, level: 1 }).waitFor();
      // Every language, one at a time.
      await page.getByRole("radio", { name: "Arabic" }).check({ force: true });
      await page.getByRole("heading", { name: /^الزي الرسمي والمظهر/ }).first().waitFor();
      assert.equal(await page.getByRole("link", { name: "Edit", exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Delete", exact: true }).count(), 0);

      await page.goto(`${base}/ar/site/policies`);
      await page.getByRole("heading", { name: "السياسات", level: 1 }).waitFor();
    },
  },
];

export default tests;
