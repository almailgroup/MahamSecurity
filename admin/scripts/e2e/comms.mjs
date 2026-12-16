/**
 * Support tickets, SOS alerts, notes, feedback, notifications and chat (batch W5), against the
 * practice server's data in mock/data/comms.mjs and its Socket.IO server in mock/sockets/.
 */
import assert from "node:assert/strict";

import { accounts, signIn } from "../lib/accounts.mjs";

const toast = (page, text) => page.locator('[aria-live="polite"] li').filter({ hasText: text }).first();

/** A 1×1 PNG, small enough for every attachment rule. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const OWNER = "65f0a1b2c3d4e5f607182901";
const AL_NOOR = "66c000000000000000000001";
const AL_NOOR_CHAT = `${OWNER}_${AL_NOOR}`;

/** Waits until the account's browser holds a live connection to the practice server. */
async function waitForLive(mock, userId) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const { connected } = await fetch(`${mock.url}/__mock-realtime/connected?user=${userId}`).then((response) => response.json());
    if (connected > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("The page did not connect to the practice server's live updates.");
}

/** The menu link with its count ("Chat , 7 new"). */
const menuLink = (page, name, count) => page.getByRole("navigation").getByRole("link", { name: `${name} , ${count} new` }).first();

const tests = [
  {
    name: "support: filters tickets, replies with a picture and closes the ticket",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/support`);
      await page.getByText("30 tickets", { exact: true }).waitFor();

      await page.getByLabel("Status", { exact: true }).selectOption({ label: "Waiting for a reply" });
      await page.waitForURL(/status=open/);
      await page.getByRole("searchbox", { name: "Search" }).fill("  TKT-1001 ");
      await page.waitForURL(/search=TKT-1001/);
      await page.getByText("1 ticket", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Open: Guard attendance not syncing since this morning" }).click();
      await page.getByRole("heading", { name: "Guard attendance not syncing since this morning" }).waitFor();

      // A reply with a picture: the file goes to storage first, then the message is sent.
      await page.locator('input[type="file"]').setInputFiles({ name: "gate-post.png", mimeType: "image/png", buffer: PNG });
      await page.getByText("Ready to send").first().waitFor();
      await page.getByLabel("Your reply").fill("We restarted the attendance sync. Please check the Salmiya site again.");
      await page.getByRole("button", { name: "Send reply" }).click();
      const log = page.getByRole("log", { name: "Messages" });
      await log.getByText("We restarted the attendance sync. Please check the Salmiya site again.").waitFor();
      await log.locator("img").last().waitFor();
      await page.getByText("Replied").first().waitFor();

      await page.getByRole("button", { name: "Close ticket" }).click();
      const dialog = page.getByRole("dialog", { name: "Close the ticket “Guard attendance not syncing since this morning”?" });
      // The safe choice comes first.
      assert.deepEqual(await dialog.getByRole("button").allInnerTexts(), ["Keep it open", "Close ticket"]);
      await dialog.getByRole("button", { name: "Close ticket" }).click();
      await toast(page, "The ticket “Guard attendance not syncing since this morning” is closed.").waitFor();
      await page.getByText("This ticket is closed, so no more replies can be sent.").waitFor();
      assert.equal(await page.getByLabel("Your reply").count(), 0);
    },
  },
  {
    name: "support: gives a ticket to a sub admin team",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/support?search=TKT-1004`);
      await page.getByRole("button", { name: "Give to a team: Request to change the company email address" }).click();
      const dialog = page.getByRole("dialog", { name: "Give “Request to change the company email address” to a team" });
      await dialog.getByRole("button", { name: "Give to team" }).click();
      await dialog.getByText("Choose a team.").waitFor();
      await dialog.getByLabel("Team", { exact: true }).selectOption({ label: "Support desk" });
      await dialog.getByLabel("Note for the team").fill("Please confirm the new email with the company owner by phone.");
      await dialog.getByRole("button", { name: "Give to team" }).click();
      await toast(page, "The ticket “Request to change the company email address” was given to the team.").waitFor();
      await page.getByRole("row", { name: /Request to change the company email address/ }).getByText("With Support desk").waitFor();
    },
  },
  {
    name: "sos: a new alert shows up live, opens and gets a reply",
    async run({ page, base, mock }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/sos`);
      await page.getByText("28 alerts", { exact: true }).waitFor();
      await waitForLive(mock, OWNER);
      const response = await fetch(`${mock.url}/__mock-realtime/sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Fire alarm in the car park, guards are moving people out." }),
      });
      assert.equal(response.status, 200);
      const banner = page.getByRole("alert").filter({ hasText: "1 active SOS alert" });
      await banner.getByText("Fire alarm in the car park, guards are moving people out.").waitFor();
      await banner.getByRole("link", { name: "Open" }).click();
      await page.waitForURL(/\/en\/sos\/[a-f\d]{24}/);
      await page.getByRole("heading", { name: /^SOS from / }).waitFor();
      await page.getByRole("link", { name: "Open in Google Maps" }).waitFor();

      await page.getByRole("button", { name: "Send reply" }).click();
      await page.getByText("Write at least 2 characters.").waitFor();
      await page.getByLabel("Your reply").fill("Civil defence is on the way. Keep everyone at the assembly point.");
      await page.getByRole("button", { name: "Send reply" }).click();
      await toast(page, "Your reply was sent.").waitFor();
      await page.getByText("Civil defence is on the way. Keep everyone at the assembly point.").waitFor();
      await page.getByRole("heading", { name: "1 reply" }).waitFor();
    },
  },
  {
    name: "notes: adds a note, edits it and deletes it",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/notes`);
      await page.getByRole("button", { name: "Add note" }).click();
      const add = page.getByRole("dialog", { name: "Add a note" });
      await add.getByRole("button", { name: "Add note" }).click();
      await add.getByText("Enter a title.").waitFor();
      await add.getByText("Write the note.").waitFor();
      await add.getByLabel("Title").fill("Ramadan shift times");
      await add.getByLabel("Note", { exact: true }).fill("Night shift starts at 9 PM and ends at 5 AM during Ramadan.");
      await add.locator('input[type="file"]').setInputFiles({ name: "rota.png", mimeType: "image/png", buffer: PNG });
      await add.getByText("Ready to send").first().waitFor();
      await add.getByRole("button", { name: "Add note" }).click();
      await toast(page, "The note “Ramadan shift times” was added.").waitFor();

      await page.getByRole("searchbox", { name: "Search" }).fill("Ramadan shift");
      await page.waitForURL(/search=Ramadan/);
      const row = page.getByRole("row", { name: /Ramadan shift times/ });
      await row.getByText("1 file").waitFor();
      await row.getByRole("button", { name: /Open/ }).click();
      const view = page.getByRole("dialog", { name: "Ramadan shift times" });
      await view.getByText("Written by You").waitFor();
      await view.getByRole("button", { name: "Edit note" }).click();
      const edit = page.getByRole("dialog", { name: "Edit “Ramadan shift times”" });
      await edit.getByLabel("Title").fill("Ramadan shift times – all sites");
      await edit.getByRole("button", { name: "Save note" }).click();
      await toast(page, "The note “Ramadan shift times – all sites” was saved.").waitFor();

      await page.getByRole("row", { name: /Ramadan shift times – all sites/ }).getByRole("button", { name: /Open/ }).click();
      await page.getByRole("dialog", { name: "Ramadan shift times – all sites" }).getByRole("button", { name: "Delete note" }).click();
      const confirm = page.getByRole("dialog", { name: "Delete the note “Ramadan shift times – all sites”?" });
      assert.deepEqual(await confirm.getByRole("button").allInnerTexts(), ["Keep note", "Delete note"]);
      await confirm.getByRole("button", { name: "Delete note" }).click();
      await toast(page, "The note “Ramadan shift times – all sites” was deleted.").waitFor();
      await page.getByText("26 notes", { exact: true }).waitFor();
      assert.equal(await page.getByRole("row", { name: /Ramadan shift times/ }).count(), 0);
    },
  },
  {
    name: "feedback: filters by sender, topic and rating and opens one",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/feedback`);
      await page.getByRole("link", { name: "Guards" }).click();
      await page.waitForURL(/from=guards/);
      await page.getByText("12 feedback", { exact: true }).waitFor();
      await page.getByLabel("Rating", { exact: true }).selectOption({ label: "Excellent" });
      await page.waitForURL(/rating=5/);
      const rows = page.getByRole("row").filter({ has: page.getByRole("button", { name: "View" }) });
      const count = await rows.count();
      assert.ok(count > 0, "expected excellent ratings from guards");
      for (let index = 0; index < count; index += 1) await rows.nth(index).getByText("Excellent").waitFor();
      await rows.first().getByRole("button", { name: "View" }).click();
      const dialog = page.getByRole("dialog", { name: /^Feedback from / });
      await dialog.getByText("Excellent").waitFor();
      await dialog.getByRole("button", { name: "Close" }).click();

      // Nothing matches: the empty state offers to clear the filters.
      await page.getByRole("searchbox", { name: "Search" }).fill("no such words anywhere");
      await page.getByText("No feedback matches these filters.").waitFor();
      await page.getByRole("button", { name: "Clear filters" }).first().click();
      await page.waitForURL((url) => !url.search.includes("rating="));
    },
  },
  {
    name: "notifications: marks one read, opens one and deletes one",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/notifications`);
      await page.getByText("5 unread notifications").waitFor();
      const first = page.getByRole("listitem").filter({ hasText: "New reply on a support ticket" }).first();
      await first.getByRole("button", { name: /Mark as read/ }).click();
      await page.getByText("4 unread notifications").waitFor();
      await page.getByRole("link", { name: /Notifications.*4/ }).first().waitFor();

      await page.getByRole("listitem").filter({ hasText: "New SOS alert" }).first().getByRole("button", { name: /^Open/ }).click();
      await page.waitForURL(/\/en\/sos\/[a-f\d]{24}/);
      await page.getByRole("heading", { name: /^SOS from / }).waitFor();

      await page.goto(`${base}/en/notifications`);
      await page.getByText("3 unread notifications").waitFor();
      await page.getByRole("listitem").filter({ hasText: "System maintenance tonight" }).getByRole("button", { name: /Delete/ }).click();
      const confirm = page.getByRole("dialog", { name: "Delete the notification “System maintenance tonight”?" });
      assert.deepEqual(await confirm.getByRole("button").allInnerTexts(), ["Keep it", "Delete notification"]);
      await confirm.getByRole("button", { name: "Delete notification" }).click();
      await toast(page, "The notification was deleted.").waitFor();
      await page.getByText("System maintenance tonight").waitFor({ state: "detached" });

      await page.getByRole("button", { name: "Mark all as read" }).click();
      await toast(page, "All notifications are marked as read.").waitFor();
      await page.getByText("You have read all your notifications.").waitFor();
    },
  },
  {
    name: "chat: reads a conversation, sends and edits a message, and gets one live",
    async run({ page, base, mock }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/chat`);
      await menuLink(page, "Chat", 7).waitFor();
      const inbox = page.getByRole("list", { name: "Conversations" });
      await inbox.getByRole("link", { name: /Abdullah Salem Al Enezi/ }).click();
      await page.waitForURL(new RegExp(`c=${AL_NOOR_CHAT}`));
      const conversation = page.getByRole("region", { name: "Abdullah Salem Al Enezi" });
      const log = conversation.getByRole("log", { name: "Messages" });
      await log.getByText("Here is the photo of the new gate post.").waitFor();
      // Opening it marks it read: the menu count drops by its 2 unread messages.
      await menuLink(page, "Chat", 5).waitFor();

      await conversation.getByRole("button", { name: "Send" }).click();
      await conversation.getByText("Write a message or add a file.").waitFor();
      await conversation.getByLabel("Message", { exact: true }).fill("Yes, one more site is fine. Send the address please.");
      await conversation.getByRole("button", { name: "Send" }).click();
      const mine = log.getByRole("listitem").filter({ hasText: "Yes, one more site is fine. Send the address please." });
      await mine.waitFor();

      await mine.getByRole("button", { name: "Options" }).click();
      await mine.getByRole("button", { name: "Edit" }).click();
      await conversation.getByLabel("Message", { exact: true }).fill("Yes, one more site is fine. Send the full address please.");
      await conversation.getByRole("button", { name: "Save changes" }).click();
      const edited = log.getByRole("listitem").filter({ hasText: "Send the full address please." });
      await edited.getByText("Edited").waitFor();

      // A message arrives from another company while this one is open.
      await waitForLive(mock, OWNER);
      const response = await fetch(`${mock.url}/__mock-realtime/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: "66c000000000000000000003", to: OWNER, msg: "Can you check our invoice for December?" }),
      });
      assert.equal(response.status, 200);
      await inbox.getByRole("link", { name: /Can you check our invoice for December\?/ }).waitFor();

      // Company staff can write, but no reply box is offered; one sentence says why.
      await inbox.getByRole("link", { name: /Hussain Ali Al Baghli/ }).click();
      const staff = page.getByRole("region", { name: "Hussain Ali Al Baghli" });
      await staff.getByText(/Maham does not let admins reply to company staff/).waitFor();
      assert.equal(await staff.getByLabel("Message", { exact: true }).count(), 0);
    },
  },
  {
    name: "chat: creates a group and starts a new chat",
    async run({ page, base }) {
      await signIn(page, base, accounts.owner);
      await page.goto(`${base}/en/chat`);
      await page.getByRole("list", { name: "Conversations" }).waitFor();

      await page.getByRole("button", { name: "New group" }).click();
      const form = page.getByRole("dialog", { name: "New group" });
      await form.getByRole("button", { name: "Create group" }).click();
      await form.getByText("Enter a group name.").waitFor();
      await form.getByText("Pick at least one person for the group.").waitFor();
      await form.getByLabel("Group name").fill("Salmiya weekend cover");
      await form.getByRole("searchbox", { name: "Search people" }).fill("Hamad");
      await form.getByRole("checkbox", { name: "Hamad Al Ajmi" }).check({ force: true });
      await form.getByText("1 person picked").waitFor();
      await form.getByRole("button", { name: "Create group" }).click();
      await toast(page, "Group Salmiya weekend cover created.").waitFor();
      const group = page.getByRole("region", { name: "Salmiya weekend cover" });
      await group.getByText("2 members").waitFor();

      await page.getByRole("button", { name: "New chat" }).click();
      const contacts = page.getByRole("dialog", { name: "New chat" });
      await contacts.getByRole("searchbox", { name: "Search people" }).fill("Talal");
      await contacts.getByRole("button", { name: "Message Talal Al Fadhli" }).click();
      const talal = page.getByRole("region", { name: "Talal Al Fadhli" });
      await talal.getByLabel("Message", { exact: true }).fill("Good evening, your package renewal is ready.");
      await talal.getByRole("button", { name: "Send" }).click();
      await talal.getByRole("log", { name: "Messages" }).getByText("Good evening, your package renewal is ready.").waitFor();
    },
  },
  {
    name: "support and feedback: a limited sub admin sees only what her role allows",
    async run({ page, base }) {
      // Noura's role lists support tickets and SOS alerts, without the ticket chat, feedback or other writers' notes.
      await signIn(page, base, accounts.subAdmin);
      await page.goto(`${base}/en/support`);
      await page.getByText("2 tickets", { exact: true }).waitFor();
      assert.equal(await page.getByRole("button", { name: /^Give to a team/ }).count(), 0);
      await page.getByRole("link", { name: /^Open: / }).first().click();
      await page.getByText("Your role can see this ticket but not its messages.").waitFor();
      assert.equal(await page.getByLabel("Your reply").count(), 0);
      assert.equal(await page.getByRole("button", { name: "Close ticket" }).count(), 0);

      await page.goto(`${base}/en/feedback`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();

      await page.goto(`${base}/en/notes?by=companies`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();
      await page.goto(`${base}/en/notes`);
      const views = page.getByRole("navigation", { name: "Written by" });
      await views.getByRole("link", { name: "Sub admins" }).waitFor();
      assert.deepEqual(await views.getByRole("link").allInnerTexts(), ["Platform owner", "Sub admins"]);
    },
  },
];

export default tests;
