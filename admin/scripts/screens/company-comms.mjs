/**
 * Messages in the Company and Site panels (batch C6): support tickets, chat, SOS, notifications,
 * news and announcements, send notification and email, and the company's app pages, against
 * mock/data/company-comms.mjs. The ids are the practice data's own (made in order).
 */
import { signIn } from "../lib/accounts.mjs";

/** An employee's ticket waiting for the owner's review. */
const PENDING_TICKET = "67c600000000000000000009";
/** An employee ticket the owner gave to Sharq (it has a conversation). */
const SHARQ_TICKET = "67c60000000000000000000d";
/** An employee ticket given to the Front desk role. */
const FRONT_DESK_TICKET = "67c60000000000000000000c";
const SOS_WITH_REPLIES = "67c620000000000000000002";
const NEWS = "67c640000000000000000001";
const SENT_NOTIFICATION = "67c660000000000000000001";
const DANA_CHAT = "67b000000000000000000001_67c690000000000000000001";

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
};

/** Clicks a button (in an open dialog when there is one) and waits for the next dialog. */
const press = (name) => async (page) => {
  const scope = (await page.getByRole("dialog").count()) ? page.getByRole("dialog").last() : page.locator("main");
  await scope.getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("dialog").or(page.getByRole("alertdialog")).last().waitFor();
  await settle(page);
};

const top = async (page) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page);
};

const then = (...steps) => async (page, context) => {
  for (const step of steps) await step(page, context);
};

/** Sends an empty form so its messages show. */
const submitEmpty = async (page) => {
  const scope = (await page.getByRole("dialog").count()) ? page.getByRole("dialog").last() : page.locator("main");
  await scope.locator("button[type=submit]").last().click();
  await page.locator("[aria-invalid=true]").first().waitFor();
  await settle(page);
};

/** Picks "Our employees" and ticks two of them. */
const pickEmployees = async (page) => {
  await page.getByRole("radio", { name: /^Our employees|^عمالنا/ }).check({ force: true });
  await page.getByRole("checkbox", { name: "Dil Bahadur Gurung" }).check({ force: true });
  await page.getByRole("checkbox", { name: "Khaled Fahad Al Kandari" }).check({ force: true });
  await settle(page);
};

/** Clicks a button that checks the form, and waits for its first problem. */
const pressForProblems = (name) => async (page) => {
  await page.locator("main").getByRole("button", { name, exact: true }).first().click();
  await page.locator("[aria-invalid=true], [role=alert]").first().waitFor();
  await settle(page);
};

/** Fills the four languages of the notification form and opens the review dialog. */
const fillNotification = async (page) => {
  await pickEmployees(page);
  for (const name of ["English", "Arabic", "Hindi", "Urdu"]) {
    await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
    await page.getByRole("textbox", { name: "Title", exact: true }).fill(`Bring your ID card (${name})`);
    await page.getByRole("textbox", { name: "Message", exact: true }).fill(`The client checks ID cards at the gate tomorrow (${name}).`);
  }
  await page.getByRole("button", { name: "Review and send" }).click();
  await page.getByRole("dialog", { name: "Send now?" }).waitFor();
  await settle(page);
};

/** Signs in as the limited "Front desk" staff member (not in lib/accounts.mjs), then opens `url`. */
const asFrontDesk = (url) => async (page, { baseUrl }) => {
  await page.context().clearCookies();
  const locale = url.startsWith("/ar") ? "ar" : "en";
  await signIn(page, baseUrl, { email: "dana.frontdesk@albayan-security.example" }, { password: "Maham@12345", locale });
  await page.goto(`${baseUrl}${url}`, { waitUntil: "networkidle" });
  await settle(page);
};

const owner = { signIn: "companyOwner" };
const site = { signIn: "siteManager" };
const desktop = { viewport: "desktop" };
const phone = { viewport: "phone" };

const shots = [
  // Support tickets
  { name: "c6-01-support-ours-en-desktop", url: "/en/company/support?tab=ours", ...desktop, ...owner, fullPage: true },
  { name: "c6-02-support-ours-ar-desktop", url: "/ar/company/support?tab=ours", ...desktop, ...owner, fullPage: true },
  { name: "c6-03-support-en-phone", url: "/en/company/support?tab=ours", ...phone, ...owner, fullPage: true },
  { name: "c6-04-support-filters-en-desktop", url: "/en/company/support?tab=ours&raised=employee&review=pending", ...desktop, ...owner, fullPage: true },
  { name: "c6-05-support-admin-en-desktop", url: "/en/company/support", ...desktop, ...owner, fullPage: true },
  { name: "c6-06-ticket-review-en-desktop", url: `/en/company/support/${PENDING_TICKET}`, ...desktop, ...owner, fullPage: true },
  { name: "c6-07-ticket-approve-dialog-en-desktop", url: `/en/company/support/${PENDING_TICKET}`, ...desktop, ...owner, before: press("Review") },
  { name: "c6-08-ticket-close-confirm-en-desktop", url: `/en/company/support/${PENDING_TICKET}`, ...desktop, ...owner, before: press("Close ticket") },
  { name: "c6-09-ticket-new-errors-en-desktop", url: "/en/company/support/new", ...desktop, ...owner, before: then(submitEmpty, top) },
  { name: "c6-10-ticket-new-ar-desktop", url: "/ar/company/support/new", ...desktop, ...owner },
  { name: "c6-11-site-support-employees-en-desktop", url: "/en/site/support?tab=employees", ...desktop, ...site, fullPage: true },
  { name: "c6-12-site-support-empty-en-desktop", url: "/en/site/support?tab=supervisors", ...desktop, ...site },
  { name: "c6-13-site-ticket-en-desktop", url: `/en/site/support/${SHARQ_TICKET}`, ...desktop, ...site, fullPage: true },
  { name: "c6-14-site-ticket-ar-desktop", url: `/ar/site/support/${SHARQ_TICKET}`, ...desktop, ...site, fullPage: true },
  { name: "c6-15-site-ticket-en-phone", url: `/en/site/support/${SHARQ_TICKET}`, ...phone, ...site, fullPage: true },
  { name: "c6-16-support-front-desk-en-desktop", url: "/en/login", ...desktop, before: asFrontDesk(`/en/company/support/${FRONT_DESK_TICKET}`), fullPage: true },

  // Chat
  { name: "c6-17-chat-en-desktop", url: `/en/company/chat?c=${DANA_CHAT}`, ...desktop, ...owner },
  { name: "c6-18-chat-ar-desktop", url: `/ar/company/chat?c=${DANA_CHAT}`, ...desktop, ...owner },
  { name: "c6-19-chat-en-phone", url: "/en/company/chat", ...phone, ...owner, fullPage: true },
  { name: "c6-20-chat-site-en-desktop", url: "/en/site/chat", ...desktop, ...site },

  // SOS
  { name: "c6-21-sos-en-desktop", url: "/en/company/sos", ...desktop, ...owner, fullPage: true },
  { name: "c6-22-sos-ar-desktop", url: "/ar/company/sos", ...desktop, ...owner, fullPage: true },
  { name: "c6-23-sos-en-phone", url: "/en/company/sos", ...phone, ...owner, fullPage: true },
  { name: "c6-24-sos-empty-en-desktop", url: "/en/company/sos?from=2020-01-01&to=2020-01-31", ...desktop, ...owner },
  { name: "c6-25-sos-details-en-desktop", url: `/en/company/sos/${SOS_WITH_REPLIES}`, ...desktop, ...owner, fullPage: true },
  { name: "c6-26-sos-details-ar-desktop", url: `/ar/company/sos/${SOS_WITH_REPLIES}`, ...desktop, ...owner, fullPage: true },
  { name: "c6-27-sos-site-en-phone", url: "/en/site/sos", ...phone, ...site, fullPage: true },
  { name: "c6-28-sos-send-dialog-en-desktop", url: "/en/site/sos", ...desktop, ...site, before: press("Send SOS") },
  { name: "c6-29-sos-send-dialog-ar-desktop", url: "/ar/site/sos", ...desktop, ...site, before: press("إرسال تنبيه طوارئ") },

  // Notifications
  { name: "c6-30-notifications-en-desktop", url: "/en/company/notifications", ...desktop, ...owner, fullPage: true },
  { name: "c6-31-notifications-ar-desktop", url: "/ar/company/notifications", ...desktop, ...owner, fullPage: true },
  { name: "c6-32-notifications-site-en-phone", url: "/en/site/notifications", ...phone, ...site, fullPage: true },

  // News and announcements
  { name: "c6-33-news-en-desktop", url: "/en/company/news", ...desktop, ...owner, fullPage: true },
  { name: "c6-34-news-ar-desktop", url: "/ar/company/news", ...desktop, ...owner, fullPage: true },
  { name: "c6-35-news-sent-to-us-en-desktop", url: "/en/company/news?view=assigned", ...desktop, ...owner, fullPage: true },
  { name: "c6-36-news-empty-en-desktop", url: "/en/company/news?search=nothing%20like%20this", ...desktop, ...owner },
  { name: "c6-37-news-form-errors-en-desktop", url: "/en/company/news/new", ...desktop, ...owner, before: then(pressForProblems("Review and save"), top), fullPage: true },
  { name: "c6-38-news-details-en-desktop", url: `/en/company/news/${NEWS}`, ...desktop, ...owner, fullPage: true },
  { name: "c6-39-news-delete-confirm-en-desktop", url: `/en/company/news/${NEWS}`, ...desktop, ...owner, before: press("Delete") },
  { name: "c6-40-news-site-en-phone", url: "/en/site/news", ...phone, ...site, fullPage: true },
  { name: "c6-41-announcements-en-desktop", url: "/en/company/announcements", ...desktop, ...owner, fullPage: true },
  { name: "c6-42-announcements-site-ar-desktop", url: "/ar/site/announcements", ...desktop, ...site, fullPage: true },

  // Send notification and email
  { name: "c6-43-send-notification-en-desktop", url: "/en/company/send-notification", ...desktop, ...owner, fullPage: true },
  { name: "c6-44-send-notification-ar-desktop", url: "/ar/company/send-notification", ...desktop, ...owner, fullPage: true },
  { name: "c6-45-send-notification-filters-en-phone", url: "/en/company/send-notification?audience=guard", ...phone, ...owner, fullPage: true },
  { name: "c6-46-send-notification-errors-en-desktop", url: "/en/company/send-notification/new", ...desktop, ...owner, before: then(pickEmployees, pressForProblems("Review and send"), top), fullPage: true },
  { name: "c6-47-send-notification-confirm-en-desktop", url: "/en/company/send-notification/new", ...desktop, ...owner, before: fillNotification },
  { name: "c6-48-send-notification-form-ar-desktop", url: "/ar/company/send-notification/new", ...desktop, ...owner, before: then(pickEmployees, top), fullPage: true },
  { name: "c6-49-sent-notification-en-desktop", url: `/en/company/send-notification/${SENT_NOTIFICATION}`, ...desktop, ...owner, fullPage: true },
  { name: "c6-50-send-email-en-desktop", url: "/en/company/send-email", ...desktop, ...owner, fullPage: true },
  { name: "c6-51-send-email-form-en-phone", url: "/en/company/send-email/new", ...phone, ...owner, fullPage: true },

  // The company's app pages
  { name: "c6-52-cms-en-desktop", url: "/en/company/cms", ...desktop, ...owner, fullPage: true },
  { name: "c6-53-cms-ar-desktop", url: "/ar/company/cms", ...desktop, ...owner, fullPage: true },
  { name: "c6-54-cms-edit-errors-en-desktop", url: "/en/company/cms/terms", ...desktop, ...owner, before: then(pressForProblems("Save page"), top), fullPage: true },
  { name: "c6-55-cms-edit-en-phone", url: "/en/company/cms/privacy", ...phone, ...owner, fullPage: true },

  // Front desk staff: no access to what the role lacks
  { name: "c6-56-no-access-front-desk-en-desktop", url: "/en/login", ...desktop, before: asFrontDesk("/en/company/sos") },
];

export default shots;
