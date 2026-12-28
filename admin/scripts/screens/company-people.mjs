/**
 * People and sites in the Company and Site panels (batch C2): employees, employee types, site
 * supervisors, sites and QR codes, staff and roles, against mock/data/company-people.mjs.
 * Map tiles (OpenStreetMap) are never fetched: the shots that show a map block them first.
 */
const EMPLOYEE = "67c230000000000000000002";
const SUPERVISOR = "67c250000000000000000001";
const SITE = "67c240000000000000000001";
const STAFF = "67c220000000000000000002";
const ROLE = "67c210000000000000000014";

/** Sends the empty form, then scrolls back up so a full-page shot starts at the top. */
const submit = async (page) => {
  await page.locator("main form button[type=submit]").last().click();
  await page.locator("main [aria-invalid=true]").first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
};

const button = (name) => async (page) => {
  await page.getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("dialog").or(page.getByRole("alertdialog")).first().waitFor();
};

/** Opens `url` with map tiles blocked (a shot's own address is only a starting page). */
const withoutTiles = (url, after) => async (page, { baseUrl }) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await page.goto(`${baseUrl}${url}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  if (after) await after(page);
};

const typeDialogError = async (page) => {
  await page.getByRole("button", { name: "Add employee type" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Gate");
  await dialog.locator("button[type=submit]").click();
  await dialog.getByText("Use 5 to 50 characters.").waitFor();
};

const leaveDialog = async (page) => {
  await page.getByRole("button", { name: "Change leave policy" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("New leave policy").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "See the changes" }).click();
  await dialog.getByText("With the new policy").first().waitFor();
};

const shots = [
  // Employees
  { name: "c2-01-employees-en-desktop", url: "/en/company/employees", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-02-employees-ar-desktop", url: "/ar/company/employees", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-03-employees-en-phone", url: "/en/company/employees", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c2-04-employees-filters-en-desktop", url: "/en/company/employees?status=active&type=67c200000000000000000001", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-05-employees-empty-en-desktop", url: "/en/company/employees?search=nobody%20here", viewport: "desktop", signIn: "companyOwner" },
  { name: "c2-06-employee-details-en-desktop", url: `/en/company/employees/${EMPLOYEE}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-07-employee-details-ar-desktop", url: `/ar/company/employees/${EMPLOYEE}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-08-employee-details-en-phone", url: `/en/company/employees/${EMPLOYEE}`, viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c2-09-employee-turn-off-confirm-en-desktop", url: `/en/company/employees/${EMPLOYEE}`, viewport: "desktop", signIn: "companyOwner", before: button("Turn off") },
  { name: "c2-10-employee-delete-confirm-ar-desktop", url: `/ar/company/employees/${EMPLOYEE}`, viewport: "desktop", signIn: "companyOwner", before: button("حذف الموظف") },
  { name: "c2-11-employee-leave-policy-en-desktop", url: `/en/company/employees/${EMPLOYEE}`, viewport: "desktop", signIn: "companyOwner", before: leaveDialog },
  { name: "c2-12-employee-form-errors-en-desktop", url: "/en/company/employees/new", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: submit },
  { name: "c2-13-employee-form-ar-desktop", url: "/ar/company/employees/new", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-14-employee-form-errors-en-phone", url: "/en/company/employees/new", viewport: "phone", signIn: "companyOwner", fullPage: true, before: submit },
  { name: "c2-15-employee-edit-en-desktop", url: `/en/company/employees/${EMPLOYEE}/edit`, viewport: "desktop", signIn: "companyOwner", fullPage: true },

  // Employee types
  { name: "c2-16-employee-types-en-desktop", url: "/en/company/employee-types", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-17-employee-types-ar-desktop", url: "/ar/company/employee-types", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-18-employee-types-en-phone", url: "/en/company/employee-types", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c2-19-employee-type-error-en-desktop", url: "/en/company/employee-types", viewport: "desktop", signIn: "companyOwner", before: typeDialogError },

  // Site supervisors
  { name: "c2-20-supervisors-en-desktop", url: "/en/company/site-supervisors", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-21-supervisors-ar-desktop", url: "/ar/company/site-supervisors", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-22-supervisors-en-phone", url: "/en/company/site-supervisors", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c2-23-supervisor-details-en-desktop", url: `/en/company/site-supervisors/${SUPERVISOR}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-24-supervisor-form-errors-en-desktop", url: "/en/company/site-supervisors/new", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: submit },

  // Sites and QR codes
  { name: "c2-25-sites-en-desktop", url: "/en/company/sites", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-26-sites-ar-desktop", url: "/ar/company/sites", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-27-sites-en-phone", url: "/en/company/sites", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c2-28-site-details-en-desktop", url: "/en/company/sites", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: withoutTiles(`/en/company/sites/${SITE}`) },
  { name: "c2-29-site-details-ar-desktop", url: "/ar/company/sites", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: withoutTiles(`/ar/company/sites/${SITE}`) },
  { name: "c2-30-site-details-en-phone", url: "/en/company/sites", viewport: "phone", signIn: "companyOwner", fullPage: true, before: withoutTiles(`/en/company/sites/${SITE}`) },
  { name: "c2-31-site-new-qr-confirm-en-desktop", url: "/en/company/sites", viewport: "desktop", signIn: "companyOwner", before: withoutTiles(`/en/company/sites/${SITE}`, button("Make a new code")) },
  { name: "c2-32-site-form-errors-en-desktop", url: "/en/company/sites", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: withoutTiles("/en/company/sites/new", submit) },
  { name: "c2-33-site-form-ar-phone", url: "/ar/company/sites", viewport: "phone", signIn: "companyOwner", fullPage: true, before: withoutTiles(`/ar/company/sites/${SITE}/edit`) },

  // Staff and roles
  { name: "c2-34-staff-en-desktop", url: "/en/company/staff", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-35-staff-ar-desktop", url: "/ar/company/staff", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-36-staff-en-phone", url: "/en/company/staff", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c2-37-staff-details-en-desktop", url: `/en/company/staff/${STAFF}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-38-staff-delete-confirm-en-desktop", url: `/en/company/staff/${STAFF}`, viewport: "desktop", signIn: "companyOwner", before: button("Delete staff member") },
  { name: "c2-39-staff-form-errors-en-desktop", url: "/en/company/staff/new", viewport: "desktop", signIn: "companyOwner", fullPage: true, before: submit },
  { name: "c2-40-roles-en-desktop", url: "/en/company/roles", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-41-roles-ar-desktop", url: "/ar/company/roles", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-42-roles-en-phone", url: "/en/company/roles", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c2-43-role-edit-en-desktop", url: `/en/company/roles/${ROLE}`, viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c2-44-role-turn-off-confirm-en-desktop", url: `/en/company/roles/${ROLE}`, viewport: "desktop", signIn: "companyOwner", before: button("Turn off") },
  { name: "c2-45-role-new-ar-desktop", url: "/ar/company/roles/new", viewport: "desktop", signIn: "companyOwner", fullPage: true },

  // Limited staff and Site Management
  { name: "c2-46-people-desk-employees-en-desktop", url: "/en/company/employees", viewport: "desktop", signIn: "peopleDesk", fullPage: true },
  { name: "c2-47-people-desk-no-sites-en-desktop", url: "/en/company/sites", viewport: "desktop", signIn: "peopleDesk" },
  { name: "c2-48-site-employees-en-desktop", url: "/en/site/employees", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c2-49-site-employees-ar-desktop", url: "/ar/site/employees", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c2-50-site-supervisors-en-phone", url: "/en/site/site-supervisors", viewport: "phone", signIn: "siteManager", fullPage: true },
  { name: "c2-51-site-qr-en-desktop", url: "/en/site/qr", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c2-52-site-qr-ar-phone", url: "/ar/site/qr", viewport: "phone", signIn: "siteManager", fullPage: true },
];

export default shots;
