/** Sub admins, roles and permissions, account delete requests and settings (batch W3). */
const HESSA = "65f1c0de0000000000000003";
const SUPPORT_DESK_ROLE = "66a1b2c3d4e5f60718293b05";

/** Presses the form's submit button with nothing filled in (works in both languages). */
const submitEmpty = async (page) => {
  await page.locator("main form button[type=submit]").last().click();
  await page.locator("main [aria-invalid=true]").first().waitFor();
};
const openDialog = (button) => async (page) => {
  await page.getByRole("button", { name: button }).first().click();
  await page.getByRole("dialog").waitFor();
};

const approveWrongName = async (page) => {
  await page.getByRole("button", { name: "Approve: Gulf Shield Security Co." }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("listitem").filter({ hasText: /employee accounts?$/ }).waitFor();
  await dialog.getByRole("textbox").fill("Gulf Shield");
  await dialog.getByRole("button", { name: "Approve and delete" }).click();
  await dialog.getByText("Type the name exactly as shown").waitFor();
};
const rejectEmpty = async (page) => {
  await page.getByRole("button", { name: "Reject: Al Noor Guarding Services" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Reject request" }).click();
  await dialog.getByText("Write why you are rejecting the request.").waitFor();
};
const roleSearch = async (page) => {
  await page.getByRole("searchbox", { name: "Find a permission" }).fill("company");
  await page.waitForTimeout(100);
};
const settingsOrder = async (page) => {
  await page.locator("input[name=reminder]").fill("3");
  await page.locator("main form button[type=submit]").click();
  await page.locator("main [aria-invalid=true]").first().waitFor();
};
const roleInUse = async (page) => {
  await page.getByRole("button", { name: "Delete Support desk" }).first().click();
  await page.getByText("You cannot delete this role while").first().waitFor();
};

const shots = [
  /* Sub admins */
  { name: "sub-admins-list-en-desktop", url: "/en/sub-admins", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sub-admins-list-ar-desktop", url: "/ar/sub-admins", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sub-admins-list-en-phone", url: "/en/sub-admins", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "sub-admins-filters-en-desktop", url: "/en/sub-admins?status=off&search=Al", viewport: "desktop", signIn: "owner" },
  { name: "sub-admins-empty-en-desktop", url: "/en/sub-admins?search=Zainab", viewport: "desktop", signIn: "owner" },
  { name: "sub-admins-form-errors-en-desktop", url: "/en/sub-admins/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "sub-admins-form-errors-ar-desktop", url: "/ar/sub-admins/new", viewport: "desktop", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "sub-admins-form-errors-en-phone", url: "/en/sub-admins/new", viewport: "phone", signIn: "owner", fullPage: true, before: submitEmpty },
  { name: "sub-admins-edit-en-desktop", url: `/en/sub-admins/${HESSA}/edit`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sub-admins-details-en-desktop", url: `/en/sub-admins/${HESSA}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sub-admins-details-ar-desktop", url: `/ar/sub-admins/${HESSA}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sub-admins-details-en-phone", url: `/en/sub-admins/${HESSA}`, viewport: "phone", signIn: "owner", fullPage: true },
  { name: "sub-admins-confirm-off-en-desktop", url: "/en/sub-admins", viewport: "desktop", signIn: "owner", before: openDialog("Turn off Jawaher Al Sabti") },
  { name: "sub-admins-confirm-delete-en-phone", url: `/en/sub-admins/${HESSA}`, viewport: "phone", signIn: "owner", before: openDialog("Delete sub admin") },
  { name: "sub-admins-list-viewer-en-desktop", url: "/en/sub-admins?search=Sal", viewport: "desktop", signIn: "viewer" },
  { name: "sub-admins-details-own-en-desktop", url: "/en/sub-admins/65f1c0de0000000000000001", viewport: "desktop", signIn: "viewer", fullPage: true },

  /* Roles and permissions */
  { name: "roles-list-en-desktop", url: "/en/roles", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "roles-list-ar-desktop", url: "/ar/roles", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "roles-list-en-phone", url: "/en/roles", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "roles-filters-en-desktop", url: "/en/roles?status=off", viewport: "desktop", signIn: "owner" },
  { name: "roles-empty-en-desktop", url: "/en/roles?search=Zebra", viewport: "desktop", signIn: "owner" },
  { name: "roles-form-errors-en-desktop", url: "/en/roles/new", viewport: "desktop", signIn: "owner", before: submitEmpty },
  { name: "roles-form-errors-ar-desktop", url: "/ar/roles/new", viewport: "desktop", signIn: "owner", before: submitEmpty },
  { name: "roles-form-errors-en-phone", url: "/en/roles/new", viewport: "phone", signIn: "owner", before: submitEmpty },
  { name: "roles-edit-en-desktop", url: `/en/roles/${SUPPORT_DESK_ROLE}/edit`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "roles-edit-ar-desktop", url: `/ar/roles/${SUPPORT_DESK_ROLE}/edit`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "roles-edit-search-en-desktop", url: `/en/roles/${SUPPORT_DESK_ROLE}/edit`, viewport: "desktop", signIn: "owner", before: roleSearch },
  { name: "roles-edit-en-phone", url: `/en/roles/${SUPPORT_DESK_ROLE}/edit`, viewport: "phone", signIn: "owner" },
  { name: "roles-edit-off-en-desktop", url: "/en/roles/66a1b2c3d4e5f60718293b13/edit", viewport: "desktop", signIn: "owner" },
  { name: "roles-confirm-off-en-desktop", url: "/en/roles?search=Support", viewport: "desktop", signIn: "owner", before: openDialog("Turn off Support desk") },
  { name: "roles-delete-in-use-en-desktop", url: "/en/roles?search=Support", viewport: "desktop", signIn: "owner", before: roleInUse },
  { name: "roles-list-viewer-en-desktop", url: "/en/roles", viewport: "desktop", signIn: "viewer" },

  /* Account delete requests */
  { name: "delete-requests-list-en-desktop", url: "/en/delete-requests", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "delete-requests-list-ar-desktop", url: "/ar/delete-requests", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "delete-requests-list-en-phone", url: "/en/delete-requests", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "delete-requests-filters-en-desktop", url: "/en/delete-requests?status=rejected&start=2026-11-01", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "delete-requests-empty-en-desktop", url: "/en/delete-requests?who=sub-admin&status=approved", viewport: "desktop", signIn: "owner" },
  { name: "delete-requests-sub-admins-en-desktop", url: "/en/delete-requests?who=sub-admin&status=all", viewport: "desktop", signIn: "owner" },
  { name: "delete-requests-confirm-approve-en-desktop", url: "/en/delete-requests", viewport: "desktop", signIn: "owner", before: approveWrongName },
  { name: "delete-requests-confirm-approve-en-phone", url: "/en/delete-requests", viewport: "phone", signIn: "owner", before: approveWrongName },
  { name: "delete-requests-reject-errors-en-desktop", url: "/en/delete-requests", viewport: "desktop", signIn: "owner", before: rejectEmpty },
  { name: "delete-requests-list-subadmin-en-desktop", url: "/en/delete-requests", viewport: "desktop", signIn: "viewer" },

  /* Settings */
  { name: "settings-en-desktop", url: "/en/settings", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "settings-ar-desktop", url: "/ar/settings", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "settings-en-phone", url: "/en/settings", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "settings-errors-en-desktop", url: "/en/settings", viewport: "desktop", signIn: "owner", fullPage: true, before: settingsOrder },
  { name: "settings-read-only-en-desktop", url: "/en/settings", viewport: "desktop", signIn: "viewer", fullPage: true },
];

export default shots;
