/**
 * Policies in the Company and Site panels (batch C8b), against mock/data/company-policies.mjs.
 * The ids are the practice data's own (made in order).
 */
import { signIn } from "../lib/accounts.mjs";

/** "Uniform and appearance on duty …": for site management, from the Uniform template, sent yesterday. */
const UNIFORM = "67c8b2000000000000000001";
/** "Overtime approval and payment": for the Operations Manager role. */
const OVERTIME = "67c8b2000000000000000006";

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
};

const then = (...steps) => async (page, context) => {
  for (const step of steps) await step(page, context);
};

const top = async (page) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page);
};

/** Clicks a button in the page and waits for the dialog it opens. */
const press = (name) => async (page) => {
  await page.locator("main").getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("dialog").last().waitFor();
  await settle(page);
};

/** Clicks a button that checks the form, and waits for its first problem. */
const pressForProblems = (name) => async (page) => {
  await page.locator("main").getByRole("button", { name, exact: true }).first().click();
  await page.locator("[aria-invalid=true], [role=alert]").first().waitFor();
  await settle(page);
};

/** Picks a template and "Our staff" without ticking a role, so the role problem shows too. */
const startFromTemplate = async (page) => {
  await page.getByRole("searchbox", { name: /^Find a template|^البحث عن قالب/ }).fill("uniform");
  await page.locator("select").filter({ has: page.locator("option", { hasText: "UNIFORM" }) }).selectOption({ index: 1 });
  await page.getByRole("radio", { name: /^Our staff|^موظفو الشركة/ }).check({ force: true });
  await settle(page);
};

/** Signs in as someone not in lib/accounts.mjs, then opens `url`. */
const as = (email, url) => async (page, { baseUrl }) => {
  await page.context().clearCookies();
  const locale = url.startsWith("/ar") ? "ar" : "en";
  await signIn(page, baseUrl, { email }, { password: "Maham@12345", locale });
  await page.goto(`${baseUrl}${url}`, { waitUntil: "networkidle" });
  await settle(page);
};

const owner = { signIn: "companyOwner" };
const leaveDesk = { signIn: "companyStaff" };
const site = { signIn: "siteManager" };
const desktop = { viewport: "desktop" };
const phone = { viewport: "phone" };

const shots = [
  // The company's own policies
  { name: "c8p-01-policies-en-desktop", url: "/en/company/policies", ...desktop, ...owner, fullPage: true },
  { name: "c8p-02-policies-ar-desktop", url: "/ar/company/policies", ...desktop, ...owner, fullPage: true },
  { name: "c8p-03-policies-en-phone", url: "/en/company/policies", ...phone, ...owner, fullPage: true },
  { name: "c8p-04-policies-filters-en-desktop", url: "/en/company/policies?audience=company&status=off", ...desktop, ...owner, fullPage: true },
  { name: "c8p-05-policies-empty-en-desktop", url: "/en/company/policies?audience=site_supervisor&status=off", ...desktop, ...owner },
  { name: "c8p-06-policy-form-errors-en-desktop", url: "/en/company/policies/new", ...desktop, ...owner, before: then(pressForProblems("Review and save"), top), fullPage: true },
  { name: "c8p-07-policy-form-template-ar-desktop", url: "/ar/company/policies/new", ...desktop, ...owner, before: then(startFromTemplate, top), fullPage: true },
  { name: "c8p-08-policy-form-en-phone", url: "/en/company/policies/new", ...phone, ...owner, fullPage: true },
  { name: "c8p-09-policy-edit-en-desktop", url: `/en/company/policies/${OVERTIME}/edit`, ...desktop, ...owner, fullPage: true },
  { name: "c8p-10-policy-details-en-desktop", url: `/en/company/policies/${OVERTIME}`, ...desktop, ...owner, fullPage: true },
  { name: "c8p-11-policy-details-ar-desktop", url: `/ar/company/policies/${OVERTIME}`, ...desktop, ...owner, fullPage: true },
  { name: "c8p-12-policy-hide-confirm-en-desktop", url: `/en/company/policies/${OVERTIME}`, ...desktop, ...owner, before: press("Hide") },
  { name: "c8p-13-policy-delete-confirm-en-desktop", url: `/en/company/policies/${OVERTIME}`, ...desktop, ...owner, before: press("Delete") },
  { name: "c8p-14-policies-sent-to-me-en-desktop", url: "/en/company/policies?view=assigned", ...desktop, ...owner, fullPage: true },

  // Staff: "Policy desk" manages without deleting; "Leave desk" only reads
  { name: "c8p-15-policies-policy-desk-en-desktop", url: "/en/login", ...desktop, before: as("reem.policies@albayan-security.example", "/en/company/policies"), fullPage: true },
  { name: "c8p-16-policies-reading-en-desktop", url: "/en/company/policies", ...desktop, ...leaveDesk, fullPage: true },
  { name: "c8p-17-policies-reading-ar-desktop", url: "/ar/company/policies", ...desktop, ...leaveDesk, fullPage: true },
  { name: "c8p-18-policies-reading-en-phone", url: "/en/company/policies", ...phone, ...leaveDesk, fullPage: true },
  { name: "c8p-19-policies-reading-empty-en-desktop", url: "/en/company/policies?search=no%20policy%20like%20this", ...desktop, ...leaveDesk },
  { name: "c8p-20-policy-new-no-access-en-desktop", url: "/en/company/policies/new", ...desktop, ...leaveDesk },

  // Site management reads
  { name: "c8p-21-site-policies-en-desktop", url: "/en/site/policies", ...desktop, ...site, fullPage: true },
  { name: "c8p-22-site-policies-ar-desktop", url: "/ar/site/policies", ...desktop, ...site, fullPage: true },
  { name: "c8p-23-site-policies-en-phone", url: "/en/site/policies", ...phone, ...site, fullPage: true },
  { name: "c8p-24-site-policy-details-en-desktop", url: `/en/site/policies/${UNIFORM}`, ...desktop, ...site, fullPage: true },
  { name: "c8p-25-site-policy-details-en-phone", url: `/en/site/policies/${UNIFORM}`, ...phone, ...site, fullPage: true },
];

export default shots;
