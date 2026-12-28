/**
 * Messages in the Company and Site panels (batch C6): support tickets, chat, SOS, notifications,
 * news, send notification and email, the company's app pages and feedback, against the practice
 * data in mock/data/company-comms.mjs (people and sites from company-shell.mjs, password
 * Maham@12345). The ids below are the practice data's own (made in order, so they stay the same).
 */
import assert from "node:assert/strict";

import { signIn } from "../lib/accounts.mjs";

const PASSWORD = "Maham@12345";
const people = {
  owner: { email: "nawaf.owner@albayan-security.example", name: "Nawaf Nasser Al Suwaidan" },
  /** Front desk role: support list and conversations, notification history, news list; no SOS, replies or sending. */
  frontDesk: { email: "dana.frontdesk@albayan-security.example", name: "Dana Faisal Al Roumi" },
  site: { email: "sharq.site@albayan-security.example", name: "Sharq Pearl Residence" },
};
/** "My salary for last month is missing one week", an employee at Sharq, waiting for the owner's review. */
const PENDING_TICKET = "67c600000000000000000009";
const PENDING_SUBJECT = "My salary for last month is missing one week";
/** "Night shift has no relief guard on Fridays", an employee ticket the owner gave to Sharq. */
const SHARQ_TICKET = "67c60000000000000000000d";
/** An employee ticket given to the Front desk role. */
const FRONT_DESK_TICKET = "67c60000000000000000000c";
const LANGS = ["English", "Arabic", "Hindi", "Urdu"];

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

/** Signs out by forgetting the session, then signs in as someone else. */
async function switchTo(page, base, person) {
  await page.context().clearCookies();
  await signInAs(page, base, person);
}

const tests = [
  {
    name: "company-comms: the owner reviews an employee's ticket and gives it to the site",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/support?tab=ours`);
      await page.getByText("27 tickets", { exact: true }).waitFor();
      await page.getByLabel("Review", { exact: true }).selectOption({ label: "Waiting for review" });
      await page.waitForURL(/review=pending/);
      await page.getByLabel("Raised by", { exact: true }).selectOption({ label: "Employee" });
      await page.waitForURL(/raised=employee/);
      // Nothing matches: the empty list offers to clear the filters.
      await page.getByRole("searchbox", { name: "Search by subject" }).fill("no ticket has these words");
      await page.getByText("No tickets match these filters.").waitFor();
      await page.getByRole("button", { name: "Clear filters" }).first().click();
      await page.waitForURL((url) => !url.search.includes("raised="));

      await page.getByRole("link", { name: `Open: ${PENDING_SUBJECT}` }).click();
      await page.waitForURL(new RegExp(`/en/company/support/${PENDING_TICKET}`));
      await page.getByText("The conversation shows once the company owner has reviewed the ticket.", { exact: false }).waitFor();
      await page.getByRole("button", { name: "Review", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: `Review “${PENDING_SUBJECT}”` });
      await dialog.getByRole("radio", { name: "The site" }).check({ force: true });
      await dialog.getByText("The site: Sharq Pearl Residence").waitFor();
      await dialog.getByLabel("Note for them").fill("Please check the rota and answer today.");
      await dialog.getByRole("button", { name: "Approve and give" }).click();
      await toast(page, "was given").waitFor();
      await page.getByText("Site: Sharq Pearl Residence").first().waitFor();
      // Given to the site: the owner reads along but no longer replies or closes.
      await page.getByText("This ticket was given to someone else. They answer it now.").waitFor();
      assert.equal(await page.getByRole("button", { name: "Close ticket" }).count(), 0);

      // The site now has it under "From employees".
      await switchTo(page, base, people.site);
      await page.goto(`${base}/en/site/support?tab=employees`);
      await page.getByRole("link", { name: `Open: ${PENDING_SUBJECT}` }).waitFor();
    },
  },
  {
    name: "company-comms: the owner asks Admin for help and sees every problem first",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/support`);
      await page.getByRole("link", { name: "Ask Admin" }).click();
      await page.waitForURL(/\/en\/company\/support\/new/);
      await page.getByRole("button", { name: "Send ticket" }).click();
      await page.getByText("Write a subject.").waitFor();
      await page.getByText("Write what you need.").waitFor();
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("name")), "subject");
      await page.getByLabel("Subject", { exact: true }).fill("12345");
      await page.getByLabel("What do you need?", { exact: true }).fill("The payslip export leaves out night shifts that end after midnight.");
      await page.getByRole("button", { name: "Send ticket" }).click();
      await page.getByText("The subject needs some letters, not only numbers or signs.").waitFor();
      await page.getByLabel("Subject", { exact: true }).fill("Payslip export misses night shifts");
      await page.getByRole("button", { name: "Send ticket" }).click();
      await page.waitForURL(/\/en\/company\/support(\?|$)/);
      await toast(page, "Ticket sent.").waitFor();
      await page.getByRole("link", { name: "Open: Payslip export misses night shifts" }).waitFor();
    },
  },
  {
    name: "company-comms: the site sends an SOS and the owner answers it",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      await page.goto(`${base}/en/site/sos`);
      await page.getByRole("button", { name: "Send SOS" }).click();
      const dialog = page.getByRole("dialog", { name: "Send an SOS alert" });
      await dialog.getByLabel("What is happening?").fill("x");
      await dialog.getByRole("button", { name: "Send SOS now" }).click();
      await dialog.getByText("Write at least 2 characters, or leave it empty.").waitFor();
      await dialog.getByLabel("What is happening?").fill("Smoke from the basement car park, the building is being cleared.");
      await dialog.getByRole("button", { name: "Send SOS now" }).click();
      // The browser gives no place here, so the site's saved address is used.
      await toast(page, "SOS sent with the site's saved address.").waitFor();
      await page.getByText("Smoke from the basement car park, the building is being cleared.").first().waitFor();

      await switchTo(page, base, people.owner);
      await page.goto(`${base}/en/company/sos`);
      await page.getByText("28 alerts", { exact: true }).waitFor();
      // Newest first: the new alert is the first card, with the site's name large.
      const cards = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: /^Open: / }) });
      await cards.first().getByText("Smoke from the basement car park, the building is being cleared.").waitFor();
      await cards.first().getByRole("link", { name: "Open: Sharq Pearl Residence" }).click();
      await page.waitForURL(/\/en\/company\/sos\/[a-f\d]{24}/);
      await page.getByRole("heading", { name: "Sharq Pearl Residence", level: 1 }).waitFor();
      await page.getByLabel("Your reply").fill("The fire brigade is on the way. Keep everyone at the assembly point.");
      await page.getByRole("button", { name: "Send reply" }).click();
      await toast(page, "Your reply was sent.").waitFor();
      await page.getByRole("heading", { name: "1 reply" }).waitFor();
    },
  },
  {
    name: "company-comms: the owner starts a chat with a site and the site reads it",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/chat`);
      await page.getByRole("list", { name: "Conversations" }).getByRole("link", { name: /Dana Faisal Al Roumi/ }).waitFor();
      await page.getByRole("button", { name: "New chat" }).click();
      const contacts = page.getByRole("dialog", { name: "New chat" });
      await contacts.getByRole("searchbox", { name: "Search people" }).fill("Sharq");
      await contacts.getByRole("button", { name: "Message Sharq Pearl Residence" }).click();
      const chat = page.getByRole("region", { name: "Sharq Pearl Residence" });
      await chat.getByLabel("Message", { exact: true }).fill("Please send me tonight's guard list before 9 PM.");
      await chat.getByRole("button", { name: "Send" }).click();
      await chat.getByRole("log", { name: "Messages" }).getByText("Please send me tonight's guard list before 9 PM.").waitFor();

      await switchTo(page, base, people.site);
      await page.goto(`${base}/en/site/chat`);
      const inbox = page.getByRole("list", { name: "Conversations" });
      await inbox.getByRole("link", { name: /Nawaf Nasser Al Suwaidan/ }).click();
      const reply = page.getByRole("region", { name: "Nawaf Nasser Al Suwaidan" });
      await reply.getByRole("log", { name: "Messages" }).getByText("Please send me tonight's guard list before 9 PM.").waitFor();
      await reply.getByLabel("Message", { exact: true }).fill("Sending it within the hour.");
      await reply.getByRole("button", { name: "Send" }).click();
      await reply.getByRole("log", { name: "Messages" }).getByText("Sending it within the hour.").waitFor();
    },
  },
  {
    name: "company-comms: the owner adds news for two staff roles",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/news`);
      await page.getByText("26 news items", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Add news" }).click();
      await page.waitForURL(/\/en\/company\/news\/new/);
      await page.getByRole("radio", { name: /^Our staff/ }).check({ force: true });
      await page.getByRole("button", { name: "Review and save" }).click();
      await page.getByText("Tick at least one role.").waitFor();
      await page.getByRole("checkbox", { name: "Supervisor", exact: true }).check({ force: true });
      await page.getByRole("checkbox", { name: "HR", exact: true }).check({ force: true });
      await page.getByRole("textbox", { name: "Title", exact: true }).fill("New radio channels from Sunday");
      await writeRich(page, "Text", "Use channel 4 for the gates and channel 6 for patrols.");
      await page.getByRole("button", { name: "Review and save" }).click();
      const review = page.getByRole("dialog", { name: "Ready to save?" });
      await review.getByText("our staff with these roles: Supervisor and HR", { exact: false }).waitFor();
      await review.getByRole("button", { name: "Save now" }).click();
      await page.waitForURL(/\/en\/company\/news$/);
      await toast(page, "News added.").waitFor();
      await page.getByText("27 news items", { exact: true }).waitFor();
      await page.getByRole("link", { name: "New radio channels from Sunday", exact: true }).waitFor();
    },
  },
  {
    name: "company-comms: the owner sends a notification to one employee",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/send-notification`);
      await page.getByText("21 notifications", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Send a notification" }).click();
      await page.waitForURL(/\/en\/company\/send-notification\/new/);
      await page.getByRole("radio", { name: /^Our employees/ }).check({ force: true });
      await page.getByRole("button", { name: "Review and send" }).click();
      await page.getByText("Tick at least one employee.").waitFor();
      await page.getByRole("searchbox", { name: "Find by name" }).fill("Dil Bahadur");
      await page.getByRole("checkbox", { name: "Dil Bahadur Gurung" }).check({ force: true });
      await page.getByText("1 chosen", { exact: true }).waitFor();
      for (const lang of LANGS) {
        await tab(page, lang).click();
        await page.getByRole("textbox", { name: "Title", exact: true }).fill(`Bring your ID card (${lang})`);
        await page.getByRole("textbox", { name: "Message", exact: true }).fill(`The client checks ID cards at the gate tomorrow (${lang}).`);
      }
      await page.getByRole("button", { name: "Review and send" }).click();
      const review = page.getByRole("dialog", { name: "Send now?" });
      await review.getByText("It goes to this employee: Dil Bahadur Gurung, in English, Arabic, Hindi and Urdu.").waitFor();
      assert.deepEqual(await review.getByRole("button").allInnerTexts(), ["Go back and change", "Send now"]);
      await review.getByRole("button", { name: "Send now" }).click();
      await page.waitForURL(/\/en\/company\/send-notification$/);
      await toast(page, "Notification sent to 1 person.").waitFor();
      await page.getByText("22 notifications", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Bring your ID card (English)", exact: true }).waitFor();
    },
  },
  {
    name: "company-comms: the owner emails two sites",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/send-email/new`);
      await page.getByRole("radio", { name: /^Our site management/ }).check({ force: true });
      await page.getByRole("checkbox", { name: "Sharq Pearl Residence" }).check({ force: true });
      await page.getByRole("checkbox", { name: "Salmiya Gate Offices" }).check({ force: true });
      for (const lang of LANGS) {
        await tab(page, lang).click();
        await page.getByRole("textbox", { name: "Subject", exact: true }).fill(`Visitor passes from Sunday (${lang})`);
        await writeRich(page, "Message", "Collect the new visitor passes from the Sharq office.");
      }
      await page.getByRole("button", { name: "Review and send" }).click();
      const review = page.getByRole("dialog", { name: "Send now?" });
      await review.getByText("these 2 sites: Salmiya Gate Offices and Sharq Pearl Residence", { exact: false }).waitFor();
      await review.getByRole("button", { name: "Send now" }).click();
      await page.waitForURL(/\/en\/company\/send-email\/67c6/);
      await toast(page, "Email sent to 2 people.").waitFor();
      await page.getByRole("heading", { name: "Visitor passes from Sunday (English)", level: 1 }).waitFor();
    },
  },
  {
    name: "company-comms: the owner writes the licence page in four languages",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/cms`);
      await page.getByText("Your employees see this text in the app.").waitFor();
      await page.getByRole("link", { name: "Edit End user licence agreement" }).click();
      await page.waitForURL(/\/en\/company\/cms\/licence/);
      await page.getByRole("button", { name: "Save page" }).click();
      await page.getByText("Write the text, or add a picture.").first().waitFor();
      const words = { English: "Use the Al Bayan app only for your work.", Arabic: "استخدم تطبيق البيان لعملك فقط.", Hindi: "ऐप केवल काम के लिए है।", Urdu: "ایپ صرف کام کے لیے ہے۔" };
      for (const lang of LANGS) {
        await tab(page, lang).click();
        await writeRich(page, "Page text", words[lang]);
      }
      await page.getByRole("button", { name: "Save page" }).click();
      await page.waitForURL(/\/en\/company\/cms$/);
      await toast(page, "End user licence agreement saved.").waitFor();
    },
  },
  {
    name: "company-comms: a notification opens its ticket and feedback is sent from the menu",
    async run({ page, base }) {
      await signInAs(page, base, people.owner);
      await page.goto(`${base}/en/company/notifications`);
      await page.getByText("4 unread notifications").waitFor();
      await page.getByRole("listitem").filter({ hasText: "New support ticket" }).first().getByRole("button", { name: /^Open/ }).click();
      await page.waitForURL(new RegExp(`/en/company/support/${PENDING_TICKET}`));
      await page.getByRole("heading", { name: PENDING_SUBJECT, level: 1 }).waitFor();

      await page.getByRole("button", { name: `Account menu: ${people.owner.name}` }).click();
      await page.getByRole("button", { name: "Give feedback" }).click();
      const dialog = page.getByRole("dialog", { name: "Give feedback" });
      await dialog.getByRole("button", { name: "Send feedback" }).click();
      await dialog.getByText("Choose how you feel.").waitFor();
      await dialog.getByRole("radio", { name: "Good" }).check({ force: true });
      await dialog.getByRole("radio", { name: "Suggestion" }).check({ force: true });
      await dialog.getByLabel("Your comment").fill("Please add a shift swap button for guards.");
      await dialog.getByRole("button", { name: "Send feedback" }).click();
      await toast(page, "Thank you. Your feedback was sent.").waitFor();
    },
  },
  {
    name: "company-comms: Front desk staff see only what their role allows",
    async run({ page, base }) {
      await signInAs(page, base, people.frontDesk);
      // The menu shows support, news and the notification history, not SOS, email or the app pages.
      await menu(page).getByRole("link", { name: "Support" }).waitFor();
      assert.equal(await menu(page).getByRole("link", { name: "SOS alerts" }).count(), 0);
      assert.equal(await menu(page).getByRole("link", { name: "Send email" }).count(), 0);
      assert.equal(await menu(page).getByRole("link", { name: "App pages" }).count(), 0);

      await page.goto(`${base}/en/company/support?tab=ours`);
      await page.getByText("5 tickets", { exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: /^Give to/ }).count(), 0);
      await page.goto(`${base}/en/company/support/${FRONT_DESK_TICKET}`);
      await page.getByRole("log", { name: "Messages" }).waitFor();
      await page.getByText("Your role can read this conversation but not reply.").waitFor();
      assert.equal(await page.getByRole("button", { name: "Close ticket" }).count(), 0);
      // A ticket that is not given to the role is not there for her.
      await page.goto(`${base}/en/company/support/${PENDING_TICKET}`);
      await page.getByText("This ticket was not found", { exact: false }).first().waitFor();

      await page.goto(`${base}/en/company/send-notification`);
      await page.getByRole("heading", { name: "Send notification", level: 1 }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Send a notification" }).count(), 0);
      await page.goto(`${base}/en/company/send-notification/new`);
      await noAccess(page).waitFor();
      await page.goto(`${base}/en/company/news`);
      await page.getByRole("heading", { name: "News", level: 1 }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add news" }).count(), 0);
      for (const path of ["sos", "send-email", "cms"]) {
        await page.goto(`${base}/en/company/${path}`);
        await noAccess(page).waitFor();
      }
    },
  },
  {
    name: "company-comms: site management answers a ticket given to it and reads its news",
    async run({ page, base }) {
      await signInAs(page, base, people.site);
      assert.equal(await menu(page).getByRole("link", { name: "Send notification" }).count(), 0);
      assert.equal(await menu(page).getByRole("link", { name: "Send email" }).count(), 0);
      await page.goto(`${base}/en/site/support?tab=supervisors`);
      await page.getByText("No site supervisor tickets were given to this site.").waitFor();
      await page.goto(`${base}/en/site/support/${SHARQ_TICKET}`);
      await page.getByLabel("Your reply").fill("A relief guard from Salmiya covers Fridays from this week.");
      await page.getByRole("button", { name: "Send reply" }).click();
      await page.getByRole("log", { name: "Messages" }).getByText("A relief guard from Salmiya covers Fridays from this week.").waitFor();

      await page.goto(`${base}/en/site/news`);
      await page.getByText("9 news items", { exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Add news" }).count(), 0);
      await page.getByRole("link", { name: /^Read/ }).first().click();
      await page.waitForURL(/\/en\/site\/news\/[a-f\d]{24}/);
      assert.equal(await page.getByRole("button", { name: /^Delete/ }).count(), 0);
      // Company-only pages are not in the Site panel.
      await page.goto(`${base}/en/company/send-notification`);
      assert.match(new URL(page.url()).pathname, /^\/en\/site\//);
    },
  },
];

export default tests;
