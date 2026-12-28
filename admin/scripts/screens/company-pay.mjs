/**
 * Leave, leave policies, payroll, payslips and penalties in the Company and Site panels (batch C4),
 * against mock/data/company-pay.mjs. The ids are the practice data's own.
 */
const SHARQ = "67b300000000000000000001";
/** Dil Bahadur Gurung: leave waiting for the company, a pending penalty, paid last month. */
const DIL = "67b400000000000000000001";
const DIL_LEAVE = "67d100000000000000000001";
/** Leave with an Arabic name and reason. */
const ARABIC_LEAVE = "67d100000000000000000003";
/** Approved leave this month that can be cancelled. */
const RAFIQ_LEAVE = "67d10000000000000000000c";
const DIL_PENALTY = "67d300000000000000000001";
/** Approved penalties: one plain, one that decided the day's attendance. */
const JOSEPH_PENALTY = "67d300000000000000000009";
const DAY_FINAL_PENALTY = "67d30000000000000000000d";
/** A revoked penalty with an Arabic reason. */
const REVOKED_PENALTY = "67d30000000000000000001a";
const RAMADAN_POLICY = "67d700000000000000000001";
/** Joseph Thomas Kurian's wages. */
const JOSEPH = "67b400000000000000000003";

/** Last month in the company zone (Kuwait, UTC+3). */
const last = (() => {
  const today = new Date(Date.now() + 3 * 3_600_000);
  return today.getUTCMonth() === 0 ? { month: 12, year: today.getUTCFullYear() - 1 } : { month: today.getUTCMonth(), year: today.getUTCFullYear() };
})();

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
};

const scope = async (page) => ((await page.getByRole("dialog").count()) ? page.getByRole("dialog").last() : page.locator("main"));

/** Clicks a button (in the open dialog when there is one) and waits for the next dialog. */
const press = (name) => async (page) => {
  await (await scope(page)).getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("dialog").or(page.getByRole("alertdialog")).last().waitFor();
  await settle(page);
};

/** Sends the form as it is so its messages show. */
const submitEmpty = async (page) => {
  await (await scope(page)).locator("button[type=submit]").last().click();
  await page.locator("[aria-invalid=true]").first().waitFor();
  await settle(page);
};

const then = (...steps) => async (page, context) => {
  for (const step of steps) await step(page, context);
};

const check = (name) => async (page) => {
  await page.getByRole("checkbox", { name }).check();
  await settle(page);
};

const fill = (label, value) => async (page) => {
  await (await scope(page)).getByLabel(label, { exact: true }).fill(value);
};

const choosePerson = (label, person) => async (page) => {
  await page.getByLabel(label, { exact: true }).selectOption({ label: person });
  await page.waitForTimeout(600);
};

/** Picks a person with a leave policy and their first leave type, so the days left show. */
const chooseLeave = (label) => async (page) => {
  await choosePerson(label, "Suresh Kumar Pillai")(page);
  const type = page.locator("select[name=companyLeaveTypeId]");
  await type.locator("option").nth(1).waitFor({ state: "attached" });
  await type.selectOption({ index: 1 });
  await settle(page);
};

const runMonth = `month=${last.month}&year=${last.year}`;

const shots = [
  // Leave
  { name: "c4-01-leave-en-desktop", url: "/en/company/leave", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-02-leave-ar-desktop", url: "/ar/company/leave", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-03-leave-en-phone", url: "/en/company/leave", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c4-04-leave-waiting-chosen-en-desktop", url: "/en/company/leave?companyStatus=pending", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: check("Choose the leave of Dil Bahadur Gurung") },
  { name: "c4-05-leave-filters-en-desktop", url: `/en/company/leave?workforce=supervisor&companyStatus=approved&site=${SHARQ}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-06-leave-empty-en-desktop", url: "/en/company/leave?search=nobody%20here", viewport: "desktop", signIn: "companyOwner" },
  { name: "c4-07-leave-details-en-desktop", url: `/en/company/leave/${DIL_LEAVE}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-08-leave-details-ar-desktop", url: `/ar/company/leave/${ARABIC_LEAVE}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-09-leave-details-en-phone", url: `/en/company/leave/${DIL_LEAVE}`, viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c4-10-leave-refuse-errors-en-desktop", url: `/en/company/leave/${DIL_LEAVE}`, viewport: "desktop", signIn: "companyOwner", before: then(press("Refuse"), submitEmpty) },
  { name: "c4-11-leave-cancel-confirm-en-desktop", url: `/en/company/leave/${RAFIQ_LEAVE}`, viewport: "desktop", signIn: "companyOwner", before: press("Cancel the leave") },
  { name: "c4-12-leave-cancel-confirm-ar-desktop", url: `/ar/company/leave/${RAFIQ_LEAVE}`, viewport: "desktop", signIn: "companyOwner", before: press("إلغاء الإجازة") },
  { name: "c4-13-leave-new-errors-en-desktop", url: "/en/company/leave/new", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: submitEmpty },
  { name: "c4-14-leave-new-ar-desktop", url: "/ar/company/leave/new", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: chooseLeave("الموظف") },
  { name: "c4-15-leave-new-en-phone", url: "/en/company/leave/new", viewport: "phone", signIn: "companyOwner", fullPage: true, before: chooseLeave("Employee") },
  { name: "c4-16-leave-staff-view-only-en-desktop", url: "/en/company/leave", viewport: "desktop", signIn: "companyStaff", fullPage: true },
  { name: "c4-17-site-leave-en-desktop", url: "/en/site/leave", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c4-18-site-leave-ar-desktop", url: "/ar/site/leave", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c4-19-site-leave-details-en-phone", url: `/en/site/leave/${DIL_LEAVE}`, viewport: "phone", signIn: "siteManager", fullPage: true },

  // Leave policies
  { name: "c4-20-policies-en-desktop", url: "/en/company/leave-policies", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-21-policies-ar-desktop", url: "/ar/company/leave-policies", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-22-policies-en-phone", url: "/en/company/leave-policies", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c4-23-policies-empty-en-desktop", url: "/en/company/leave-policies?yearType=3&applicableFor=2", viewport: "desktop", signIn: "companyOwner" },
  { name: "c4-24-policy-details-en-desktop", url: `/en/company/leave-policies/${RAMADAN_POLICY}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-25-policy-details-ar-desktop", url: `/ar/company/leave-policies/${RAMADAN_POLICY}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  {
    name: "c4-26-policy-new-errors-en-desktop",
    url: "/en/company/leave-policies/new",
    viewport: "desktop",
    signIn: "companyOwner",
    fullPage: true,
    before: then(async (page) => page.getByRole("checkbox", { name: "Needs notice" }).check(), fill("Code", "al"), submitEmpty),
  },
  { name: "c4-27-policy-new-en-phone", url: "/en/company/leave-policies/new", viewport: "phone", signIn: "companyOwner", fullPage: true },

  // Payroll
  { name: "c4-28-payroll-en-desktop", url: "/en/company/payroll", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-29-payroll-ar-desktop", url: "/ar/company/payroll", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-30-payroll-en-phone", url: "/en/company/payroll", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c4-31-payroll-supervisors-empty-en-desktop", url: "/en/company/payroll?workforce=supervisor&search=nobody", viewport: "desktop", signIn: "companyOwner" },
  {
    name: "c4-32-wages-edit-errors-en-desktop",
    url: "/en/company/payroll?search=Joseph",
    viewport: "desktop",
    signIn: "companyOwner",
    fullPage: true,
    before: then(
      async (page) => {
        await page.getByRole("link", { name: "Change the wages of Joseph Thomas Kurian" }).click();
        await page.getByRole("heading", { name: "Change wages", level: 1 }).waitFor();
      },
      fill("Net wage (KWD)", "250.1234"),
      fill("Account number", "12345"),
      fill("From month", "2026-01"),
      submitEmpty,
    ),
  },
  { name: "c4-33-salary-history-en-desktop", url: `/en/company/payroll/history/${JOSEPH}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-34-salary-history-ar-phone", url: `/ar/company/payroll/history/${JOSEPH}`, viewport: "phone", signIn: "companyOwner", fullPage: true },

  // Run payroll
  { name: "c4-35-run-en-desktop", url: `/en/company/payroll/run?${runMonth}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-36-run-ar-desktop", url: `/ar/company/payroll/run?${runMonth}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-37-run-en-phone", url: `/en/company/payroll/run?${runMonth}`, viewport: "phone", signIn: "companyOwner", fullPage: true },
  {
    name: "c4-38-run-tasks-dialog-en-desktop",
    url: `/en/company/payroll/run?${runMonth}&search=Anil`,
    viewport: "desktop",
    signIn: "companyOwner",
    before: then(check("Choose Anil Varghese Mathew"), press("Release 1 payslip")),
  },
  {
    name: "c4-39-run-confirm-en-desktop",
    url: `/en/company/payroll/run?${runMonth}&search=Ahmed`,
    viewport: "desktop",
    signIn: "companyOwner",
    before: then(check("Choose Ahmed Samir Abdel Fattah"), press("Release 1 payslip")),
  },
  {
    name: "c4-40-run-confirm-ar-desktop",
    url: `/ar/company/payroll/run?${runMonth}&search=Ahmed`,
    viewport: "desktop",
    signIn: "companyOwner",
    before: then(check("اختر \u2068Ahmed Samir Abdel Fattah\u2069"), async (page) => {
      await page.getByRole("button", { name: /^صرف \d+ قسيم|^صرف قسيمة/ }).first().click();
      await page.getByRole("dialog").last().waitFor();
      await settle(page);
    }),
  },
  {
    name: "c4-41-run-failures-en-desktop",
    url: `/en/company/payroll/run?${runMonth}&search=Nimal`,
    viewport: "desktop",
    signIn: "companyOwner",
    fullPage: true,
    before: then(check("Choose Nimal Perera Jayasuriya"), press("Release 1 payslip"), async (page) => {
      await page.getByRole("dialog").last().getByRole("button", { name: "Release payslips" }).click();
      await page.getByText("1 payslip was not released:").waitFor();
      await settle(page);
    }),
  },
  { name: "c4-42-run-this-month-en-desktop", url: "/en/company/payroll/run", viewport: "desktop", signIn: "companyOwner", before: async (page) => {
    // The month cards: this month cannot be released yet.
    await page.getByRole("link", { name: /This month/ }).first().click();
    await page.waitForURL(/month=/);
    await settle(page);
  } },

  // Payslip
  { name: "c4-43-payslip-en-desktop", url: `/en/company/payroll/payslip/${DIL}?${runMonth}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-44-payslip-ar-desktop", url: `/ar/company/payroll/payslip/${DIL}?${runMonth}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-45-payslip-en-phone", url: `/en/company/payroll/payslip/${DIL}?${runMonth}`, viewport: "phone", signIn: "companyOwner", fullPage: true },

  // Penalties
  { name: "c4-46-penalties-en-desktop", url: "/en/company/penalties", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-47-penalties-ar-desktop", url: "/ar/company/penalties", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-48-penalties-en-phone", url: "/en/company/penalties", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c4-49-penalties-filters-en-desktop", url: `/en/company/penalties?status=pending&site=${SHARQ}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-50-penalties-empty-en-desktop", url: "/en/company/penalties?workforce=supervisor&status=pending", viewport: "desktop", signIn: "companyOwner" },
  { name: "c4-51-penalty-details-en-desktop", url: `/en/company/penalties/${DIL_PENALTY}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-52-penalty-approve-en-desktop", url: `/en/company/penalties/${DIL_PENALTY}`, viewport: "desktop", signIn: "companyOwner", before: press("Approve") },
  { name: "c4-53-penalty-revoked-ar-desktop", url: `/ar/company/penalties/${REVOKED_PENALTY}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  {
    name: "c4-54-penalty-revoke-arabic-en-desktop",
    url: `/en/company/penalties/${JOSEPH_PENALTY}`,
    viewport: "desktop",
    signIn: "companyOwner",
    before: then(press("Revoke"), fill("Reason", "صدرت المخالفة للموظف الخطأ")),
  },
  { name: "c4-55-penalty-revoke-day-final-en-desktop", url: `/en/company/penalties/${DAY_FINAL_PENALTY}`, viewport: "desktop", signIn: "companyOwner", before: then(press("Revoke"), submitEmpty) },
  { name: "c4-56-penalty-new-errors-en-desktop", url: "/en/company/penalties/new", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: submitEmpty },
  { name: "c4-57-penalty-new-ar-phone", url: "/ar/company/penalties/new", viewport: "phone", signIn: "companyOwner", fullPage: true, before: choosePerson("الموظف", "Dil Bahadur Gurung") },
  { name: "c4-58-task-penalties-en-desktop", url: "/en/company/task-penalties", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-59-task-penalties-ar-phone", url: "/ar/company/task-penalties", viewport: "phone", signIn: "companyOwner", fullPage: true },
  {
    name: "c4-60-task-penalty-revoke-en-desktop",
    url: "/en/company/task-penalties?decision=applied",
    viewport: "desktop",
    signIn: "companyOwner",
    before: async (page) => {
      await page.getByRole("button", { name: /^Revoke the penalty of / }).first().click();
      await page.getByRole("dialog").last().waitFor();
      await submitEmpty(page);
    },
  },
  { name: "c4-61-penalty-options-en-desktop", url: "/en/company/penalty-options", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-62-penalty-options-ar-desktop", url: "/ar/company/penalty-options", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c4-63-site-penalties-en-desktop", url: "/en/site/penalties", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c4-64-site-penalty-details-en-phone", url: `/en/site/penalties/${DIL_PENALTY}`, viewport: "phone", signIn: "siteManager", fullPage: true },
  { name: "c4-65-site-penalty-new-en-desktop", url: "/en/site/penalties/new", viewport: "desktop", signIn: "siteManager", fullPage: true, before: choosePerson("Employee", "Dil Bahadur Gurung") },
];

export default shots;
