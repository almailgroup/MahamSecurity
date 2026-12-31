/** All accounts (batch W6). */
const AL_NOOR = "66c000000000000000000001";

const openDetails = (name) => async (page) => {
  await page.getByRole("button", { name }).filter({ visible: true }).first().click();
  await page.getByRole("dialog").waitFor();
};

const shots = [
  { name: "accounts-list-en-desktop", url: "/en/accounts", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "accounts-list-ar-desktop", url: "/ar/accounts", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "accounts-list-en-phone", url: "/en/accounts", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "accounts-list-ar-phone", url: "/ar/accounts?type=company-staff", viewport: "phone", signIn: "owner", fullPage: true },
  {
    name: "accounts-filters-en-desktop",
    url: `/en/accounts?type=company-staff&company=${AL_NOOR}&status=active`,
    viewport: "desktop",
    signIn: "owner",
  },
  { name: "accounts-filters-ar-desktop", url: "/ar/accounts?type=employee&search=Ravi&limit=25", viewport: "desktop", signIn: "owner" },
  { name: "accounts-empty-en-desktop", url: "/en/accounts?search=Zubair%20Qasim", viewport: "desktop", signIn: "owner" },
  { name: "accounts-empty-en-phone", url: "/en/accounts?type=site-supervisor&status=inactive", viewport: "phone", signIn: "owner", fullPage: true },
  {
    name: "accounts-details-en-desktop",
    url: "/en/accounts?type=company-staff",
    viewport: "desktop",
    signIn: "owner",
    before: openDetails("Open Abdulaziz Mohammed Abdulrahman Al-Abdulmohsen Al-Ibrahim"),
  },
  {
    name: "accounts-details-ar-desktop",
    url: "/ar/accounts?type=site-supervisor",
    viewport: "desktop",
    signIn: "owner",
    before: openDetails("فتح عبدالله فهد العتيبي"),
  },
  {
    name: "accounts-details-en-phone",
    url: "/en/accounts?type=site-management",
    viewport: "phone",
    signIn: "owner",
    before: openDetails("Open Egaila Beach Chalets"),
  },
  {
    name: "accounts-delete-en-desktop",
    url: "/en/accounts?search=Sara%20Khalid",
    viewport: "desktop",
    signIn: "owner",
    before: openDetails("Delete Sara Khalid Al Mutawa"),
  },
  {
    name: "accounts-delete-company-ar-phone",
    url: "/ar/accounts?type=company-owner",
    viewport: "phone",
    signIn: "owner",
    before: openDetails("حذف Abdullah Salem Al Enezi"),
  },
  { name: "accounts-no-access-en-desktop", url: "/en/accounts", viewport: "desktop", signIn: "subAdmin" },
];

export default shots;
