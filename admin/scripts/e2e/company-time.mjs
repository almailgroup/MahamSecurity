/**
 * Time and attendance in the Company and Site panels (batch C3), against the practice data in
 * mock/data/company-time.mjs (people and sites from company-shell.mjs, password Maham@12345).
 * The ids below are the practice data's own (they are made in order, so they stay the same).
 */
import assert from "node:assert/strict";

import { signIn } from "../lib/accounts.mjs";

const PASSWORD = "Maham@12345";
const people = {
  owner: { email: "nawaf.owner@albayan-security.example" },
  scheduleDesk: { email: "fahad.schedules@albayan-security.example" },
  site: { email: "sharq.site@albayan-security.example" },
};
/** Khaled Fahad Al Kandari at Sharq Pearl Residence, yesterday: one check-in, nothing waiting. */
const KHALED_YESTERDAY = "67c340000000000000000009";
/** Mohammed Rafiq Ansari at Salmiya Gate Offices, today (another site than Sharq). */
const SALMIYA_TODAY = "67c340000000000000000004";
/** Late check-ins the site has decided on and the company has not: Dil Bahadur Gurung and Prakash Kumar Shrestha. */
const DECIDABLE = ["67c360000000000000000001", "67c360000000000000000006"];
/** Dil Bahadur Gurung's late check-in at Sharq Pearl Residence. */
const SHARQ_REQUEST = DECIDABLE[0];

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();
const dialog = (page, name) => page.getByRole("dialog", { name });

/** A company day (Kuwait) `offset` days from today, as YYYY-MM-DD. */
const kuwaitDay = (offset) => new Date(Date.now() + 3 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

const signInAs = (page, base, person) => signIn(page, base, { email: person.email }, { password: PASSWORD });

const tests = [
  {
    name: "company-time: adds, edits, turns off and deletes a shift",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/shifts`);
      await page.getByRole("heading", { name: "Shifts", level: 1 }).waitFor();
      await page.getByRole("button", { name: "Add shift" }).first().click();
      const add = dialog(page, "Add shift");
      await add.getByRole("button", { name: "Add shift" }).click();
      await add.getByText("Choose a site.").waitFor();
      await add.getByText("Enter the shift name.").waitFor();
      await add.getByLabel("Site", { exact: true }).selectOption({ label: "Jabriya Clinic Block C" });
      await add.getByLabel("Shift name", { exact: true }).fill("Harbour night watch");
      await add.getByLabel("Starts at", { exact: true }).fill("21:00");
      await add.getByLabel("Ends at", { exact: true }).fill("05:00");
      await add.getByRole("button", { name: "Add shift" }).click();
      await toast(page, "Harbour night watch was added.").waitFor();

      await page.getByLabel("Search shifts or sites").fill("Harbour");
      await page.waitForURL(/search=Harbour/);
      await page.getByRole("button", { name: "Open Harbour night watch" }).click();
      await dialog(page, "Harbour night watch").getByText("Ends the next day").first().waitFor();
      await dialog(page, "Harbour night watch").getByRole("button", { name: "Edit" }).click();
      const edit = dialog(page, "Edit Harbour night watch");
      await edit.getByLabel("Shift name", { exact: true }).fill("Harbour night patrol");
      await edit.getByRole("button", { name: "Save changes" }).click();
      await toast(page, "Harbour night patrol was saved.").waitFor();

      await page.getByRole("button", { name: "Open Harbour night patrol" }).click();
      await dialog(page, "Harbour night patrol").getByRole("button", { name: "Turn off" }).click();
      await toast(page, "Harbour night patrol is off.").waitFor();

      await page.getByRole("button", { name: "Open Harbour night patrol" }).click();
      await dialog(page, "Harbour night patrol").getByRole("button", { name: "Delete" }).click();
      const confirm = page.getByRole("alertdialog", { name: "Delete Harbour night patrol?" }).or(dialog(page, "Delete Harbour night patrol?"));
      await confirm.getByRole("button", { name: "Delete shift" }).click();
      await toast(page, "Harbour night patrol was deleted.").waitFor();
      await page.getByText("No shifts match these filters.").waitFor();
    },
  },
  {
    name: "company-time: shows a site instruction cleaned, adds one and deletes it",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/instructions?search=Reception`);
      await page.getByRole("button", { name: "Open Reception desk" }).click();
      const shown = dialog(page, "Reception desk");
      await shown.getByText("Badges are returned at the gate.").waitFor();
      // The server's <script> and onclick never reach the page.
      assert.equal(await shown.locator("script").count(), 0);
      assert.equal(await shown.locator("[onclick]").count(), 0);
      await shown.getByRole("button", { name: "Close" }).first().click();

      await page.getByRole("button", { name: "Add instruction" }).first().click();
      const add = dialog(page, "Add instruction");
      await add.getByLabel("Site", { exact: true }).selectOption({ label: "Salmiya Gate Offices" });
      await add.getByLabel("Title", { exact: true }).fill("Visitor parking");
      await add.getByRole("textbox", { name: "Instruction", exact: true }).click();
      await page.keyboard.type("Visitors park on level 2 only. Write the plate number in the log.");
      await add.getByRole("button", { name: "Add instruction" }).click();
      await toast(page, "Visitor parking was added.").waitFor();

      await page.goto(`${base}/en/company/instructions?search=Visitor%20parking`);
      await page.getByRole("button", { name: "Open Visitor parking" }).click();
      await dialog(page, "Visitor parking").getByText("Visitors park on level 2 only.").waitFor();
      await dialog(page, "Visitor parking").getByRole("button", { name: "Delete" }).click();
      await page.getByRole("button", { name: "Delete instruction" }).click();
      await toast(page, "Visitor parking was deleted.").waitFor();
    },
  },
  {
    name: "company-time: adds a schedule, then cancels one and deletes one",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/scheduling`);
      await page.getByRole("link", { name: "Add schedule" }).first().click();
      await page.waitForURL(/\/en\/company\/scheduling\/new$/);
      await page.getByRole("button", { name: "Add schedule" }).click();
      await page.getByText("Choose a person.").waitFor();
      await page.getByRole("combobox", { name: "Employee" }).selectOption({ label: "Faisal Ahmad Behbehani" });
      await page.getByLabel("Site", { exact: true }).selectOption({ label: "Jabriya Clinic Block C" });
      await page.getByLabel("Shift", { exact: true }).selectOption({ index: 1 });
      await page.getByLabel("First day", { exact: true }).fill(kuwaitDay(14));
      await page.getByLabel("Last day", { exact: true }).fill(kuwaitDay(20));
      await page.getByRole("checkbox", { name: "Clinic emergency entrance" }).check();
      await page.getByRole("button", { name: "Add schedule" }).click();
      await page.waitForURL(/\/en\/company\/scheduling$/);
      await toast(page, "The schedule was added.").waitFor();

      await page.getByLabel("Search people").fill("Faisal");
      await page.waitForURL(/search=Faisal/);
      await page.getByText("Starts later").first().waitFor();
      await page.getByRole("button", { name: "Open the schedule of Faisal Ahmad Behbehani" }).first().click();
      const details = dialog(page, "Faisal Ahmad Behbehani");
      await details.getByText("Clinic emergency entrance").waitFor();
      await details.getByRole("button", { name: "Delete" }).click();
      await page.getByRole("button", { name: "Delete schedule" }).click();
      await toast(page, "The schedule was deleted.").waitFor();

      // A running schedule can be cancelled, not deleted.
      await page.getByLabel("Search people").fill("Prakash");
      await page.waitForURL(/search=Prakash/);
      await page.getByRole("button", { name: "Open the schedule of Prakash Kumar Shrestha" }).last().click();
      const running = dialog(page, "Prakash Kumar Shrestha");
      await running.getByText("Running").waitFor();
      assert.equal(await running.getByRole("button", { name: "Delete" }).count(), 0);
      await running.getByRole("button", { name: "Cancel schedule" }).click();
      const confirm = page.getByText("Cancel the schedule of Prakash Kumar Shrestha?");
      await confirm.waitFor();
      await page.getByRole("button", { name: "Cancel schedule" }).last().click();
      await toast(page, "The schedule was cancelled.").waitFor();
    },
  },
  {
    name: "company-time: changes the period of two employees and shows who could not change",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/scheduling/change-period`);
      await page.getByLabel("Site", { exact: true }).selectOption({ label: "Sharq Pearl Residence" });
      await page.getByRole("checkbox", { name: "Dil Bahadur Gurung" }).check();
      await page.getByRole("checkbox", { name: "Mohammed Rafiq Ansari" }).check();
      await page.getByLabel("First day", { exact: true }).fill(kuwaitDay(3));
      await page.getByLabel("Last day", { exact: true }).fill(kuwaitDay(5));
      await page.getByRole("radio", { name: "Set other times" }).check();
      await page.getByLabel("Shift name", { exact: true }).selectOption({ label: "Morning" });
      await page.getByLabel("Starts at", { exact: true }).fill("07:00");
      await page.getByLabel("Ends at", { exact: true }).fill("15:00");
      await page.getByRole("button", { name: "Change period" }).last().click();
      await page.getByText("Changed for 1 of 2. These could not change:").waitFor();
      await page.getByText("no schedule on these days").waitFor();
    },
  },
  {
    name: "company-time: opens today's attendance from the dashboard, a day with selfies and places, and changes it",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      const today = page.getByRole("region", { name: "Today" });
      const onTime = today.getByRole("link", { name: /^Employees, On time: 7\./ });
      assert.equal(await onTime.getAttribute("target"), null);
      await onTime.click();
      await page.waitForURL(/\/en\/company\/attendance\?today=1&status=onTime$/);
      await page.getByText("Showing today.").waitFor();
      await page.getByRole("link", { name: /^Open Dil Bahadur Gurung,/ }).first().waitFor();

      await page.goto(`${base}/en/company/attendance/${KHALED_YESTERDAY}`);
      await page.getByRole("heading", { name: "Check-in 1" }).waitFor();
      const selfie = page.getByRole("link", { name: /View selfie/ }).first();
      assert.match(await selfie.getAttribute("href"), /\/__s3\/c3-selfies\/in-\d\.svg$/);
      assert.match(await page.getByRole("link", { name: /Open the map/ }).first().getAttribute("href"), /^https:\/\/www\.openstreetmap\.org\//);

      await page.getByRole("button", { name: "Change times" }).click();
      const times = dialog(page, "Change the times of Khaled Fahad Al Kandari");
      await times.getByLabel("Check-in", { exact: true }).fill("05:55");
      await times.getByRole("button", { name: "Save changes" }).click();
      await toast(page, "The times were saved.").waitFor();
      await page.getByText("set by hand").first().waitFor();

      await page.getByRole("button", { name: "Add manual entry" }).click();
      const manual = page.getByRole("dialog", { name: /^Manual entry for Khaled Fahad Al Kandari/ });
      await manual.getByRole("radio", { name: "Penalty" }).check();
      await manual.getByLabel("Penalty amount (KWD)").fill("2.5");
      await manual.getByLabel("Reason", { exact: true }).fill("Left the gate for twenty minutes without telling the site office.");
      await manual.getByRole("button", { name: "Save manual entry" }).click();
      await toast(page, "The manual entry was saved.").waitFor();
      await page.getByText("KWD 2.500").first().waitFor();

      await page.getByRole("button", { name: "Delete check-in" }).click();
      await page.getByRole("button", { name: "Delete check-in" }).last().click();
      await toast(page, "The check-in was deleted.").waitFor();
      await page.getByText("No check-ins on this day.").waitFor();
    },
  },
  {
    name: "company-time: approves and refuses attendance requests and takes back an outcome",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      const action = page.getByRole("region", { name: "Needs your action" });
      await action.getByRole("link", { name: /^Attendance approvals: employees: 3 waiting\. Opens the list\./ }).click();
      await page.waitForURL(/\/en\/company\/approvals\?status=pending$/);
      await page.getByRole("link", { name: /^Open the request of / }).first().click();
      await page.waitForURL(/\/en\/company\/approvals\/[a-f0-9]{24}/);

      // Approve needs no confirmation (nothing is lost).
      await page.goto(`${base}/en/company/approvals/${DECIDABLE[0]}`);
      await page.getByRole("button", { name: "Approve" }).click();
      await toast(page, "The request was approved.").waitFor();

      await page.goto(`${base}/en/company/approvals/${DECIDABLE[1]}`);
      await page.getByRole("button", { name: "Refuse" }).click();
      const refuse = page.getByRole("dialog", { name: /^Refuse the request of / });
      await refuse.getByRole("radio", { name: "Penalty" }).check();
      // Choosing a penalty type fills in its amount.
      await refuse.getByLabel("Penalty type", { exact: true }).selectOption({ index: 1 });
      assert.equal(await refuse.getByLabel("Penalty amount (KWD)").inputValue(), "2");
      await refuse.getByLabel("Reason", { exact: true }).fill("Late again without calling the site office.");
      await refuse.getByRole("button", { name: "Refuse" }).click();
      await toast(page, "The request was refused.").waitFor();

      // The day's refusal can be taken back; an Arabic-only reason is stopped before it is sent.
      await page.getByRole("button", { name: "Take back outcome" }).click();
      const revoke = page.getByRole("dialog", { name: /^Take back the outcome of / });
      await revoke.getByLabel("Reason", { exact: true }).fill("تم الإدخال بالخطأ");
      await revoke.getByText(/at least one English letter/).first().waitFor();
      await revoke.getByRole("button", { name: "Take back" }).click();
      await revoke.getByText("The server only accepts a reason with at least one English letter (A to Z). Add a few English words.").first().waitFor();
      await revoke.getByLabel("Reason", { exact: true }).fill("تم الإدخال بالخطأ - entered by mistake");
      await revoke.getByRole("button", { name: "Take back" }).click();
      await toast(page, "The outcome was taken back.").waitFor();
    },
  },
  {
    name: "company-time: approves and refuses manual entries",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/manual-entries?status=pending`);
      await page.getByRole("link", { name: /^Open the manual entry of / }).first().click();
      await page.waitForURL(/\/en\/company\/manual-entries\/[a-f0-9]{24}/);
      await page.getByRole("button", { name: "Approve" }).click();
      const approve = page.getByRole("dialog", { name: /^Approve the manual entry of / });
      await approve.getByRole("button", { name: "Approve" }).click();
      await toast(page, "The manual entry was approved.").waitFor();

      await page.goto(`${base}/en/company/manual-entries?status=pending`);
      await page.getByRole("link", { name: /^Open the manual entry of / }).first().click();
      await page.getByRole("button", { name: "Refuse" }).click();
      const refuse = page.getByRole("dialog", { name: /^Refuse the manual entry of / });
      await refuse.getByLabel("Reason", { exact: true }).fill("The site office has no record of this.");
      await refuse.getByRole("button", { name: "Refuse" }).click();
      await toast(page, "The manual entry was refused.").waitFor();
    },
  },
  {
    name: "company-time: reviews a missed selfie and sends a selfie request",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      const action = page.getByRole("region", { name: "Needs your action" });
      await action.getByRole("link", { name: /^Missed selfies: 4 waiting\. Opens the list\./ }).click();
      await page.waitForURL(/\/en\/company\/selfie-requests$/);
      await page.getByRole("button", { name: /^Open the selfie request of / }).first().click();
      const details = page.getByRole("dialog").first();
      await details.getByRole("button", { name: "Review" }).click();
      await page.getByRole("radio", { name: /^Refuse/ }).check();
      await page.getByRole("radio", { name: "Half day" }).check();
      await page.getByLabel("Notes", { exact: true }).fill("No answer and no call to the site office.");
      await page.getByRole("button", { name: "Refuse" }).last().click();
      await toast(page, "The missed selfie was refused.").waitFor();

      await page.goto(`${base}/en/company/selfie-requests?tab=resolved`);
      await page.getByRole("link", { name: "Resolved" }).waitFor();

      await page.getByRole("button", { name: "Send selfie request" }).click();
      const send = dialog(page, "Send a selfie request");
      await send.getByRole("radio", { name: "One employee at work" }).check();
      await send.getByLabel("Employee", { exact: true }).selectOption({ label: "Khaled Fahad Al Kandari" });
      await send.getByRole("button", { name: "Send now" }).click();
      await toast(page, "Selfie request sent to 1 employee(s).").waitFor();
    },
  },
  {
    name: "company-time: asks colleagues for a peer check and closes one",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/peer-checks`);
      await page.getByRole("button", { name: "Ask for a peer check" }).first().click();
      const assign = dialog(page, "Ask for a peer check");
      await assign.getByLabel("Site", { exact: true }).selectOption({ label: "Sharq Pearl Residence" });
      await assign.getByLabel("Employee", { exact: true }).selectOption({ label: "Dil Bahadur Gurung" });
      await assign.getByRole("checkbox", { name: "Khaled Fahad Al Kandari" }).check();
      await assign.getByLabel("Minutes to answer", { exact: true }).fill("20");
      await assign.getByRole("button", { name: "Ask colleagues" }).click();
      await toast(page, "The colleagues were asked.").waitFor();

      await page.goto(`${base}/en/company/peer-checks?status=failed`);
      await page.getByRole("button", { name: /^Open the peer check of / }).first().click();
      await page.getByRole("dialog").first().getByRole("button", { name: "Close check" }).click();
      const close = page.getByRole("dialog", { name: /^Close the peer check of / });
      await close.getByLabel("Closing note").fill("The employee was moved to the night shift.");
      await close.getByRole("button", { name: "Close check" }).click();
      await toast(page, "The peer check was closed.").waitFor();
    },
  },
  {
    name: "company-time: a staff member with a view-only role sees only what the role allows",
    async run({ page, base }) {
      await signInAs(page, base, people.scheduleDesk);
      const menu = page.getByRole("navigation", { name: "Main menu" }).first();
      await menu.getByRole("link", { name: "Shifts" }).waitFor();
      for (const name of ["Approvals", "Availability", "Selfie requests", "Peer checks"]) assert.equal(await menu.getByRole("link", { name, exact: true }).count(), 0, name);
      // The dashboard tile opens the rebuilt list in the same tab.
      const tile = page.getByRole("region", { name: "Needs your action" }).getByRole("link", { name: /^Manual attendance entries: 1 waiting\. Opens the list\./ });
      assert.equal(await tile.getAttribute("href"), "/en/company/manual-entries?status=pending");

      await page.goto(`${base}/en/company/shifts`);
      await page.getByRole("heading", { name: "Shifts", level: 1 }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Add shift" }).count(), 0);
      await page.goto(`${base}/en/company/instructions`);
      await page.getByText("Only the company owner can edit or delete instructions for now.").waitFor();
      await page.getByRole("button", { name: /^Open / }).first().click();
      assert.equal(await page.getByRole("dialog").first().getByRole("button", { name: "Edit" }).count(), 0);
      await page.goto(`${base}/en/company/scheduling`);
      await page.getByRole("heading", { name: "Scheduling", level: 1 }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add schedule" }).count(), 0);
      assert.equal(await page.getByRole("link", { name: "Change period" }).count(), 0);

      for (const path of ["/en/company/approvals", "/en/company/scheduling/new", "/en/company/selfie-requests"]) {
        await page.goto(`${base}${path}`);
        await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
      }
    },
  },
  {
    name: "company-time: site management sees its own site's scheduling and attendance, read only",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      await page.goto(`${base}/en/site/scheduling`);
      await page.getByRole("heading", { name: "Scheduling", level: 1 }).waitFor();
      await page.getByText("Who works at Sharq Pearl Residence, on which shift, and on which days.").waitFor();
      assert.equal(await page.getByRole("link", { name: "Add schedule" }).count(), 0);
      await page.getByRole("button", { name: "Open the schedule of Dil Bahadur Gurung" }).first().click();
      const details = dialog(page, "Dil Bahadur Gurung");
      await details.getByText("Sharq Pearl Residence").first().waitFor();
      assert.equal(await details.getByRole("button", { name: "Cancel schedule" }).count(), 0);
      await details.getByRole("button", { name: "Close" }).first().click();

      await page.goto(`${base}/en/site/attendance/${KHALED_YESTERDAY}`);
      await page.getByRole("heading", { name: "Check-in 1" }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Change times" }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Add manual entry" }).count(), 0);
      // Another site's day is not shown here.
      await page.goto(`${base}/en/site/attendance/${SALMIYA_TODAY}`);
      await page.getByText("This attendance day was not found.").waitFor();

      await page.goto(`${base}/en/site/approvals`);
      await page.getByRole("link", { name: /^Open the request of / }).first().waitFor();
      await page.goto(`${base}/en/site/approvals/${SHARQ_REQUEST}`);
      await page.getByRole("heading", { name: "Dil Bahadur Gurung", level: 1 }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Approve" }).count(), 0);
      await page.goto(`${base}/en/company/shifts`);
      await page.waitForURL(/\/en\/site\//);
    },
  },
];

export default tests;
