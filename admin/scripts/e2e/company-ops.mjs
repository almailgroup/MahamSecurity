/**
 * Operations in the Company and Site panels (batch C5), against the practice data in
 * mock/data/company-ops.mjs (people and sites from company-shell.mjs, password Maham@12345).
 * The ids below are the practice data's own (they are made in order, so they stay the same).
 */
import assert from "node:assert/strict";

import { signIn } from "../lib/accounts.mjs";

const PASSWORD = "Maham@12345";
const people = {
  owner: { email: "nawaf.owner@albayan-security.example" },
  incidentDesk: { email: "ghanim.incidents@albayan-security.example" },
  site: { email: "sharq.site@albayan-security.example" },
};
/** "Broken window at the north entrance" at Sharq Pearl Residence, filed by the site, nobody has acted. */
const INCIDENT = "67c510000000000000000001";
/** A complaint by an employee, waiting for the owner's review. */
const COMPLAINT_PENDING = "67c550000000000000000001";
/** A delivery at Sharq Pearl Residence that an employee received. */
const DELIVERY_RECEIVED = "67c570000000000000000003";
/** "Motorola radio 01", in the store. */
const ASSET_IN_STORE = "67c590000000000000000001";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();
const dialog = (page, name) => page.getByRole("dialog", { name });
const signInAs = (page, base, person) => signIn(page, base, { email: person.email }, { password: PASSWORD });

const tests = [
  {
    name: "company-ops: the owner replies to an incident report and gives it to a role",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/incidents`);
      await page.getByRole("heading", { name: "Incidents", level: 1 }).waitFor();
      await page.getByLabel("Search", { exact: false }).first().fill("north entrance");
      await page.waitForURL(/search=north/);
      await page.getByRole("link", { name: "Open Broken window at the north entrance", exact: true }).click();
      await page.waitForURL(new RegExp(`/en/company/incidents/${INCIDENT}`));

      await page.getByRole("button", { name: "Reply", exact: true }).click();
      const reply = dialog(page, "Reply to Broken window at the north entrance");
      await reply.getByRole("button", { name: "Send reply" }).click();
      await reply.getByText("Write your reply.").waitFor();
      await reply.getByLabel("Reply", { exact: true }).fill("We are checking the camera footage.");
      await reply.getByRole("button", { name: "Send reply" }).click();
      await toast(page, "Your reply was sent.").waitFor();
      await page.getByText("We are checking the camera footage.").waitFor();

      await page.getByRole("button", { name: "Assign", exact: true }).click();
      const assign = dialog(page, "Assign Broken window at the north entrance");
      await assign.getByLabel("Role", { exact: true }).selectOption({ label: "Incident desk" });
      await assign.getByText("Ghanim Fawaz Al Mutairi").waitFor();
      await assign.getByRole("button", { name: "Assign", exact: true }).click();
      await toast(page, "was assigned.").waitFor();
      await page.getByRole("button", { name: "Assign", exact: true }).waitFor({ state: "detached" });
    },
  },
  {
    name: "company-ops: limited staff answer incidents but cannot assign them or open tasks",
    async run({ page, base }) {
      await signInAs(page, base, people.incidentDesk);
      await page.goto(`${base}/en/company/incidents/${INCIDENT}`);
      await page.getByRole("button", { name: "Reply", exact: true }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Assign", exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "History", exact: true }).count(), 0);
      // The menu shows only what the role allows.
      const nav = page.getByRole("navigation").first();
      await nav.getByRole("link", { name: "Visitors" }).waitFor();
      assert.equal(await nav.getByRole("link", { name: "Tasks" }).count(), 0);
      await page.goto(`${base}/en/company/tasks`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
    },
  },
  {
    name: "company-ops: site management reports an incident, edits it and deletes it",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      await page.goto(`${base}/en/site/incidents`);
      await page.getByRole("link", { name: "Report an incident" }).first().click();
      await page.waitForURL(/\/en\/site\/incidents\/new/);
      await page.locator("main button[type=submit]").click();
      await page.getByText("Choose the incident type.").waitFor();
      await page.getByText("Enter a subject.").waitFor();
      await page.getByLabel("Incident type", { exact: true }).selectOption({ label: "Trespassing" });
      await page.getByLabel("Time", { exact: true }).fill("23:59");
      await page.getByLabel("Subject", { exact: true }).fill("Man climbed the back fence");
      await page.getByLabel("What happened", { exact: true }).fill("A man climbed the fence and ran off when the guard called out.");
      const now = new Date(Date.now() + 3 * 3_600_000);
      if (now.getUTCHours() < 23) {
        await page.locator("main button[type=submit]").click();
        await page.getByText("Not in the future", { exact: false }).first().waitFor();
      }
      await page.getByLabel("Time", { exact: true }).fill("00:01");
      await page.locator("main button[type=submit]").click();
      await toast(page, "Man climbed the back fence was reported.").waitFor();
      await page.waitForURL(/\/en\/site\/incidents(\?|$)/);

      await page.goto(`${base}/en/site/incidents?search=back%20fence`);
      await page.getByRole("link", { name: "Open Man climbed the back fence", exact: true }).click();
      await page.getByRole("link", { name: "Edit" }).click();
      await page.getByLabel("Subject", { exact: true }).fill("Man climbed the back fence at night");
      await page.locator("main button[type=submit]").click();
      await toast(page, "Man climbed the back fence at night was saved.").waitFor();

      await page.goto(`${base}/en/site/incidents?search=back%20fence`);
      await page.getByRole("link", { name: "Open Man climbed the back fence at night", exact: true }).click();
      await page.getByRole("button", { name: "Delete" }).click();
      await dialog(page, "Delete Man climbed the back fence at night?").getByRole("button", { name: "Delete report" }).click();
      await toast(page, "was deleted.").waitFor();
      await page.waitForURL(/\/en\/site\/incidents(\?|$)/);
    },
  },
  {
    name: "company-ops: the owner adds a task and sees it in the list",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/tasks/new`);
      await page.locator("main button[type=submit]").click();
      await page.locator("[aria-invalid=true]").first().waitFor();
      await page.getByLabel("Employee", { exact: true }).selectOption({ label: "Dil Bahadur Gurung" });
      await page.getByLabel("Title", { exact: true }).fill("Check the roof door lock");
      await page.getByLabel("What to do", { exact: true }).fill("Push the roof door after locking it and send a photo.");
      await page.getByText("Once", { exact: true }).click();
      const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
      await page.getByLabel("Day", { exact: true }).fill(today);
      await page.locator("main button[type=submit]").click();
      await toast(page, "Check the roof door lock was added.").waitFor();
      await page.getByRole("heading", { name: "Check the roof door lock" }).waitFor();
    },
  },
  {
    name: "company-ops: the owner approves a complaint and gives it to a role",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/complaints?filed=employee&review=pending`);
      await page.getByRole("heading", { name: "Complaints", level: 1 }).waitFor();
      await page.goto(`${base}/en/company/complaints/${COMPLAINT_PENDING}`);
      await page.getByRole("button", { name: "Approve and give to…" }).click();
      const approve = page.getByRole("dialog").last();
      await approve.getByText("A company role").click();
      await approve.getByLabel("Role", { exact: true }).selectOption({ label: "Night desk" });
      await approve.locator("button[type=submit]").click();
      await toast(page, "The complaint was approved and given on.").waitFor();
      await page.getByText("Night desk", { exact: false }).first().waitFor();
    },
  },
  {
    name: "company-ops: the owner adds an asset, gives it to a site and takes it back",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/assets/new`);
      await page.locator("main button[type=submit]").click();
      await page.getByText("Enter the serial number.").waitFor();
      await page.getByLabel("Name", { exact: true }).fill("Radio 77");
      await page.getByLabel("Serial number", { exact: true }).fill("MS-7777/C");
      await page.getByLabel("Category", { exact: true }).selectOption({ label: "Radios" });
      await page.locator("main button[type=submit]").click();
      await toast(page, "Radio 77 was added.").waitFor();
      await page.getByRole("heading", { name: "Radio 77" }).waitFor();

      await page.getByRole("button", { name: "Give to…" }).click();
      const give = page.getByRole("dialog").last();
      await give.getByLabel("Which site?", { exact: true }).selectOption({ label: "Sharq Pearl Residence" });
      const supervisor = give.getByLabel("Which site supervisor?", { exact: true });
      await supervisor.locator("option").nth(1).waitFor({ state: "attached" });
      await supervisor.selectOption({ index: 1 });
      await give.locator("button[type=submit]").click();
      await toast(page, "The asset was given out.").waitFor();
      await page.getByRole("button", { name: "Take back" }).click();
      await page.getByRole("dialog").last().locator("button[type=submit]").click();
      await toast(page, "Radio 77 is back in the store.").waitFor();
      await page.getByRole("button", { name: "Give to…" }).waitFor();
    },
  },
  {
    name: "company-ops: notes, delivery kinds and visitors work for the owner",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/notes`);
      await page.getByRole("button", { name: "Add note" }).first().click();
      const add = dialog(page, "Add note");
      await add.getByLabel("Title", { exact: true }).fill("Keys moved to the safe");
      await add.getByLabel("Text", { exact: true }).fill("The spare keys are now in the safe in room 2.");
      await add.locator("button[type=submit]").click();
      await toast(page, "Keys moved to the safe was added.").waitFor();
      await page.getByRole("button", { name: "Open Keys moved to the safe" }).click();
      await dialog(page, "Keys moved to the safe").getByRole("button", { name: "Delete" }).click();
      await dialog(page, "Delete Keys moved to the safe?").getByRole("button", { name: "Delete note" }).click();
      await toast(page, "Keys moved to the safe was deleted.").waitFor();

      await page.goto(`${base}/en/company/delivery-types`);
      await page.getByRole("button", { name: "Add kind" }).first().click();
      const kind = dialog(page, "Add kind");
      await kind.getByLabel("Name in English", { exact: true }).fill("Medicine");
      await kind.getByLabel("Name in Arabic", { exact: true }).fill("أدوية");
      await kind.getByLabel("Name in Hindi", { exact: true }).fill("Medicine");
      await kind.getByLabel("Name in Urdu", { exact: true }).fill("ادویات");
      await kind.locator("button[type=submit]").click();
      await toast(page, "Medicine was added.").waitFor();

      await page.goto(`${base}/en/company/visitors?view=all&search=Jean-Pierre`);
      await page.getByRole("link", { name: /^Open Jean-Pierre/ }).first().click();
      await page.getByRole("button", { name: "Show ID" }).click();
      await page.getByRole("button", { name: "Hide ID" }).waitFor();
    },
  },
  {
    name: "company-ops: site management approves and closes a received delivery",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      await page.goto(`${base}/en/site/deliveries/${DELIVERY_RECEIVED}`);
      await page.getByRole("button", { name: "Approve", exact: true }).click();
      const approve = dialog(page, "Approve this delivery");
      await approve.locator("button[type=submit]").click();
      await approve.getByText("Say how it was handled.").waitFor();
      await approve.getByLabel("How it was handled", { exact: true }).fill("The flat owner collected it.");
      await approve.locator("button[type=submit]").click();
      await toast(page, "The delivery was approved.").waitFor();
      await page.getByRole("button", { name: "Close delivery" }).click();
      await dialog(page, "Close this delivery").locator("button[type=submit]").click();
      await toast(page, "The delivery was closed.").waitFor();
      // Assets are read only for the site.
      await page.goto(`${base}/en/site/assets`);
      await page.getByRole("heading", { name: "Assets", level: 1 }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add asset" }).count(), 0);
      void ASSET_IN_STORE;
    },
  },
];

export default tests;
