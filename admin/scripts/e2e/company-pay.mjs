/**
 * Leave, leave policies, payroll, payslips and penalties in the Company and Site panels (batch C4),
 * against the practice data in mock/data/company-pay.mjs (people and sites from company-shell.mjs and
 * company-people.mjs, password Maham@12345). The ids below are the practice data's own.
 */
import assert from "node:assert/strict";

import { signIn } from "../lib/accounts.mjs";

const PASSWORD = "Maham@12345";
const people = {
  owner: { email: "nawaf.owner@albayan-security.example" },
  /** "Leave desk": sees leave requests and nothing else of this area. */
  leaveDesk: { email: "haya.staff@albayan-security.example" },
  site: { email: "sharq.site@albayan-security.example" },
};
/** Dil Bahadur Gurung (ABS-2001), paid last month. */
const DIL = "67b400000000000000000001";
/** Mohammed Rafiq Ansari's approved leave this month (can be cancelled). */
const RAFIQ_LEAVE = "67d10000000000000000000c";
/** Joseph Thomas Kurian's approved penalty this month (can be revoked). */
const JOSEPH_PENALTY = "67d300000000000000000009";
/** A penalty at Salmiya Gate Offices (not site management's site). */
const SALMIYA_PENALTY = "67d30000000000000000000a";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();
const dialog = (page, name) => page.getByRole("dialog", { name }).or(page.getByRole("alertdialog", { name }));
const signInAs = (page, base, person) => signIn(page, base, { email: person.email }, { password: PASSWORD });

/** Last month in the company zone (Kuwait, UTC+3): the month the payroll run opens on. */
function lastMonth() {
  const today = new Date(Date.now() + 3 * 3_600_000);
  const month = today.getUTCMonth() === 0 ? 12 : today.getUTCMonth();
  const year = today.getUTCMonth() === 0 ? today.getUTCFullYear() - 1 : today.getUTCFullYear();
  return { month, year, name: new Date(Date.UTC(year, month - 1, 15)).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) };
}
/** A company day (Kuwait) `offset` days from today, as YYYY-MM-DD. */
const kuwaitDay = (offset) => new Date(Date.now() + 3 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

const tests = [
  {
    name: "company-pay: approves and refuses leave, one by one and together",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/leave?companyStatus=pending`);
      await page.getByRole("heading", { name: "Leave", level: 1 }).waitFor();
      await page.getByLabel("Search by name or email").fill("Dil Bahadur");
      await page.waitForURL(/search=Dil/);
      await page.getByRole("link", { name: "Open the leave of Dil Bahadur Gurung" }).click();
      await page.getByRole("heading", { name: "Dil Bahadur Gurung", level: 1 }).waitFor();
      await page.getByRole("button", { name: "Approve" }).click();
      await toast(page, "The leave was approved.").waitFor();
      // The page refreshes after the toast: wait for the decided request to lose its buttons.
      await page.getByRole("button", { name: "Approve" }).waitFor({ state: "detached" });

      await page.goto(`${base}/en/company/leave?companyStatus=pending&search=Khaled`);
      await page.getByRole("link", { name: "Open the leave of Khaled Fahad Al Kandari" }).click();
      await page.getByRole("button", { name: "Refuse" }).click();
      const refuse = dialog(page, "Refuse the leave of Khaled Fahad Al Kandari?");
      await refuse.getByRole("button", { name: "Refuse" }).click();
      await refuse.getByText("Write a reason of at least 2 characters.").waitFor();
      await refuse.getByLabel("Reason", { exact: true }).fill("لا يوجد بديل في هذه الأيام");
      await refuse.getByRole("button", { name: "Refuse" }).click();
      await toast(page, "The leave was refused.").waitFor();
      await page.getByText("لا يوجد بديل في هذه الأيام").waitFor();

      await page.goto(`${base}/en/company/leave?companyStatus=pending`);
      const bulk = page.getByRole("group", { name: "Decide many requests at once" });
      await bulk.getByRole("button", { name: /^Choose all \d+ waiting requests$/ }).click();
      const approveAll = bulk.getByRole("button", { name: /^Approve \d+ requests$/ });
      const count = Number((await approveAll.textContent()).match(/\d+/)[0]);
      assert.ok(count >= 3, `chose ${count}`);
      await approveAll.click();
      await toast(page, `${count} requests were sent.`).waitFor();
      await page.getByText("No leave matches these filters.").waitFor();
      await page.getByRole("button", { name: "Clear filters" }).first().click();
      await page.waitForURL((url) => !url.search.includes("companyStatus"));
    },
  },
  {
    name: "company-pay: adds leave for an employee and cancels approved leave",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/leave/new`);
      await page.getByRole("heading", { name: "Add leave", level: 1 }).waitFor();
      await page.getByRole("button", { name: "Add leave" }).last().click();
      await page.getByText("Choose a person.").waitFor();
      await page.getByText("Choose a leave type.").waitFor();
      await page.getByLabel("Employee", { exact: true }).selectOption({ label: "Suresh Kumar Pillai" });
      const type = page.getByLabel("Leave type", { exact: true });
      await type.locator("option", { hasText: "Annual leave" }).waitFor({ state: "attached" });
      await type.selectOption({ index: 1 });
      await page.getByLabel("First day", { exact: true }).fill(kuwaitDay(20));
      await page.getByLabel("Last day", { exact: true }).fill(kuwaitDay(21));
      await page.getByRole("radio", { name: "First half of the day" }).check();
      await page.getByLabel("Reason", { exact: true }).fill("Wedding of a family member");
      await page.getByRole("button", { name: "Add leave" }).last().click();
      await page.getByText("Half days are for leave of one day.", { exact: false }).first().waitFor();
      await page.getByRole("radio", { name: "Full day" }).check();
      await page.getByRole("button", { name: "Add leave" }).last().click();
      await toast(page, "The leave was added.").waitFor();
      await page.waitForURL(/\/en\/company\/leave(\?|$)/);
      await page.getByLabel("Search by name or email").fill("Suresh");
      await page.getByRole("link", { name: "Open the leave of Suresh Kumar Pillai" }).first().waitFor();

      await page.goto(`${base}/en/company/leave/${RAFIQ_LEAVE}`);
      await page.getByRole("heading", { name: "Mohammed Rafiq Ansari", level: 1 }).waitFor();
      await page.getByRole("button", { name: "Cancel the leave" }).click();
      const confirm = dialog(page, "Cancel the leave of Mohammed Rafiq Ansari?");
      // The safe choice comes first.
      assert.equal(await confirm.getByRole("button").first().textContent(), "Keep it");
      await confirm.getByRole("button", { name: "Cancel the leave" }).click();
      await toast(page, "The leave was cancelled.").waitFor();
      await page.getByText("Cancelled").first().waitFor();
    },
  },
  {
    name: "company-pay: adds a leave policy and opens it",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/leave-policies`);
      await page.getByRole("link", { name: "Open the policy Ramadan flexible leave" }).waitFor();
      await page.getByRole("link", { name: "Add leave policy" }).click();
      await page.getByRole("heading", { name: "Add leave policy", level: 1 }).waitFor();
      await page.getByRole("button", { name: "Add leave policy" }).last().click();
      await page.getByText("Write a name of at least 2 characters.").waitFor();
      await page.getByLabel("Policy name", { exact: true }).fill("Harbour contract 2027");
      await page.getByRole("radio", { name: "Calendar year" }).check();
      await page.getByRole("radio", { name: "Employees", exact: true }).check();
      await page.getByLabel("Leave type name", { exact: true }).fill("Annual leave");
      await page.getByLabel("Code", { exact: true }).fill("al");
      await page.getByRole("radio", { name: "Paid", exact: true }).check();
      await page.getByLabel("Days a year", { exact: true }).fill("28");
      await page.getByRole("button", { name: "Add leave policy" }).last().click();
      await page.getByText("Use 1 to 10 capital letters, for example AL.").waitFor();
      await page.getByLabel("Code", { exact: true }).fill("AL");
      await page.getByRole("button", { name: "Add leave policy" }).last().click();
      await toast(page, "The leave policy Harbour contract 2027 was added.").waitFor();
      await page.getByRole("link", { name: "Open the policy Harbour contract 2027" }).click();
      await page.getByRole("heading", { name: "Harbour contract 2027", level: 1 }).waitFor();
      await page.getByText("Annual leave").first().waitFor();
    },
  },
  {
    name: "company-pay: changes wages and checks the bank account number",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/payroll`);
      await page.getByRole("heading", { name: "Payroll", level: 1 }).waitFor();
      await page.getByLabel("Search by name or email").fill("Joseph");
      await page.waitForURL(/search=Joseph/);
      await page.getByText("Found: 1").waitFor();
      await page.getByRole("link", { name: "Change the wages of Joseph Thomas Kurian" }).click();
      await page.getByRole("heading", { name: "Change wages", level: 1 }).waitFor();
      await page.getByLabel("Net wage (KWD)", { exact: true }).fill("250.1234");
      await page.getByLabel("Account number", { exact: true }).fill("12345");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Enter an amount, with up to 3 decimals, for example 350.500.").waitFor();
      await page.getByText("Enter 9 to 18 digits, or leave it empty.").waitFor();
      await page.getByLabel("Net wage (KWD)", { exact: true }).fill("250.126");
      await page.getByLabel("Account number", { exact: true }).fill("123456789012");
      // Months already paid cannot change.
      await page.getByLabel("From month", { exact: true }).fill("2026-01");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Choose this month or a later one. Earlier months are already paid.").waitFor();
      await page.getByLabel("From month", { exact: true }).fill(kuwaitDay(0).slice(0, 7));
      await page.getByRole("button", { name: "Save changes" }).click();
      await toast(page, "The wages were saved.").waitFor();
      await page.waitForURL(/\/en\/company\/payroll(\?|$)/);
      // The server keeps 2 decimals (Backend changes needed).
      await page.getByText("KWD 250.130").first().waitFor();
    },
  },
  {
    name: "company-pay: runs payroll once, with the unfinished tasks and a summary first",
    async run({ page, base }) {
      const month = lastMonth();
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/payroll/run`);
      await page.getByRole("heading", { name: "Run payroll", level: 1 }).waitFor();
      await page.getByRole("heading", { name: "4. Release payslips" }).waitFor();
      await page.getByLabel("Search by name or email").fill("Anil Varghese");
      await page.waitForURL(/search=Anil/);
      await page.getByRole("checkbox", { name: "Choose Anil Varghese Mathew" }).check();
      await page.getByRole("button", { name: "Release 1 payslip" }).click();
      const tasks = dialog(page, "1 task was not finished");
      await tasks.getByText("Check the fire exits on floor 3").waitFor();
      await tasks.getByRole("radio", { name: "Apply a penalty" }).check();
      await tasks.getByRole("button", { name: "Save and continue" }).click();
      await tasks.getByText("Enter an amount above 0, with up to 3 decimals.").waitFor();
      await tasks.getByLabel("Amount (KWD)", { exact: true }).fill("2");
      await tasks.getByLabel("Comments", { exact: true }).fill("The fire exits were not checked.");
      await tasks.getByRole("button", { name: "Save and continue" }).click();
      const confirm = dialog(page, `Release 1 payslip for ${month.name}?`);
      await confirm.getByText(/^1 person will be paid\. Total: /).waitFor();
      await confirm.getByText("Anil Varghese Mathew").waitFor();
      assert.equal(await confirm.getByRole("button").first().textContent(), "Not now");
      // A double press releases once: a second release would come back as "already released".
      await confirm.getByRole("button", { name: "Release payslips" }).dblclick();
      await toast(page, "1 payslip was released.").waitFor();
      await page.getByRole("checkbox", { name: "Choose Anil Varghese Mathew" }).waitFor({ state: "detached" });
      assert.equal(await page.getByText(/payslips? (was|were) not released/).count(), 0);

      // Someone with leave still waiting for the company is not paid, and the page says why.
      await page.getByLabel("Search by name or email").fill("Nimal");
      await page.waitForURL(/search=Nimal/);
      await page.getByRole("checkbox", { name: "Choose Nimal Perera Jayasuriya" }).check();
      await page.getByRole("button", { name: "Release 1 payslip" }).click();
      await dialog(page, `Release 1 payslip for ${month.name}?`).getByRole("button", { name: "Release payslips" }).click();
      await page.getByText("1 payslip was not released:").waitFor();
      await page.getByText(/^Nimal Perera Jayasuriya: Leave pending/).waitFor();
    },
  },
  {
    name: "company-pay: shows a released payslip and downloads its PDF",
    async run({ page, base }) {
      const month = lastMonth();
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/payroll/payslip/${DIL}?month=${month.month}&year=${month.year}`);
      await page.getByRole("heading", { name: "Payslip", level: 1 }).waitFor();
      await page.getByText(`Dil Bahadur Gurung · ${month.name}`).waitFor();
      await page.getByText("Released").first().waitFor();
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
      assert.equal(download.suggestedFilename(), `payslip-ABS-2001-${month.month}-${month.year}.pdf`);
      // This month is not released yet: no PDF.
      const today = new Date(Date.now() + 3 * 3_600_000);
      await page.goto(`${base}/en/company/payroll/payslip/${DIL}?month=${today.getUTCMonth() + 1}&year=${today.getUTCFullYear()}`);
      await page.getByText("The PDF is ready once the salary of this month is released.").waitFor();
      assert.equal(await page.getByRole("button", { name: "Download PDF" }).count(), 0);
    },
  },
  {
    name: "company-pay: issues, approves and revokes penalties, with an Arabic reason",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/penalties/new`);
      await page.getByRole("heading", { name: "Issue penalty", level: 1 }).waitFor();
      await page.getByRole("button", { name: "Issue penalty" }).last().click();
      await page.getByText("Choose a person.").waitFor();
      await page.getByText("Choose a penalty type.").waitFor();
      await page.getByLabel("Employee", { exact: true }).selectOption({ label: "Suresh Kumar Pillai" });
      await page.getByText(/^The most this penalty can be: /).waitFor();
      await page.getByLabel("Penalty type", { exact: true }).selectOption({ label: "Uniform not worn (KWD 3.000)" });
      await page.getByLabel("Penalty amount (KWD)", { exact: true }).fill("3");
      await page.getByRole("button", { name: "Issue penalty" }).last().click();
      await toast(page, "The penalty was issued.").waitFor();
      await page.waitForURL(/\/en\/company\/penalties(\?|$)/);

      await page.goto(`${base}/en/company/penalties?status=pending&search=Dil`);
      await page.getByRole("link", { name: "Open the penalty of Dil Bahadur Gurung" }).click();
      await page.getByRole("button", { name: "Approve" }).click();
      const approve = dialog(page, "Approve the penalty of Dil Bahadur Gurung");
      await approve.getByLabel("Amount (KWD)", { exact: true }).fill("1.5");
      await approve.getByRole("button", { name: "Approve" }).click();
      await toast(page, "The penalty was approved.").waitFor();

      await page.goto(`${base}/en/company/penalties/${JOSEPH_PENALTY}`);
      await page.getByRole("heading", { name: "Joseph Thomas Kurian", level: 1 }).waitFor();
      await page.getByRole("button", { name: "Revoke" }).click();
      const revoke = dialog(page, "Revoke the penalty of Joseph Thomas Kurian?");
      await revoke.getByLabel("Reason", { exact: true }).fill("123");
      await revoke.getByRole("button", { name: "Revoke" }).click();
      await revoke.getByText("The reason needs at least one letter, in any language.").waitFor();
      await revoke.getByLabel("Reason", { exact: true }).fill("صدرت المخالفة للموظف الخطأ");
      await revoke.getByRole("button", { name: "Revoke" }).click();
      await toast(page, "The penalty was revoked.").waitFor();
      await page.getByText("صدرت المخالفة للموظف الخطأ").waitFor();
    },
  },
  {
    name: "company-pay: revokes a task penalty and reads the penalty types",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/task-penalties?decision=applied`);
      await page.getByRole("tab", { name: "Task penalties" }).or(page.getByRole("link", { name: "Task penalties" })).first().waitFor();
      await page.getByRole("button", { name: "Revoke the penalty of Dil Bahadur Gurung for Patrol the north fence" }).click();
      const revoke = dialog(page, "Revoke the penalty of Dil Bahadur Gurung for Patrol the north fence?");
      await revoke.getByLabel("Reason", { exact: true }).fill("The task was moved to another shift.");
      await revoke.getByRole("button", { name: "Revoke" }).click();
      await toast(page, /revoked/i).waitFor();
      await page.getByRole("button", { name: "Revoke the penalty of Dil Bahadur Gurung for Patrol the north fence" }).waitFor({ state: "detached" });

      await page.goto(`${base}/en/company/penalty-options`);
      await page.getByText("These types are shared by every company on Maham, so they are shown here to read only.").waitFor();
      await page.getByText("Sleeping on duty").first().waitFor();
      assert.equal(await page.getByRole("button", { name: /^(Add|Edit|Delete)/ }).count(), 0);
      await page.goto(`${base}/en/company/penalty-options?status=off&search=zzz`);
      await page.getByText("No penalty type matches these filters.").waitFor();
    },
  },
  {
    name: "company-pay: a leave desk sees leave requests and nothing else of this area",
    async run({ page, base }) {
      await signInAs(page, base, people.leaveDesk);
      const menu = page.getByRole("navigation", { name: "Main menu" }).first();
      await menu.getByRole("link", { name: "Leave", exact: true }).waitFor();
      for (const name of ["Payroll", "Penalties", "Leave policies", "Penalty types"]) assert.equal(await menu.getByRole("link", { name, exact: true }).count(), 0, name);
      const tile = page.getByRole("region", { name: "Needs your action" }).getByRole("link", { name: /^Leave requests: employees: \d+ waiting\. Opens the list\./ });
      assert.equal(await tile.getAttribute("href"), "/en/company/leave?companyStatus=pending");

      await page.goto(`${base}/en/company/leave`);
      await page.getByRole("heading", { name: "Leave", level: 1 }).waitFor();
      await page.getByText("Dil Bahadur Gurung").first().waitFor();
      assert.equal(await page.getByRole("link", { name: "Add leave" }).count(), 0);
      assert.equal(await page.getByRole("link", { name: /^Open the leave of / }).count(), 0);
      assert.equal(await page.getByRole("checkbox").count(), 0);
      for (const path of ["/en/company/payroll", "/en/company/payroll/run", "/en/company/penalties", "/en/company/leave/new", "/en/company/leave-policies"]) {
        await page.goto(`${base}${path}`);
        await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
      }
    },
  },
  {
    name: "company-pay: site management sees its site's leave and issues penalties for review",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      await page.goto(`${base}/en/site/leave`);
      await page.getByRole("heading", { name: "Leave", level: 1 }).waitFor();
      await page.getByText("Leave requests at Sharq Pearl Residence.", { exact: false }).waitFor();
      assert.equal(await page.getByRole("checkbox").count(), 0);
      assert.equal(await page.getByRole("link", { name: "Add leave" }).count(), 0);
      await page.getByRole("link", { name: "Open the leave of Anil Varghese Mathew" }).first().click();
      await page.getByRole("heading", { name: "Anil Varghese Mathew", level: 1 }).waitFor();
      for (const name of ["Approve", "Refuse", "Cancel the leave"]) assert.equal(await page.getByRole("button", { name }).count(), 0, name);
      assert.equal(await page.getByRole("link", { name: "Change" }).count(), 0);

      await page.goto(`${base}/en/site/penalties`);
      await page.getByRole("link", { name: /^Open the penalty of / }).first().click();
      await page.getByText("Sharq Pearl Residence").first().waitFor();
      for (const name of ["Approve", "Refuse", "Revoke"]) assert.equal(await page.getByRole("button", { name }).count(), 0, name);
      await page.goto(`${base}/en/site/penalties/${SALMIYA_PENALTY}`);
      await page.getByText("This penalty was not found. It may have been deleted.").waitFor();

      await page.goto(`${base}/en/site/penalties/new`);
      await page.getByLabel("Employee", { exact: true }).selectOption({ label: "Khaled Fahad Al Kandari" });
      await page.getByLabel("Penalty type", { exact: true }).selectOption({ label: "Others" });
      await page.getByLabel("Penalty amount (KWD)", { exact: true }).fill("2");
      await page.getByRole("button", { name: "Issue penalty" }).last().click();
      await page.getByText("For the type Others, write at least 5 characters.").waitFor();
      await page.getByLabel("Comments", { exact: true }).fill("Left the gate open during the night round.");
      await page.getByRole("button", { name: "Issue penalty" }).last().click();
      await toast(page, "The penalty was issued. The company will review it.").waitFor();
      await page.waitForURL(/\/en\/site\/penalties(\?|$)/);

      for (const path of ["/en/site/payroll", "/en/site/leave-policies"]) {
        const response = await page.goto(`${base}${path}`);
        assert.equal(response?.status(), 404, path);
      }
    },
  },
];

export default tests;
