/**
 * Company setup (batch C7): profile change and account delete requests, the company profile,
 * common settings, selfie reminders, holidays and attendance grace, against
 * mock/data/company-setup.mjs. The ids are the practice data's own.
 */
import { signIn } from "../lib/accounts.mjs";

const SHARQ = "67b300000000000000000001";
const NIGHT_GROUP = "67c740000000000000000001";
const DIL = "67b400000000000000000001";

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
};

/** Clicks the first visible button with this name (or name start), in the open dialog when there is one. */
const press = (name) => async (page) => {
  const scope = (await page.getByRole("dialog").filter({ visible: true }).count()) ? page.getByRole("dialog").filter({ visible: true }).last() : page.locator("main");
  await scope.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first().click();
  await settle(page);
};

/** Presses a button and waits for a dialog. */
const open = (name) => async (page) => {
  await press(name)(page);
  await page.getByRole("dialog").filter({ visible: true }).last().waitFor();
  await settle(page);
};

const fill = (label, value) => async (page) => {
  const scope = (await page.getByRole("dialog").filter({ visible: true }).count()) ? page.getByRole("dialog").filter({ visible: true }).last() : page.locator("main");
  await scope.getByLabel(label, { exact: true }).filter({ visible: true }).first().fill(value);
};

/** Sends the open dialog's form (or the named button's form) so its messages show. */
const submit = (name) => async (page) => {
  await press(name)(page);
  await page.locator("[aria-invalid=true]").filter({ visible: true }).first().waitFor();
  await settle(page);
};

const top = async (page) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page);
};

const then = (...steps) => async (page, context) => {
  for (const step of steps) await step(page, context);
};

/** The limited "Records desk" staff member (not in lib/accounts.mjs). */
const asRecordsDesk = (url) => async (page, { baseUrl }) => {
  await page.context().clearCookies();
  await signIn(page, baseUrl, { email: "maryam.records@albayan-security.example" }, { password: "Maham@12345" });
  await page.goto(`${baseUrl}${url}`, { waitUntil: "networkidle" });
  await settle(page);
};

const owner = { signIn: "companyOwner" };
const desktop = { viewport: "desktop" };
const phone = { viewport: "phone" };
const nextYear = new Date().getUTCFullYear() + 3;

const shots = [
  // Profile change requests
  { name: "c7-01-profile-requests-en-desktop", url: "/en/company/profile-requests", ...desktop, ...owner, fullPage: true },
  { name: "c7-02-profile-requests-ar-desktop", url: "/ar/company/profile-requests", ...desktop, ...owner, fullPage: true },
  { name: "c7-03-profile-requests-en-phone", url: "/en/company/profile-requests?companyStatus=pending", ...phone, ...owner, fullPage: true },
  { name: "c7-04-profile-requests-filters-en-desktop", url: `/en/company/profile-requests?companyStatus=pending&siteStatus=escalated&site=${SHARQ}`, ...desktop, ...owner, fullPage: true },
  { name: "c7-05-profile-requests-empty-en-desktop", url: "/en/company/profile-requests?search=nobody%20here", ...desktop, ...owner },
  { name: "c7-06-profile-review-en-desktop", url: "/en/company/profile-requests?search=Joseph", ...desktop, ...owner, before: open(/^Review the changes asked by/) },
  { name: "c7-07-profile-review-ar-desktop", url: "/ar/company/profile-requests?search=Joseph", ...desktop, ...owner, before: open(/^مراجعة/) },
  { name: "c7-08-profile-refuse-errors-en-desktop", url: "/en/company/profile-requests?search=Joseph", ...desktop, ...owner, before: then(open(/^Review the changes asked by/), open("Refuse"), fill("Reason", "Too short"), submit("Refuse")) },
  { name: "c7-09-profile-review-en-phone", url: "/en/company/profile-requests?search=Abdulrahman", ...phone, ...owner, before: open(/^(Review|View) the changes asked by/) },

  // Account delete requests
  { name: "c7-10-delete-requests-en-desktop", url: "/en/company/delete-requests", ...desktop, ...owner, fullPage: true },
  { name: "c7-11-delete-requests-ar-desktop", url: "/ar/company/delete-requests", ...desktop, ...owner, fullPage: true },
  { name: "c7-12-delete-requests-en-phone", url: "/en/company/delete-requests?companyStatus=pending", ...phone, ...owner, fullPage: true },
  { name: "c7-13-delete-requests-filters-en-desktop", url: `/en/company/delete-requests?requester=employee&siteStatus=escalated&site=${SHARQ}`, ...desktop, ...owner, fullPage: true },
  { name: "c7-14-delete-requests-empty-en-desktop", url: "/en/company/delete-requests?requester=supervisor&companyStatus=approved", ...desktop, ...owner },
  { name: "c7-15-delete-approve-confirm-en-desktop", url: "/en/company/delete-requests?companyStatus=pending", ...desktop, ...owner, before: open(/^Approve deleting the account of Khaled/) },
  { name: "c7-16-delete-approve-site-en-desktop", url: "/en/company/delete-requests?requester=site", ...desktop, ...owner, before: open(/^Approve deleting the account of/) },
  { name: "c7-17-delete-approve-site-ar-desktop", url: "/ar/company/delete-requests?requester=site", ...desktop, ...owner, before: open(/^موافقة على حذف حساب/) },
  { name: "c7-18-delete-refuse-errors-en-desktop", url: "/en/company/delete-requests?requester=staff", ...desktop, ...owner, before: then(open(/^Refuse deleting the account of/), submit("Refuse")) },

  // Company profile
  { name: "c7-19-settings-profile-en-desktop", url: "/en/company/settings", ...desktop, ...owner, fullPage: true },
  { name: "c7-20-settings-profile-ar-desktop", url: "/ar/company/settings", ...desktop, ...owner, fullPage: true },
  { name: "c7-21-settings-profile-en-phone", url: "/en/company/settings", ...phone, ...owner, fullPage: true },
  { name: "c7-22-settings-profile-errors-en-desktop", url: "/en/company/settings", ...desktop, ...owner, before: then(fill("Company name", "A"), fill("Postcode", "12"), submit("Save company profile"), top), fullPage: true },

  // Common settings
  { name: "c7-23-common-en-desktop", url: "/en/company/settings/common", ...desktop, ...owner, fullPage: true },
  { name: "c7-24-common-ar-desktop", url: "/ar/company/settings/common", ...desktop, ...owner, fullPage: true },
  { name: "c7-25-common-en-phone", url: "/en/company/settings/common", ...phone, ...owner, fullPage: true },
  { name: "c7-26-common-errors-en-desktop", url: "/en/company/settings/common", ...desktop, ...owner, before: then(fill("Earliest check-in", "200"), fill("Automatic check-out", "1.5"), submit("Save check-in times"), top) },

  // Selfie reminders
  { name: "c7-27-selfie-en-desktop", url: "/en/company/settings/selfie-reminders", ...desktop, ...owner, fullPage: true },
  { name: "c7-28-selfie-ar-desktop", url: "/ar/company/settings/selfie-reminders", ...desktop, ...owner, fullPage: true },
  { name: "c7-29-selfie-en-phone", url: "/en/company/settings/selfie-reminders", ...phone, ...owner, fullPage: true },
  { name: "c7-30-selfie-site-errors-en-desktop", url: "/en/company/settings/selfie-reminders", ...desktop, ...owner, before: then(open("Add a site"), fill("Reminders per shift", "0"), submit("Save site settings")) },
  { name: "c7-31-selfie-remove-all-confirm-en-desktop", url: "/en/company/settings/selfie-reminders", ...desktop, ...owner, before: open("Use company settings for all sites") },

  // Holidays
  { name: "c7-32-holidays-en-desktop", url: "/en/company/settings/holidays", ...desktop, ...owner, fullPage: true },
  { name: "c7-33-holidays-ar-desktop", url: "/ar/company/settings/holidays", ...desktop, ...owner, fullPage: true },
  { name: "c7-34-holidays-en-phone", url: "/en/company/settings/holidays", ...phone, ...owner, fullPage: true },
  { name: "c7-35-holidays-empty-en-desktop", url: `/en/company/settings/holidays?year=${nextYear}`, ...desktop, ...owner },
  { name: "c7-36-holidays-add-errors-en-desktop", url: "/en/company/settings/holidays", ...desktop, ...owner, before: then(open("Add a holiday"), fill("Name", "Year-end!"), submit("Add holiday")) },
  { name: "c7-37-holidays-delete-confirm-en-desktop", url: "/en/company/settings/holidays", ...desktop, ...owner, before: open(/^Delete the holiday/) },

  // Attendance grace
  { name: "c7-38-grace-company-en-desktop", url: "/en/company/settings/grace", ...desktop, ...owner, fullPage: true },
  { name: "c7-39-grace-company-ar-desktop", url: "/ar/company/settings/grace", ...desktop, ...owner, fullPage: true },
  { name: "c7-40-grace-company-en-phone", url: "/en/company/settings/grace", ...phone, ...owner, fullPage: true },
  { name: "c7-41-grace-sites-en-desktop", url: "/en/company/settings/grace?view=sites", ...desktop, ...owner, fullPage: true },
  { name: "c7-42-grace-groups-en-desktop", url: "/en/company/settings/grace?view=groups", ...desktop, ...owner, fullPage: true },
  { name: "c7-43-grace-people-supervisors-ar-desktop", url: "/ar/company/settings/grace?workforce=supervisor&view=people", ...desktop, ...owner, fullPage: true },
  { name: "c7-44-grace-check-en-desktop", url: `/en/company/settings/grace?view=check&person=${DIL}`, ...desktop, ...owner, fullPage: true },
  { name: "c7-45-grace-set-errors-en-desktop", url: "/en/company/settings/grace?view=sites", ...desktop, ...owner, before: then(open(/^Change grace for the site/), fill("Late check-in grace", "300"), submit("Save grace")) },
  { name: "c7-46-grace-group-en-desktop", url: `/en/company/settings/grace/groups/${NIGHT_GROUP}`, ...desktop, ...owner, fullPage: true },
  { name: "c7-47-grace-group-ar-desktop", url: `/ar/company/settings/grace/groups/${NIGHT_GROUP}`, ...desktop, ...owner, fullPage: true },
  { name: "c7-48-grace-group-en-phone", url: `/en/company/settings/grace/groups/${NIGHT_GROUP}`, ...phone, ...owner, fullPage: true },
  { name: "c7-49-grace-group-delete-en-desktop", url: `/en/company/settings/grace/groups/${NIGHT_GROUP}`, ...desktop, ...owner, before: open("Delete group") },
  { name: "c7-50-grace-group-add-errors-en-desktop", url: "/en/company/settings/grace?view=groups", ...desktop, ...owner, before: then(open("Add a group"), submit("Save group")) },

  // Limited staff
  { name: "c7-51-staff-holidays-en-desktop", url: "/en/login", ...desktop, before: asRecordsDesk("/en/company/settings") },
  { name: "c7-52-staff-profile-requests-en-desktop", url: "/en/login", ...desktop, before: asRecordsDesk("/en/company/profile-requests") },
  { name: "c7-53-staff-delete-requests-en-desktop", url: "/en/login", ...desktop, before: asRecordsDesk("/en/company/delete-requests") },
];

export default shots;
