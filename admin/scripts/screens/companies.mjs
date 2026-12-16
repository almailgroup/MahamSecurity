/**
 * Batch W2: dashboard, companies and packages (practice data in mock/data/companies.mjs and
 * packages.mjs). Desktop in English and Arabic, phone in English.
 */
const AL_NOOR = "66c000000000000000000001";
// Bayan Safe Guard: its package ended 3 days ago, so it can be renewed.
const BAYAN = "66c000000000000000000007";
const AL_NOOR_GUARD = "669100000000000000000001";
const AL_NOOR_SITE = "66f100000000000000000001";
const GOLD = "66b0a0000000000000000004";

const submitEmpty = (label) => async (page) => {
  await page.getByRole("button", { name: label }).click();
  await page.locator("[aria-invalid=true]").first().waitFor();
};

const openDialog = (button, dialog) => async (page) => {
  await page.getByRole("button", { name: button }).first().click();
  await page.getByRole("dialog", { name: dialog }).waitFor();
};

const shots = [
  // Dashboard
  { name: "dashboard-en-desktop", url: "/en/dashboard", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "dashboard-ar-desktop", url: "/ar/dashboard", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "dashboard-en-phone", url: "/en/dashboard", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "dashboard-last-year-en-desktop", url: "/en/dashboard?year=2025", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "dashboard-welcome-en-desktop", url: "/en/dashboard", viewport: "desktop", signIn: "subAdmin", fullPage: true },

  // Companies: list, filters, empty
  { name: "companies-list-en-desktop", url: "/en/companies", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-list-ar-desktop", url: "/ar/companies", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-list-en-phone", url: "/en/companies", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "companies-filters-en-desktop", url: "/en/companies?search=al&status=off", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-empty-en-desktop", url: "/en/companies?search=zzzz", viewport: "desktop", signIn: "owner" },
  { name: "companies-list-subadmin-en-desktop", url: "/en/companies", viewport: "desktop", signIn: "subAdmin" },

  // Company page, tabs, employee and site
  { name: "companies-details-en-desktop", url: `/en/companies/${AL_NOOR}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-details-ar-desktop", url: `/ar/companies/${AL_NOOR}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-details-en-phone", url: `/en/companies/${AL_NOOR}`, viewport: "phone", signIn: "owner", fullPage: true },
  { name: "companies-details-ended-en-desktop", url: `/en/companies/${BAYAN}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-details-subadmin-en-desktop", url: `/en/companies/${AL_NOOR}`, viewport: "desktop", signIn: "subAdmin", fullPage: true },
  { name: "companies-employees-en-desktop", url: `/en/companies/${AL_NOOR}?tab=employees`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-employees-ar-desktop", url: `/ar/companies/${AL_NOOR}?tab=employees`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-employees-en-phone", url: `/en/companies/${AL_NOOR}?tab=employees`, viewport: "phone", signIn: "owner", fullPage: true },
  { name: "companies-sites-en-desktop", url: `/en/companies/${AL_NOOR}?tab=sites`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-employee-en-desktop", url: `/en/companies/${AL_NOOR}/employees/${AL_NOOR_GUARD}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-employee-ar-desktop", url: `/ar/companies/${AL_NOOR}/employees/${AL_NOOR_GUARD}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-site-en-desktop", url: `/en/companies/${AL_NOOR}/sites/${AL_NOOR_SITE}`, viewport: "desktop", signIn: "owner", fullPage: true },

  // Confirm dialogs
  { name: "companies-confirm-off-en-desktop", url: `/en/companies/${AL_NOOR}`, viewport: "desktop", signIn: "owner", before: openDialog("Turn off", /^Turn off/) },
  { name: "companies-confirm-off-ar-desktop", url: `/ar/companies/${AL_NOOR}`, viewport: "desktop", signIn: "owner", before: openDialog("إيقاف", /^إيقاف/) },
  { name: "companies-confirm-delete-en-desktop", url: `/en/companies/${AL_NOOR}`, viewport: "desktop", signIn: "owner", before: openDialog("Delete", /^Delete/) },
  { name: "companies-confirm-delete-en-phone", url: `/en/companies/${AL_NOOR}`, viewport: "phone", signIn: "owner", before: openDialog("Delete", /^Delete/) },
  { name: "companies-renew-en-desktop", url: `/en/companies/${BAYAN}`, viewport: "desktop", signIn: "owner", before: openDialog("Renew package", /^Renew/) },

  // Add and edit
  { name: "companies-form-errors-en-desktop", url: "/en/companies/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty("Add company") },
  { name: "companies-form-errors-ar-desktop", url: "/ar/companies/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty("إضافة الشركة") },
  { name: "companies-form-errors-en-phone", url: "/en/companies/new", viewport: "phone", signIn: "owner", fullPage: true, before: submitEmpty("Add company") },
  { name: "companies-edit-en-desktop", url: `/en/companies/${AL_NOOR}/edit`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "companies-edit-ended-en-desktop", url: `/en/companies/${BAYAN}/edit`, viewport: "desktop", signIn: "owner", fullPage: true },

  // Packages
  { name: "packages-list-en-desktop", url: "/en/packages", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "packages-list-ar-desktop", url: "/ar/packages", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "packages-list-en-phone", url: "/en/packages", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "packages-filters-en-desktop", url: "/en/packages?search=gold", viewport: "desktop", signIn: "owner" },
  { name: "packages-empty-en-desktop", url: "/en/packages?search=zzzz", viewport: "desktop", signIn: "owner" },
  { name: "packages-form-errors-en-desktop", url: "/en/packages/new", viewport: "desktop", signIn: "owner", before: submitEmpty("Add package") },
  { name: "packages-form-errors-ar-desktop", url: "/ar/packages/new", viewport: "desktop", signIn: "owner", before: submitEmpty("إضافة الباقة") },
  { name: "packages-form-errors-en-phone", url: "/en/packages/new", viewport: "phone", signIn: "owner", fullPage: true, before: submitEmpty("Add package") },
  { name: "packages-edit-en-desktop", url: `/en/packages/${GOLD}/edit`, viewport: "desktop", signIn: "owner" },
  { name: "packages-confirm-delete-en-desktop", url: "/en/packages?search=gold", viewport: "desktop", signIn: "owner", before: openDialog("Delete Gold", /^Delete Gold/) },
  { name: "packages-confirm-delete-ar-desktop", url: "/ar/packages?search=gold", viewport: "desktop", signIn: "owner", before: openDialog(/Gold/, /Gold/) },
];

export default shots;
