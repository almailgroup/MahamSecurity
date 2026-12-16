/** News, announcements, policies, sending notifications and emails, website pages and incident types (batch W4). */
const NEWS = "6b1000000000000000000001";
const ANNOUNCEMENT = "6b2000000000000000000004";
const POLICY = "6b3000000000000000000002";
const NOTIFICATION = "6b5000000000000000000001";
const EMAIL = "6b6000000000000000000001";

/** Presses the form's main button with nothing filled in (works in both languages). */
const submitEmpty = async (page) => {
  await page.locator("main form button[type=submit]").last().click();
  await page.locator("main [aria-invalid=true]").first().waitFor();
};
const click = (name) => async (page) => {
  await page.getByRole("button", { name }).first().click();
  await page.getByRole("dialog").last().waitFor();
};
const typeRich = async (page, words) => {
  await page.locator("main [contenteditable=true]").first().click();
  await page.keyboard.type(words);
};

/** A filled-in news item, up to the review step. */
const newsReview = async (page) => {
  await page.getByRole("radio", { name: /^Companies/ }).check({ force: true });
  await page.getByRole("checkbox", { name: "Company owners" }).check({ force: true });
  await page.getByRole("checkbox", { name: /^Supervisor/ }).first().check({ force: true });
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("New check-in rules for night shifts at all client sites");
  await typeRich(page, "From Sunday, every guard checks in with the supervisor before 10:00 PM.");
  await page.locator("main form button[type=submit]").last().click();
  await page.getByRole("dialog").waitFor();
};
const newsPreview = async (page) => {
  await page.getByRole("button", { name: "Preview" }).click();
  await page.getByText("Preview: what people see").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
};
const policyTemplate = async (page) => {
  await page.getByRole("searchbox", { name: "Find a template" }).fill("conduct");
  await page.getByLabel("Policy template", { exact: true }).selectOption({ index: 1 });
};
const arabicTab = async (page) => {
  await page.getByRole("tab", { name: /^Arabic|^العربية/ }).click();
};
const notificationReview = async (page) => {
  await page.getByRole("radio", { name: /^Employees/ }).check({ force: true });
  for (const name of ["English", "Arabic", "Hindi", "Urdu"]) {
    await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
    await page.getByRole("textbox", { name: "Title", exact: true }).fill(`Uniform check (${name})`);
    await page.getByRole("textbox", { name: "Message", exact: true }).fill("Please check your uniform before the shift starts.");
  }
  await page.locator("main form button[type=submit]").last().click();
  await page.getByRole("dialog").waitFor();
};
const emailLink = async (page) => {
  await typeRich(page, "Read the new rules");
  await page.keyboard.press("Shift+Home");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByLabel("Web address of the link").fill("not a link");
  await page.getByRole("button", { name: "Add link" }).click();
};
const termsErrors = async (page) => {
  await page.getByRole("button", { name: /Save page|حفظ الصفحة/ }).click();
  await page.locator("main [aria-invalid=true]").first().waitFor();
};
const incidentErrors = async (page) => {
  await page.getByRole("button", { name: /^(Add incident type|إضافة نوع حادث)$/ }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("button[type=submit]").click();
  await dialog.locator("[aria-invalid=true]").first().waitFor();
};
const incidentEdit = async (page) => {
  await page.getByRole("button", { name: "Edit Trespassing" }).click();
  await page.getByRole("dialog").waitFor();
};
const incidentInUse = async (page) => {
  await page.getByRole("button", { name: "Turn off Theft" }).click();
  await page.getByText("Cannot deactivate this type").first().waitFor();
};

const shots = [
  /* News */
  { name: "news-list-en-desktop", url: "/en/news", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "news-list-ar-desktop", url: "/ar/news", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "news-list-en-phone", url: "/en/news", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "news-filters-en-desktop", url: "/en/news?audience=guard&status=on&search=safety", viewport: "desktop", signIn: "owner" },
  { name: "news-empty-en-desktop", url: "/en/news?search=Zebra", viewport: "desktop", signIn: "owner" },
  { name: "news-form-errors-en-desktop", url: "/en/news/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "news-form-errors-ar-desktop", url: "/ar/news/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "news-form-errors-en-phone", url: "/en/news/new", viewport: "phone", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "news-review-en-desktop", url: "/en/news/new", viewport: "desktop", signIn: "owner", before: newsReview },
  { name: "news-edit-en-desktop", url: `/en/news/${NEWS}/edit`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "news-edit-arabic-tab-en-desktop", url: `/en/news/${NEWS}/edit`, viewport: "desktop", signIn: "owner", fullPage: true, before: arabicTab },
  { name: "news-preview-en-desktop", url: `/en/news/${NEWS}/edit`, viewport: "desktop", signIn: "owner", before: newsPreview },
  { name: "news-details-en-desktop", url: `/en/news/${NEWS}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "news-details-ar-desktop", url: `/ar/news/${NEWS}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "news-details-en-phone", url: `/en/news/${NEWS}`, viewport: "phone", signIn: "owner", fullPage: true },
  { name: "news-confirm-delete-en-desktop", url: `/en/news/${NEWS}`, viewport: "desktop", signIn: "owner", before: click("Delete") },
  { name: "news-list-editor-en-desktop", url: "/en/news", viewport: "desktop", signIn: "contentEditor" },

  /* Announcements */
  { name: "announcements-list-en-desktop", url: "/en/announcements", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "announcements-list-ar-desktop", url: "/ar/announcements", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "announcements-list-en-phone", url: "/en/announcements", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "announcements-form-errors-en-desktop", url: "/en/announcements/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "announcements-details-en-desktop", url: `/en/announcements/${ANNOUNCEMENT}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "announcements-confirm-delete-en-phone", url: "/en/announcements?search=Parking", viewport: "phone", signIn: "owner", before: click("Delete Parking rules at The Avenues") },

  /* Policies */
  { name: "policies-list-en-desktop", url: "/en/policies", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "policies-list-ar-desktop", url: "/ar/policies", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "policies-list-en-phone", url: "/en/policies", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "policies-template-en-desktop", url: "/en/policies/new", viewport: "desktop", signIn: "owner", fullPage: true, before: policyTemplate },
  { name: "policies-form-errors-ar-desktop", url: "/ar/policies/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "policies-details-en-desktop", url: `/en/policies/${POLICY}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "policies-no-list-en-desktop", url: "/en/policies", viewport: "desktop", signIn: "contentEditor" },

  /* Send a notification */
  { name: "send-notification-list-en-desktop", url: "/en/send-notification", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-notification-list-ar-desktop", url: "/ar/send-notification", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-notification-list-en-phone", url: "/en/send-notification", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "send-notification-filters-en-desktop", url: "/en/send-notification?audience=company&from=2026-01-01&to=2026-12-31", viewport: "desktop", signIn: "owner" },
  { name: "send-notification-empty-en-desktop", url: "/en/send-notification?search=Zebra", viewport: "desktop", signIn: "owner" },
  { name: "send-notification-form-errors-en-desktop", url: "/en/send-notification/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "send-notification-form-errors-ar-desktop", url: "/ar/send-notification/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "send-notification-form-errors-en-phone", url: "/en/send-notification/new", viewport: "phone", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "send-notification-review-en-desktop", url: "/en/send-notification/new", viewport: "desktop", signIn: "owner", before: notificationReview },
  { name: "send-notification-details-en-desktop", url: `/en/send-notification/${NOTIFICATION}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-notification-details-ar-desktop", url: `/ar/send-notification/${NOTIFICATION}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-notification-confirm-again-en-desktop", url: "/en/send-notification", viewport: "desktop", signIn: "owner", before: click(/^Send .* again$/) },

  /* Send an email */
  { name: "send-email-list-en-desktop", url: "/en/send-email", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-email-list-ar-desktop", url: "/ar/send-email", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-email-list-en-phone", url: "/en/send-email", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "send-email-form-errors-en-desktop", url: "/en/send-email/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "send-email-form-errors-en-phone", url: "/en/send-email/new", viewport: "phone", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "send-email-link-en-desktop", url: "/en/send-email/new", viewport: "desktop", signIn: "owner", before: emailLink },
  { name: "send-email-details-en-desktop", url: `/en/send-email/${EMAIL}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-email-details-ar-desktop", url: `/ar/send-email/${EMAIL}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "send-email-details-en-phone", url: `/en/send-email/${EMAIL}`, viewport: "phone", signIn: "owner", fullPage: true },

  /* Website pages */
  { name: "pages-list-en-desktop", url: "/en/pages", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "pages-list-ar-desktop", url: "/ar/pages", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "pages-list-en-phone", url: "/en/pages", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "pages-edit-en-desktop", url: "/en/pages/privacy", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "pages-edit-ar-desktop", url: "/ar/pages/privacy", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "pages-edit-en-phone", url: "/en/pages/privacy", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "pages-errors-en-desktop", url: "/en/pages/terms", viewport: "desktop", signIn: "owner", before: termsErrors },
  { name: "pages-errors-ar-desktop", url: "/ar/pages/licence", viewport: "desktop", signIn: "owner", before: termsErrors },
  { name: "pages-read-only-en-desktop", url: "/en/pages/privacy", viewport: "desktop", signIn: "contentEditor", fullPage: true },

  /* Incident types */
  { name: "incident-types-list-en-desktop", url: "/en/incident-types", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "incident-types-list-ar-desktop", url: "/ar/incident-types", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "incident-types-list-en-phone", url: "/en/incident-types", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "incident-types-filters-en-desktop", url: "/en/incident-types?status=off", viewport: "desktop", signIn: "owner" },
  { name: "incident-types-empty-en-desktop", url: "/en/incident-types?search=Zebra", viewport: "desktop", signIn: "owner" },
  { name: "incident-types-form-errors-en-desktop", url: "/en/incident-types", viewport: "desktop", signIn: "owner", before: incidentErrors },
  { name: "incident-types-form-errors-ar-desktop", url: "/ar/incident-types", viewport: "desktop", signIn: "owner", before: incidentErrors },
  { name: "incident-types-form-errors-en-phone", url: "/en/incident-types", viewport: "phone", signIn: "owner", before: incidentErrors },
  { name: "incident-types-edit-en-desktop", url: "/en/incident-types?search=Trespassing", viewport: "desktop", signIn: "owner", before: incidentEdit },
  { name: "incident-types-in-use-en-desktop", url: "/en/incident-types?search=Theft", viewport: "desktop", signIn: "owner", before: incidentInUse },
];

export default shots;
