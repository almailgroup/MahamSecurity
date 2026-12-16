/** The app shell: dashboard, menu, not found, sign-out confirmation, no-access page. */
const openPhoneMenu = async (page) => {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.locator("dialog.drawer[open]").waitFor();
};

const openSignOut = async (page) => {
  await page.getByRole("button", { name: /^Account menu/ }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("dialog", { name: "Sign out of Maham Admin?" }).waitFor();
};

const shots = [
  { name: "03-dashboard-en-desktop", url: "/en/dashboard", viewport: "desktop", signIn: "owner" },
  { name: "04-dashboard-ar-desktop", url: "/ar/dashboard", viewport: "desktop", signIn: "owner" },
  { name: "05-dashboard-en-phone", url: "/en/dashboard", viewport: "phone", signIn: "owner" },
  { name: "06-dashboard-en-phone-menu-open", url: "/en/dashboard", viewport: "phone", signIn: "owner", before: openPhoneMenu },
  // Signed out, an unknown address opens sign-in like any other page; signed in, it is a 404.
  { name: "08-not-found-en", url: "/en/this-page-does-not-exist", viewport: "desktop", signIn: "owner", expectStatus: 404 },
  { name: "30-subadmin-dashboard-en-desktop", url: "/en/dashboard", viewport: "desktop", signIn: "subAdmin" },
  { name: "31-subadmin-dashboard-en-phone-menu", url: "/en/dashboard", viewport: "phone", signIn: "subAdmin", before: openPhoneMenu },
  { name: "32-no-access-en-desktop", url: "/en/roles", viewport: "desktop", signIn: "subAdmin" },
  { name: "33-no-access-en-phone", url: "/en/roles", viewport: "phone", signIn: "subAdmin" },
  { name: "34-sign-out-confirm-en-desktop", url: "/en/dashboard", viewport: "desktop", signIn: "owner", before: openSignOut },
  { name: "35-sign-out-confirm-en-phone", url: "/en/dashboard", viewport: "phone", signIn: "owner", before: openSignOut },
];

export default shots;
