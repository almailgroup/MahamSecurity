/** Own account: profile, change password, two-step sign-in. */
const halfChecklist = async (page) => {
  await page.getByLabel("Current password", { exact: true }).fill("Secret@123");
  // "secret12" meets 3 of the 5 rules: length, a small letter, a number.
  await page.getByLabel("New password", { exact: true }).fill("secret12");
};

const qrStep = async (page) => {
  await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
  await page.getByRole("img", { name: "QR code to add Maham Security to Google Authenticator" }).waitFor();
};

const shots = [
  { name: "24-profile-en-desktop", url: "/en/profile", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "25-profile-en-phone", url: "/en/profile", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "26-profile-ar-desktop", url: "/ar/profile", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "27-change-password-en-desktop", url: "/en/profile/password", viewport: "desktop", signIn: "owner", before: halfChecklist },
  { name: "28-change-password-en-phone", url: "/en/profile/password", viewport: "phone", signIn: "owner", fullPage: true, before: halfChecklist },
  { name: "29-two-step-setup-en-desktop", url: "/en/profile/two-step", viewport: "desktop", signIn: "owner", fullPage: true, before: qrStep },
  { name: "29b-two-step-setup-en-phone", url: "/en/profile/two-step", viewport: "phone", signIn: "owner", fullPage: true, before: qrStep },
  { name: "38-profile-subadmin-en-desktop", url: "/en/profile", viewport: "desktop", signIn: "subAdmin", fullPage: true },
];

export default shots;
