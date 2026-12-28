/**
 * Operations in the Company and Site panels (batch C5): incident reports, visitors, tasks,
 * complaints, notes, deliveries and assets, against mock/data/company-ops.mjs. The ids are the
 * practice data's own (made in order, so they stay the same).
 */
import { signIn } from "../lib/accounts.mjs";

const SHARQ = "67b300000000000000000001";
const INCIDENT = "67c510000000000000000001";
const VISITOR = "67c540000000000000000004";
const TASK = "67c520000000000000000002";
const COMPLAINT_PENDING = "67c550000000000000000001";
const DELIVERY_RECEIVED = "67c570000000000000000003";
const ASSET_AT_SITE = "67c590000000000000000002";

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
};

/** Clicks a button (in an open dialog when there is one) and waits for the next dialog. */
const press = (name) => async (page) => {
  const scope = (await page.getByRole("dialog").count()) ? page.getByRole("dialog").last() : page.locator("main");
  await scope.getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("dialog").or(page.getByRole("alertdialog")).last().waitFor();
  await settle(page);
};

/** Back to the top, so a full-page shot after a form scrolled to its first message starts at the header. */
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

/** Signs in as the limited "Incident desk" staff member (not in lib/accounts.mjs), then opens `url`. */
const asIncidentDesk = (url) => async (page, { baseUrl }) => {
  await page.context().clearCookies();
  await signIn(page, baseUrl, { email: "ghanim.incidents@albayan-security.example" }, { password: "Maham@12345" });
  await page.goto(`${baseUrl}${url}`, { waitUntil: "networkidle" });
  await settle(page);
};

const owner = { signIn: "companyOwner" };
const site = { signIn: "siteManager" };
const desktop = { viewport: "desktop" };
const phone = { viewport: "phone" };

const shots = [
  // Incident reports
  { name: "c5-01-incidents-en-desktop", url: "/en/company/incidents", ...desktop, ...owner, fullPage: true },
  { name: "c5-02-incidents-ar-desktop", url: "/ar/company/incidents", ...desktop, ...owner, fullPage: true },
  { name: "c5-03-incidents-en-phone", url: "/en/company/incidents", ...phone, ...owner, fullPage: true },
  { name: "c5-04-incidents-filters-en-desktop", url: `/en/company/incidents?filed=site&status=pending&site=${SHARQ}`, ...desktop, ...owner, fullPage: true },
  { name: "c5-05-incidents-empty-en-desktop", url: "/en/company/incidents?search=nobody%20here", ...desktop, ...owner },
  { name: "c5-06-incident-details-en-desktop", url: `/en/company/incidents/${INCIDENT}`, ...desktop, ...owner, fullPage: true },
  { name: "c5-07-incident-details-ar-desktop", url: `/ar/company/incidents/${INCIDENT}`, ...desktop, ...owner, fullPage: true },
  { name: "c5-08-incident-reply-errors-en-desktop", url: `/en/company/incidents/${INCIDENT}`, ...desktop, ...owner, before: then(press("Reply"), submitEmpty) },
  { name: "c5-09-incident-assign-en-desktop", url: `/en/company/incidents/${INCIDENT}`, ...desktop, ...owner, before: press("Assign") },
  { name: "c5-10-incident-form-errors-en-desktop", url: "/en/site/incidents/new", ...desktop, ...site, before: then(submitEmpty, top), fullPage: true },
  { name: "c5-11-incident-form-ar-desktop", url: "/ar/site/incidents/new", ...desktop, ...site, fullPage: true },
  { name: "c5-12-incident-form-en-phone", url: "/en/site/incidents/new", ...phone, ...site, fullPage: true },
  { name: "c5-13-incident-delete-confirm-en-desktop", url: `/en/site/incidents/${INCIDENT}`, ...desktop, ...site, before: press("Delete") },
  { name: "c5-14-incidents-staff-en-desktop", url: "/en/login", ...desktop, before: asIncidentDesk(`/en/company/incidents/${INCIDENT}`) },

  // Visitors
  { name: "c5-15-visitors-en-desktop", url: "/en/company/visitors", ...desktop, ...owner, fullPage: true },
  { name: "c5-16-visitors-ar-desktop", url: "/ar/company/visitors?view=all", ...desktop, ...owner, fullPage: true },
  { name: "c5-17-visitors-en-phone", url: "/en/company/visitors?view=all", ...phone, ...owner, fullPage: true },
  { name: "c5-18-visitors-empty-en-desktop", url: "/en/company/visitors?view=all&search=nobody", ...desktop, ...owner },
  { name: "c5-19-visitor-details-en-desktop", url: `/en/company/visitors/${VISITOR}`, ...desktop, ...owner, fullPage: true },
  { name: "c5-20-visitor-delete-confirm-en-desktop", url: `/en/company/visitors/${VISITOR}`, ...desktop, ...owner, before: press("Delete") },

  // Tasks
  { name: "c5-21-tasks-en-desktop", url: "/en/company/tasks", ...desktop, ...owner, fullPage: true },
  { name: "c5-22-tasks-ar-desktop", url: "/ar/company/tasks", ...desktop, ...owner, fullPage: true },
  { name: "c5-23-tasks-en-phone", url: "/en/company/tasks", ...phone, ...owner, fullPage: true },
  { name: "c5-24-tasks-filters-en-desktop", url: "/en/company/tasks?workforce=supervisor&approval=waiting", ...desktop, ...owner, fullPage: true },
  { name: "c5-25-task-details-en-desktop", url: `/en/company/tasks/${TASK}`, ...desktop, ...owner, fullPage: true },
  { name: "c5-26-task-form-errors-en-desktop", url: "/en/company/tasks/new", ...desktop, ...owner, before: then(submitEmpty, top), fullPage: true },
  { name: "c5-27-task-form-ar-desktop", url: "/ar/company/tasks/new", ...desktop, ...owner, fullPage: true },
  { name: "c5-28-task-form-en-phone", url: "/en/company/tasks/new", ...phone, ...owner, fullPage: true },

  // Complaints
  { name: "c5-29-complaints-en-desktop", url: "/en/company/complaints", ...desktop, ...owner, fullPage: true },
  { name: "c5-30-complaints-ar-desktop", url: "/ar/company/complaints", ...desktop, ...owner, fullPage: true },
  { name: "c5-31-complaints-filters-en-phone", url: "/en/company/complaints?filed=employee&review=pending", ...phone, ...owner, fullPage: true },
  { name: "c5-32-complaint-details-en-desktop", url: `/en/company/complaints/${COMPLAINT_PENDING}`, ...desktop, ...owner, fullPage: true },
  { name: "c5-33-complaint-approve-en-desktop", url: `/en/company/complaints/${COMPLAINT_PENDING}`, ...desktop, ...owner, before: press("Approve and give to…") },
  { name: "c5-34-complaint-form-errors-en-desktop", url: "/en/site/complaints/new", ...desktop, ...site, before: then(submitEmpty, top), fullPage: true },
  { name: "c5-35-complaints-site-ar-desktop", url: "/ar/site/complaints", ...desktop, ...site, fullPage: true },

  // Notes
  { name: "c5-36-notes-en-desktop", url: "/en/company/notes", ...desktop, ...owner, fullPage: true },
  { name: "c5-37-notes-site-ar-desktop", url: "/ar/site/notes?writer=supervisor", ...desktop, ...site, fullPage: true },
  { name: "c5-38-note-form-errors-en-phone", url: "/en/company/notes", ...phone, ...owner, before: then(press("Add note"), submitEmpty) },

  // Deliveries
  { name: "c5-39-deliveries-en-desktop", url: "/en/company/deliveries", ...desktop, ...owner, fullPage: true },
  { name: "c5-40-deliveries-site-ar-desktop", url: "/ar/site/deliveries", ...desktop, ...site, fullPage: true },
  { name: "c5-41-delivery-details-site-en-desktop", url: `/en/site/deliveries/${DELIVERY_RECEIVED}`, ...desktop, ...site, fullPage: true },
  { name: "c5-42-delivery-approve-errors-en-desktop", url: `/en/site/deliveries/${DELIVERY_RECEIVED}`, ...desktop, ...site, before: then(press("Approve"), submitEmpty) },
  { name: "c5-43-delivery-form-errors-en-phone", url: "/en/site/deliveries/new", ...phone, ...site, before: then(submitEmpty, top), fullPage: true },
  { name: "c5-44-delivery-kinds-en-desktop", url: "/en/company/delivery-types", ...desktop, ...owner, fullPage: true },

  // Assets
  { name: "c5-45-assets-en-desktop", url: "/en/company/assets", ...desktop, ...owner, fullPage: true },
  { name: "c5-46-assets-ar-desktop", url: "/ar/company/assets", ...desktop, ...owner, fullPage: true },
  { name: "c5-47-assets-en-phone", url: "/en/company/assets", ...phone, ...owner, fullPage: true },
  { name: "c5-48-asset-details-en-desktop", url: `/en/company/assets/${ASSET_AT_SITE}`, ...desktop, ...owner, fullPage: true },
  { name: "c5-49-asset-give-en-desktop", url: "/en/company/assets/67c590000000000000000001", ...desktop, ...owner, before: press("Give to…") },
  { name: "c5-50-asset-form-errors-en-desktop", url: "/en/company/assets/new", ...desktop, ...owner, before: then(submitEmpty, top), fullPage: true },
  { name: "c5-51-asset-categories-ar-desktop", url: "/ar/company/asset-categories", ...desktop, ...owner, fullPage: true },
  { name: "c5-52-assets-site-en-desktop", url: "/en/site/assets", ...desktop, ...site, fullPage: true },
];

export default shots;
