/**
 * Time and attendance in the Company and Site panels (batch C3): shifts, site instructions,
 * scheduling, availability, attendance, approvals, manual entries, selfie requests and peer
 * checks, against mock/data/company-time.mjs. The ids are the practice data's own.
 */
import { signIn } from "../lib/accounts.mjs";

const SHARQ = "67b300000000000000000001";
/** Khaled Fahad Al Kandari at Sharq Pearl Residence, yesterday. */
const DAY = "67c340000000000000000009";
/** A day with a request waiting, so it cannot change now. */
const LOCKED_DAY = "67c340000000000000000008";
/** Dil Bahadur Gurung's late check-in, decided by the site and waiting for the company. */
const APPROVAL = "67c360000000000000000001";
/** A manual entry waiting for a decision (its reason is in Arabic). */
const MANUAL = "67c370000000000000000001";

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
};

/** Opens the first row of the list (the rows' "Open …" buttons or links, in either language). */
const openFirst = async (page) => {
  await page.getByRole("button", { name: /^(Open|فتح) / }).or(page.getByRole("link", { name: /^(Open|فتح) / })).first().click();
  await page.getByRole("dialog").first().waitFor();
  await settle(page);
};

/** Clicks a button (in an open dialog when there is one) and waits for the next dialog. */
const press = (name) => async (page) => {
  const scope = (await page.getByRole("dialog").count()) ? page.getByRole("dialog").last() : page.locator("main");
  await scope.getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("dialog").or(page.getByRole("alertdialog")).last().waitFor();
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

/** Signs in as the view-only schedule desk staff member (not in lib/accounts.mjs), then opens `url`. */
const asScheduleDesk = (url) => async (page, { baseUrl }) => {
  await page.context().clearCookies();
  await signIn(page, baseUrl, { email: "fahad.schedules@albayan-security.example" }, { password: "Maham@12345" });
  await page.goto(`${baseUrl}${url}`, { waitUntil: "networkidle" });
  await settle(page);
};

const revokeArabic = async (page) => {
  await page.getByRole("button", { name: "Refuse" }).click();
  const refuse = page.getByRole("dialog").last();
  await refuse.getByLabel("Reason", { exact: true }).fill("Late again without calling the site office.");
  await refuse.getByRole("button", { name: "Refuse" }).click();
  await page.getByRole("button", { name: "Take back outcome" }).click();
  const revoke = page.getByRole("dialog").last();
  await revoke.getByLabel("Reason", { exact: true }).fill("تم الإدخال بالخطأ");
  await revoke.getByRole("button", { name: "Take back" }).click();
  await revoke.getByText(/at least one English letter/).first().waitFor();
  await settle(page);
};

const shots = [
  // Shifts
  { name: "c3-01-shifts-en-desktop", url: "/en/company/shifts", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-02-shifts-ar-desktop", url: "/ar/company/shifts", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-03-shifts-en-phone", url: "/en/company/shifts", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-04-shifts-filters-en-desktop", url: `/en/company/shifts?site=${SHARQ}&status=active`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-05-shifts-empty-en-desktop", url: "/en/company/shifts?search=nobody%20here", viewport: "desktop", signIn: "companyOwner" },
  { name: "c3-06-shift-details-en-desktop", url: "/en/company/shifts", viewport: "desktop", signIn: "companyOwner", before: openFirst },
  { name: "c3-07-shift-form-errors-en-desktop", url: "/en/company/shifts", viewport: "desktop", signIn: "companyOwner", before: then(press("Add shift"), submitEmpty) },
  { name: "c3-08-shift-form-ar-desktop", url: "/ar/company/shifts", viewport: "desktop", signIn: "companyOwner", before: press("إضافة مناوبة") },
  { name: "c3-09-shift-delete-confirm-en-desktop", url: "/en/company/shifts", viewport: "desktop", signIn: "companyOwner", before: then(openFirst, press("Delete")) },
  { name: "c3-10-shift-form-en-phone", url: "/en/company/shifts", viewport: "phone", signIn: "companyOwner", before: press("Add shift") },

  // Site instructions
  { name: "c3-11-instructions-en-desktop", url: "/en/company/instructions", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-12-instructions-ar-desktop", url: "/ar/company/instructions", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-13-instructions-en-phone", url: "/en/company/instructions", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-14-instruction-cleaned-en-desktop", url: "/en/company/instructions?search=Reception", viewport: "desktop", signIn: "companyOwner", before: openFirst },
  { name: "c3-15-instruction-form-errors-en-desktop", url: "/en/company/instructions", viewport: "desktop", signIn: "companyOwner", before: then(press("Add instruction"), submitEmpty) },
  { name: "c3-16-instruction-details-ar-desktop", url: "/ar/company/instructions", viewport: "desktop", signIn: "companyOwner", before: openFirst },
  { name: "c3-17-instructions-staff-note-en-desktop", url: "/en/login", viewport: "desktop", before: asScheduleDesk("/en/company/instructions") },

  // Scheduling
  { name: "c3-18-scheduling-en-desktop", url: "/en/company/scheduling", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-19-scheduling-ar-desktop", url: "/ar/company/scheduling", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-20-scheduling-en-phone", url: "/en/company/scheduling", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-21-scheduling-supervisors-filters-en-desktop", url: `/en/company/scheduling?workforce=supervisor&status=active`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-22-scheduling-empty-ar-desktop", url: "/ar/company/scheduling?search=nobody%20here", viewport: "desktop", signIn: "companyOwner" },
  { name: "c3-23-schedule-details-en-desktop", url: "/en/company/scheduling", viewport: "desktop", signIn: "companyOwner", before: openFirst },
  { name: "c3-24-schedule-cancel-confirm-en-desktop", url: "/en/company/scheduling?search=Prakash", viewport: "desktop", signIn: "companyOwner", before: then(openFirst, press("Cancel schedule")) },
  { name: "c3-25-schedule-form-en-desktop", url: "/en/company/scheduling/new", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-26-schedule-form-ar-desktop", url: "/ar/company/scheduling/new", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-27-schedule-form-en-phone", url: "/en/company/scheduling/new", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-28-schedule-form-errors-en-desktop", url: "/en/company/scheduling/new", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: submitEmpty },
  { name: "c3-29-change-period-en-desktop", url: "/en/company/scheduling/change-period", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-30-change-period-ar-desktop", url: "/ar/company/scheduling/change-period", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-31-change-period-en-phone", url: "/en/company/scheduling/change-period", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-32-change-period-errors-en-desktop", url: "/en/company/scheduling/change-period", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: submitEmpty },

  // Availability
  { name: "c3-33-availability-en-desktop", url: "/en/company/availability", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-34-availability-ar-desktop", url: "/ar/company/availability", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-35-availability-en-phone", url: "/en/company/availability", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-36-availability-ending-en-desktop", url: "/en/company/availability?days=7", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-37-availability-sites-en-desktop", url: "/en/company/availability?view=noEmployee", viewport: "desktop", signIn: "companyOwner", fullPage: true },

  // Attendance
  { name: "c3-38-attendance-en-desktop", url: "/en/company/attendance", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-39-attendance-ar-desktop", url: "/ar/company/attendance", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-40-attendance-en-phone", url: "/en/company/attendance", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-41-attendance-today-late-en-desktop", url: "/en/company/attendance?today=1&status=late", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-42-attendance-empty-en-desktop", url: `/en/company/attendance?workforce=supervisor&status=leave`, viewport: "desktop", signIn: "companyOwner" },
  { name: "c3-43-attendance-day-en-desktop", url: `/en/company/attendance/${DAY}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-44-attendance-day-ar-desktop", url: `/ar/company/attendance/${DAY}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-45-attendance-day-en-phone", url: `/en/company/attendance/${DAY}`, viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-46-attendance-day-locked-en-desktop", url: `/en/company/attendance/${LOCKED_DAY}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-47-attendance-times-en-desktop", url: `/en/company/attendance/${DAY}`, viewport: "desktop", signIn: "companyOwner", before: press("Change times") },
  { name: "c3-48-attendance-manual-errors-en-desktop", url: `/en/company/attendance/${DAY}`, viewport: "desktop", signIn: "companyOwner", before: then(press("Add manual entry"), submitEmpty) },
  { name: "c3-49-attendance-delete-confirm-ar-desktop", url: `/ar/company/attendance/${DAY}`, viewport: "desktop", signIn: "companyOwner", before: press("حذف تسجيل الحضور") },

  // Approvals
  { name: "c3-50-approvals-en-desktop", url: "/en/company/approvals", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-51-approvals-ar-desktop", url: "/ar/company/approvals", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-52-approvals-en-phone", url: "/en/company/approvals", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-53-approvals-pending-late-en-desktop", url: "/en/company/approvals?status=pending&type=late", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-54-approval-en-desktop", url: `/en/company/approvals/${APPROVAL}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-55-approval-ar-desktop", url: `/ar/company/approvals/${APPROVAL}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-56-approval-en-phone", url: `/en/company/approvals/${APPROVAL}`, viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-57-approval-refuse-en-desktop", url: `/en/company/approvals/${APPROVAL}`, viewport: "desktop", signIn: "companyOwner", before: press("Refuse") },
  { name: "c3-58-approval-revoke-arabic-warning-en-desktop", url: `/en/company/approvals/${APPROVAL}`, viewport: "desktop", signIn: "companyOwner", before: revokeArabic },

  // Manual entries
  { name: "c3-59-manual-entries-en-desktop", url: "/en/company/manual-entries", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-60-manual-entries-ar-desktop", url: "/ar/company/manual-entries", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-61-manual-entries-en-phone", url: "/en/company/manual-entries", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-62-manual-entry-en-desktop", url: `/en/company/manual-entries/${MANUAL}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-63-manual-entry-ar-desktop", url: `/ar/company/manual-entries/${MANUAL}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-64-manual-entry-en-phone", url: `/en/company/manual-entries/${MANUAL}`, viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-65-manual-entry-refuse-errors-en-desktop", url: `/en/company/manual-entries/${MANUAL}`, viewport: "desktop", signIn: "companyOwner", before: then(press("Refuse"), submitEmpty) },

  // Selfie requests
  { name: "c3-66-selfies-en-desktop", url: "/en/company/selfie-requests", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-67-selfies-ar-desktop", url: "/ar/company/selfie-requests", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-68-selfies-en-phone", url: "/en/company/selfie-requests", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-69-selfies-resolved-en-desktop", url: "/en/company/selfie-requests?tab=resolved", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-70-selfie-details-en-desktop", url: "/en/company/selfie-requests", viewport: "desktop", signIn: "companyOwner", before: openFirst },
  { name: "c3-71-selfie-review-en-desktop", url: "/en/company/selfie-requests", viewport: "desktop", signIn: "companyOwner", before: then(openFirst, press("Review")) },
  { name: "c3-72-selfie-send-ar-desktop", url: "/ar/company/selfie-requests", viewport: "desktop", signIn: "companyOwner", before: press("إرسال طلب صورة ذاتية") },

  // Peer checks
  { name: "c3-73-peer-checks-en-desktop", url: "/en/company/peer-checks", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-74-peer-checks-ar-desktop", url: "/ar/company/peer-checks", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c3-75-peer-checks-en-phone", url: "/en/company/peer-checks", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c3-76-peer-checks-empty-en-desktop", url: "/en/company/peer-checks?search=nobody%20here", viewport: "desktop", signIn: "companyOwner" },
  { name: "c3-77-peer-check-close-confirm-en-desktop", url: "/en/company/peer-checks?status=failed", viewport: "desktop", signIn: "companyOwner", before: then(openFirst, press("Close check")) },
  { name: "c3-78-peer-check-assign-errors-en-desktop", url: "/en/company/peer-checks", viewport: "desktop", signIn: "companyOwner", before: then(press("Ask for a peer check"), submitEmpty) },

  // A view-only staff role
  { name: "c3-79-staff-scheduling-en-desktop", url: "/en/login", viewport: "desktop", before: asScheduleDesk("/en/company/scheduling") },
  { name: "c3-80-staff-no-access-en-desktop", url: "/en/login", viewport: "desktop", before: asScheduleDesk("/en/company/approvals") },

  // Site management: its own site, read only
  { name: "c3-81-site-scheduling-en-desktop", url: "/en/site/scheduling", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c3-82-site-scheduling-ar-desktop", url: "/ar/site/scheduling", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c3-83-site-shifts-en-phone", url: "/en/site/shifts", viewport: "phone", signIn: "siteManager", fullPage: true },
  { name: "c3-84-site-attendance-en-desktop", url: "/en/site/attendance", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c3-85-site-attendance-day-en-desktop", url: `/en/site/attendance/${DAY}`, viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c3-86-site-approvals-ar-desktop", url: "/ar/site/approvals", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c3-87-site-instructions-en-desktop", url: "/en/site/instructions", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c3-88-site-manual-entries-en-phone", url: "/en/site/manual-entries", viewport: "phone", signIn: "siteManager", fullPage: true },
];

export default shots;
