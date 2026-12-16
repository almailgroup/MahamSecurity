/**
 * News, announcements, policies, sending notifications and emails, website pages and incident types
 * (batch W4), against the practice server's data in mock/data/content.mjs.
 */
import assert from "node:assert/strict";

import { accounts, signIn } from "../lib/accounts.mjs";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();

/** Opens a language tab ("English", "Arabic", …) of the form. */
const tab = (page, name) => page.getByRole("tab", { name: new RegExp(`^${name}`) });

/** Types into the rich text editor that is labelled `label` (the one in the open tab). */
async function writeRich(page, label, words) {
  const editor = page.getByRole("textbox", { name: label, exact: true });
  await editor.click();
  await page.keyboard.type(words);
}

const LANGS = ["English", "Arabic", "Hindi", "Urdu"];

const tests = [
  {
    name: "content: adds news with a file, opens it and edits it",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/news`);
      await page.getByRole("link", { name: "Add news" }).click();
      await page.waitForURL(/\/en\/news\/new/);

      // Nothing filled in: every problem is named, and the count is shown.
      await page.getByRole("button", { name: "Review and save" }).click();
      await page.getByText("Choose who should get this.").waitFor();
      await page.getByText("Enter the title.").waitFor();
      await page.getByText("Write the text.").waitFor();
      await page.getByText("Fix 3 problems before saving.").waitFor();

      await page.getByRole("radio", { name: /^Employees/ }).check({ force: true });
      await page.getByRole("textbox", { name: "Title", exact: true }).fill("Night patrol checklist for all sites");
      await writeRich(page, "Text", "Walk every floor twice and sign the sheet at the gate.");
      // An optional language that is started must be finished.
      await tab(page, "Arabic").click();
      await page.getByRole("textbox", { name: /^Title/ }).fill("قائمة الدورية الليلية");
      await page.getByRole("button", { name: "Review and save" }).click();
      await page.getByText("Write the text.").waitFor();
      await writeRich(page, "Text", "مر على كل طابق مرتين.");

      await page.locator("input[type=file]").setInputFiles({ name: "patrol-rota.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 rota") });
      await page.getByText("patrol-rota.pdf", { exact: true }).waitFor();

      await page.getByRole("button", { name: "Review and save" }).click();
      const review = page.getByRole("dialog", { name: "Ready to save?" });
      await review.getByText("It will show to every employee (guard), in English and Arabic.").waitFor();
      assert.deepEqual(await review.getByRole("button").allInnerTexts(), ["Go back and change", "Save now"]);
      await review.getByRole("button", { name: "Save now" }).click();

      await page.waitForURL(/\/en\/news$/);
      await toast(page, "News added.").waitFor();
      await page.getByRole("searchbox", { name: "Search" }).fill("Night patrol");
      await page.waitForURL(/search=Night\+patrol|search=Night%20patrol/);
      await page.getByText("1 news item", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Night patrol checklist for all sites", exact: true }).click();

      await page.getByRole("heading", { name: "Night patrol checklist for all sites", level: 1 }).waitFor();
      await page.getByText("Walk every floor twice and sign the sheet at the gate.").waitFor();
      await page.getByRole("link", { name: "Open patrol-rota.pdf" }).waitFor();
      await page.getByRole("link", { name: "Edit", exact: true }).click();
      await page.waitForURL(/\/edit/);
      // Who gets it cannot change once it is saved.
      await page.getByText("Who gets it cannot be changed once it is saved.", { exact: false }).waitFor();
      await page.getByRole("textbox", { name: "Title", exact: true }).fill("Night patrol checklist, updated");
      await page.getByRole("button", { name: "Save changes" }).click();
      await toast(page, "News saved.").waitFor();
      await page.getByRole("heading", { name: "Night patrol checklist, updated", level: 1 }).waitFor();
    },
  },
  {
    name: "content: hides, shows and deletes an announcement",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/announcements?search=Parking`);
      // "Parking rules at The Avenues (2)" is listed too.
      const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: "Parking rules at The Avenues", exact: true }) });
      await row.getByRole("button", { name: "Hide Parking rules at The Avenues", exact: true }).click();
      await toast(page, "The announcement is hidden.").waitFor();
      await row.getByText("Hidden", { exact: true }).waitFor();

      await page.getByLabel("Status", { exact: true }).selectOption({ label: "Hidden" });
      await page.waitForURL(/status=off/);
      await row.getByRole("button", { name: "Show Parking rules at The Avenues", exact: true }).click();
      await toast(page, "The announcement is showing again.").waitFor();
      await page.getByRole("button", { name: "Clear filters" }).click();
      await page.waitForURL(/\/en\/announcements$/);

      await page.goto(`${base}/en/announcements?search=Parking`);
      await row.getByRole("button", { name: "Delete Parking rules at The Avenues", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Delete “Parking rules at The Avenues”?" });
      assert.deepEqual(await dialog.getByRole("button").allInnerTexts(), ["Keep announcement", "Delete announcement"]);
      await dialog.getByRole("button", { name: "Delete announcement" }).click();
      await toast(page, "Announcement deleted.").waitFor();
      await page.getByText("1 announcement", { exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Parking rules at The Avenues", exact: true }).count(), 0);
    },
  },
  {
    name: "content: adds a policy from a template in all four languages",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/policies/new`);
      await page.getByRole("searchbox", { name: "Find a template" }).fill("uniform");
      await page.getByLabel("Policy template", { exact: true }).selectOption({ label: "Uniform policy (UNIFORM)" });
      // Empty titles take the template's titles.
      assert.equal(await page.getByRole("textbox", { name: "Title", exact: true }).inputValue(), "Uniform policy");
      await page.getByRole("radio", { name: /^Site supervisors/ }).check({ force: true });
      for (const lang of LANGS) {
        await tab(page, lang).click();
        await writeRich(page, "Text", `Wear the full uniform on every shift (${lang}).`);
      }
      await page.getByRole("button", { name: "Review and save" }).click();
      const review = page.getByRole("dialog", { name: "Ready to save?" });
      await review.getByText("It will show to every site supervisor, in English, Arabic, Hindi and Urdu.").waitFor();
      await review.getByRole("button", { name: "Save now" }).click();
      await page.waitForURL(/\/en\/policies$/);
      await toast(page, "Policy added.").waitFor();
      await page.getByRole("searchbox", { name: "Search" }).fill("Wear the full uniform");
      await page.getByText("1 policy", { exact: true }).waitFor();
      const row = page.getByRole("row").filter({ hasText: "Site supervisors" });
      await row.getByRole("link", { name: "Uniform policy", exact: true }).click();
      await page.getByRole("heading", { name: "Uniform policy", level: 1 }).waitFor();
      await page.getByText("Wear the full uniform on every shift (English).").waitFor();
    },
  },
  {
    name: "content: sends a notification after a review, then sends it again",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/send-notification`);
      await page.getByRole("link", { name: "Send a notification" }).click();
      await page.waitForURL(/\/en\/send-notification\/new/);
      await page.getByRole("button", { name: "Review and send" }).click();
      await page.getByText("Fix 9 problems before sending.").waitFor();

      await page.getByRole("radio", { name: /^Companies/ }).check({ force: true });
      await page.getByRole("button", { name: "Review and send" }).click();
      await page.getByText("Tick company owners, at least one role, or both.").waitFor();
      await page.getByRole("checkbox", { name: "Company owners" }).check({ force: true });
      for (const lang of LANGS) {
        await tab(page, lang).click();
        await page.getByRole("textbox", { name: "Title", exact: true }).fill(`Uniform check ${lang}`);
        await page.getByRole("textbox", { name: "Message", exact: true }).fill(`Please check every guard's uniform today (${lang}).`);
      }
      await page.getByRole("button", { name: "Review and send" }).click();
      const review = page.getByRole("dialog", { name: "Send now?" });
      await review.getByText("It goes to the owners of every company, in English, Arabic, Hindi and Urdu.").waitFor();
      await review.getByRole("button", { name: "Send now" }).click();
      await page.waitForURL(/\/en\/send-notification$/);
      await toast(page, /Notification sent to \d+ people\./).waitFor();

      await page.getByRole("searchbox", { name: "Search" }).fill("Uniform check");
      await page.getByText("1 notification", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Send Uniform check English again" }).click();
      const again = page.getByRole("dialog", { name: "Send “Uniform check English” again?" });
      assert.deepEqual(await again.getByRole("button").allInnerTexts(), ["Do not send", "Send again"]);
      await again.getByRole("button", { name: "Send again" }).click();
      await page.getByText("2 notifications", { exact: true }).waitFor();
    },
  },
  {
    name: "content: sends an email and shows how many it reached",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/send-email/new`);
      await page.getByText("Sending to many people can take several minutes.", { exact: false }).first().waitFor();
      await page.getByRole("radio", { name: /^Site management/ }).check({ force: true });
      for (const lang of LANGS) {
        await tab(page, lang).click();
        await page.getByRole("textbox", { name: "Subject", exact: true }).fill(`New gate passes (${lang})`);
        await writeRich(page, "Message", "Collect the new gate passes from the office on Sunday.");
      }
      await page.getByRole("button", { name: "Review and send" }).click();
      const review = page.getByRole("dialog", { name: "Send now?" });
      await review.getByText("This goes to everyone of this kind in all companies.").waitFor();
      await review.getByRole("button", { name: "Send now" }).click();
      await page.waitForURL(/\/en\/send-email\/6b6/);
      await toast(page, "Email sent to 6 people.").waitFor();
      await page.getByRole("heading", { name: "New gate passes (English)", level: 1 }).waitFor();
      await page.getByText("6 sent", { exact: true }).waitFor();
    },
  },
  {
    name: "content: edits the website pages and asks for every language",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/pages`);
      await page.getByRole("link", { name: "Edit Terms and conditions" }).click();
      await page.waitForURL(/\/en\/pages\/terms/);
      await page.getByRole("button", { name: "Save page" }).click();
      // Hindi and Urdu are empty in the practice data: the first one opens with its problem.
      await page.getByText("Write the text, or add a picture.").waitFor();
      assert.equal(await tab(page, "Hindi").getAttribute("aria-selected"), "true");
      await writeRich(page, "Page text", "नियम और शर्तें");
      await tab(page, "Urdu").click();
      await writeRich(page, "Page text", "شرائط و ضوابط");
      await page.getByRole("button", { name: "Save page" }).click();
      await page.waitForURL(/\/en\/pages$/);
      await toast(page, "Terms and conditions saved.").waitFor();
      await page.getByText("Written in 4 of 4 languages").nth(1).waitFor();
    },
  },
  {
    name: "content: adds, renames and turns off incident types",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/incident-types`);
      await page.getByRole("button", { name: "Add incident type" }).click();
      const dialog = page.getByRole("dialog", { name: "Add incident type" });
      await dialog.getByRole("button", { name: "Add incident type" }).click();
      await dialog.getByText("Enter the name.").first().waitFor();
      await dialog.getByLabel("Name in English").fill("Gate left open");
      await dialog.getByLabel("Name in Arabic").fill("بوابة مفتوحة");
      await dialog.getByLabel("Name in Hindi").fill("गेट खुला");
      await dialog.getByLabel("Name in Urdu").fill("گیٹ کھلا");
      await dialog.getByRole("button", { name: "Add incident type" }).click();
      // The server's name rule refuses Hindi vowel signs: the form says so before sending.
      await dialog.getByText("The server does not accept vowel signs", { exact: false }).waitFor();
      await dialog.getByLabel("Name in Hindi").fill("गलत गट");
      await dialog.getByRole("button", { name: "Add incident type" }).click();
      await toast(page, "Incident type created successfully.").waitFor();

      await page.getByRole("searchbox", { name: "Search" }).fill("Gate left");
      await page.getByText("1 incident type", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Edit Gate left open" }).click();
      const edit = page.getByRole("dialog", { name: "Edit Gate left open" });
      await edit.getByLabel("Name in English").fill("Gate left unlocked");
      await edit.getByRole("button", { name: "Save changes" }).click();
      await toast(page, "Incident type updated successfully.").waitFor();
      await page.getByRole("button", { name: "Turn off Gate left unlocked" }).click();
      await toast(page, "Incident type deactivated successfully.").waitFor();
      await page.getByRole("row", { name: /Gate left unlocked/ }).getByText("Off", { exact: true }).waitFor();

      // A type that reports use cannot be turned off; the server says why.
      await page.getByRole("searchbox", { name: "Search" }).fill("Theft");
      await page.getByRole("button", { name: "Turn off Theft" }).click();
      await page.getByText("Cannot deactivate this type because it is used by an incident report.").first().waitFor();
    },
  },
  {
    name: "content: a content editor without add or edit rights reads only",
    async run({ page, base }) {
      await signIn(page, base, accounts.contentEditor);
      const menu = page.getByRole("navigation", { name: "Main menu" });
      await menu.getByRole("link", { name: "News" }).waitFor();
      assert.equal(await menu.getByRole("link", { name: "Incident types" }).count(), 0);

      await page.goto(`${base}/en/news`);
      await page.getByRole("link", { name: /^Open / }).first().waitFor();
      assert.equal(await page.getByRole("link", { name: "Add news" }).count(), 0);
      assert.equal(await page.getByRole("button", { name: /^Delete / }).count(), 0);

      // The page opens with the old key, but listing needs another one: say which.
      await page.goto(`${base}/en/policies`);
      await page.getByText("admin_policy_List", { exact: false }).waitFor();

      await page.goto(`${base}/en/pages/privacy`);
      await page.getByText("You can read this page.", { exact: false }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Save page" }).count(), 0);

      await page.goto(`${base}/en/news/new`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
    },
  },
];

export default tests;
