/**
 * The one sign-in and the Company and Site panels (batch C1): welcome page, sign-in steps, the app
 * message, the Company and Site dashboards, My account and the "no access" page.
 */
const PASSWORD = "Maham@12345";

const labels = (page) =>
  page.url().includes("/ar/")
    ? { identity: "البريد الإلكتروني أو رقم الجوال", password: "كلمة المرور" }
    : { identity: "Email or mobile number", password: "Password" };

async function fill(page, identity, password = PASSWORD) {
  const words = labels(page);
  await page.getByLabel(words.identity, { exact: true }).fill(identity);
  await page.getByLabel(words.password, { exact: true }).fill(password);
  await page.locator("form button[type=submit]").first().click();
}

const mobileWithoutCode = async (page) => {
  await page.getByLabel(labels(page).identity, { exact: true }).fill("5512 0001");
  await page.locator("select[name=dial]").waitFor();
};

const codeStep = async (page) => {
  await fill(page, "bashayer.2fa@alwaha-guarding.example");
  await page.locator("input[autocomplete='one-time-code']").waitFor();
};

const appMessage = async (page) => {
  await fill(page, "dil.guard@albayan-security.example");
  await page.getByRole("heading", { level: 2 }).first().waitFor();
  await page.locator("a[href^='https://play.google.com']").first().waitFor();
};

const forgotFilled = async (page) => {
  await page.getByLabel(labels(page).identity, { exact: true }).fill("nawaf.owner@albayan-security.example");
};

const sos = async (page, { mockUrl }) => {
  for (let tries = 0; tries < 80; tries += 1) {
    const { connected } = await fetch(`${mockUrl}/__mock-realtime/connected?user=67b000000000000000000001`).then((r) => r.json());
    if (connected > 0) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  await fetch(`${mockUrl}/__mock-company/sos`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  // The sender is the company's first employee in the practice data, which other areas add to.
  await page.getByRole("alert").filter({ hasText: "Someone is trying to force the car park gate." }).waitFor();
};

const deleteDialog = async (page) => {
  await page.getByRole("button", { name: "Ask to delete my account" }).click();
  await page.getByRole("dialog").getByLabel("Type your name to confirm").fill("Nawaf");
  await page.getByRole("dialog").getByRole("button", { name: "Send the request" }).click();
  await page.getByRole("dialog").getByText(/Type your name exactly as shown/).waitFor();
};

const shots = [
  { name: "c1-01-welcome-en-desktop", url: "/en/login", viewport: "desktop", fullPage: true },
  { name: "c1-02-welcome-ar-desktop", url: "/ar/login", viewport: "desktop", fullPage: true },
  { name: "c1-03-welcome-en-phone", url: "/en/login", viewport: "phone", fullPage: true },
  { name: "c1-04-welcome-ar-phone", url: "/ar/login", viewport: "phone", fullPage: true },
  { name: "c1-05-sign-in-mobile-country-code-en-desktop", url: "/en/login", viewport: "desktop", before: mobileWithoutCode },
  { name: "c1-06-sign-in-mobile-country-code-ar-phone", url: "/ar/login", viewport: "phone", before: mobileWithoutCode },
  { name: "c1-07-two-step-code-en-desktop", url: "/en/login", viewport: "desktop", before: codeStep },
  { name: "c1-08-forgot-password-en-phone", url: "/en/forgot-password", viewport: "phone", before: forgotFilled },
  { name: "c1-09-use-the-app-en-desktop", url: "/en/login", viewport: "desktop", before: appMessage },
  { name: "c1-10-use-the-app-ar-phone", url: "/ar/login", viewport: "phone", fullPage: true, before: appMessage },
  { name: "c1-11-company-dashboard-owner-en-desktop", url: "/en/company/dashboard", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c1-12-company-dashboard-owner-ar-desktop", url: "/ar/company/dashboard", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c1-13-company-dashboard-owner-en-phone", url: "/en/company/dashboard", viewport: "phone", signIn: "companyOwner", fullPage: true },
  { name: "c1-14-company-dashboard-sos-en-desktop", url: "/en/company/dashboard", viewport: "desktop", signIn: "companyOwner", before: sos },
  { name: "c1-15-company-dashboard-staff-en-desktop", url: "/en/company/dashboard", viewport: "desktop", signIn: "companyStaff", fullPage: true },
  { name: "c1-16-company-see-all-en-desktop", url: "/en/company/dashboard/all", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c1-17-company-availability-en-desktop", url: "/en/company/dashboard/all?view=availability", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c1-18-site-dashboard-en-desktop", url: "/en/site/dashboard", viewport: "desktop", signIn: "siteManager", fullPage: true },
  { name: "c1-19-site-dashboard-ar-phone", url: "/ar/site/dashboard", viewport: "phone", signIn: "siteManager", fullPage: true },
  { name: "c1-20-my-account-owner-en-desktop", url: "/en/company/account", viewport: "desktop", signIn: "companyOwner", fullPage: true },
  { name: "c1-21-my-account-staff-en-phone", url: "/en/company/account", viewport: "phone", signIn: "companyStaff", fullPage: true },
  { name: "c1-22-my-account-delete-en-desktop", url: "/en/company/account", viewport: "desktop", signIn: "companyOwner", before: deleteDialog },
  { name: "c1-23-no-access-staff-en-desktop", url: "/en/company/account/email", viewport: "desktop", signIn: "companyStaff" },
  { name: "c1-24-no-access-staff-ar-phone", url: "/ar/company/account/email", viewport: "phone", signIn: "companyStaff" },
  { name: "c1-25-site-account-ar-desktop", url: "/ar/site/account", viewport: "desktop", signIn: "siteManager", fullPage: true },
];

export default shots;
