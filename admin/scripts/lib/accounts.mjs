/**
 * The practice server's fictional accounts (mock/data/auth.mjs). Fake test password for all of
 * them; the two-step account accepts the practice code 123456; email and SMS codes are 1111.
 */
export const PASSWORD = "Secret@123";
export const AUTHENTICATOR_CODE = "123456";
export const CONTACT_CODE = "1111";

export const accounts = {
  owner: { email: "fahad.admin@example.com", mobile: "50001234", name: "Fahad Al-Mutairi" },
  subAdmin: { email: "noura.subadmin@example.com", mobile: "60004321", name: "Noura Al-Sabah" },
  twoStep: { email: "yousef.2fa@example.com", mobile: "55007788", name: "Yousef Al-Rashidi" },
  fatima: { email: "fatima.subadmin@example.com", mobile: "94005566", name: "Fatima Al-Kandari" },
  noAccess: { email: "mariam.noaccess@example.com", mobile: "66001122", name: "Mariam Al-Enezi" },
  inactive: { email: "khalid.inactive@example.com", name: "Khalid Al-Azmi" },
  roleOff: { email: "dana.roleoff@example.com", name: "Dana Al-Fadhli" },
  company: { email: "gulfshield.company@example.com", name: "Gulf Shield Security Co." },
  viewer: { email: "salem.viewer@example.com", mobile: "97001122", name: "Salem Al Ajmi" },
  contentEditor: { email: "shaikha.roumi@example.com", name: "Shaikha Al Roumi" },
  // Company and Site panels (mock/data/company-shell.mjs), with their own practice password.
  companyOwner: { email: "nawaf.owner@albayan-security.example", name: "Nawaf Nasser Al Suwaidan", password: "Maham@12345" },
  companyStaff: { email: "haya.staff@albayan-security.example", name: "Haya Adel Al Mansour", password: "Maham@12345" },
  siteManager: { email: "sharq.site@albayan-security.example", name: "Sharq Pearl Residence", password: "Maham@12345" },
  // People and sites (mock/data/company-people.mjs): staff whose role only sees employees and site supervisors.
  peopleDesk: { email: "people.desk@albayan-security.example", name: "Abeer Salem Al Fadhli", password: "Maham@12345" },
};

/** Signs in through the real sign-in page and waits for the page after it. */
export async function signIn(page, baseUrl, account, { locale = "en", password = account.password ?? PASSWORD, next } = {}) {
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  await page.goto(`${baseUrl}/${locale}/login${query}`);
  const labels =
    locale === "ar"
      ? { identity: "البريد الإلكتروني أو رقم الجوال", password: "كلمة المرور" }
      : { identity: "Email or mobile number", password: "Password" };
  await page.getByRole("textbox", { name: labels.identity, exact: true }).fill(account.email);
  await page.getByLabel(labels.password, { exact: true }).fill(password);
  await page.locator("form button[type=submit]").first().click();
  if (account === accounts.twoStep) {
    await page.locator("input[autocomplete='one-time-code']").fill(AUTHENTICATOR_CODE);
  }
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 30_000 });
}
