/** Sign in, two-step code, wrong password, forgot password (each step). */
import { accounts, CONTACT_CODE, PASSWORD } from "../lib/accounts.mjs";

const chooseMobile = async (page) => {
  await page.getByRole("radio", { name: "Mobile number" }).check({ force: true });
  await page.getByRole("textbox", { name: "Mobile number" }).fill(accounts.owner.mobile);
};

const codeStep = async (page) => {
  await page.getByLabel("Email address", { exact: true }).fill(accounts.twoStep.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("heading", { name: "Enter your sign-in code" }).waitFor();
};

const wrongPassword = async (page) => {
  await page.getByLabel("Email address", { exact: true }).fill(accounts.owner.email);
  await page.getByLabel("Password", { exact: true }).fill("Wrong@123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Password does not match.").waitFor();
};

const toCodeStep = async (page) => {
  await page.getByLabel("Email address", { exact: true }).fill(accounts.owner.email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.waitForURL(/\/forgot-password\/code$/);
  await page.getByText(/You can ask for a new code in/).waitFor();
};

const toPasswordStep = async (page) => {
  await toCodeStep(page);
  await page.getByLabel("4-digit code").fill(CONTACT_CODE);
  await page.waitForURL(/\/forgot-password\/new-password$/);
  await page.getByLabel("New password", { exact: true }).fill("Secret@4");
};

const shots = [
  { name: "01-login-en", url: "/en/login", viewport: "desktop" },
  { name: "02-login-ar", url: "/ar/login", viewport: "desktop" },
  { name: "11-login-en-phone", url: "/en/login", viewport: "phone" },
  { name: "12-login-mobile-en-desktop", url: "/en/login", viewport: "desktop", before: chooseMobile },
  { name: "13-login-mobile-en-phone", url: "/en/login", viewport: "phone", before: chooseMobile },
  { name: "14-login-code-en-desktop", url: "/en/login", viewport: "desktop", before: codeStep },
  { name: "15-login-code-en-phone", url: "/en/login", viewport: "phone", before: codeStep },
  { name: "16-login-wrong-password-en-desktop", url: "/en/login", viewport: "desktop", before: wrongPassword },
  { name: "17-login-wrong-password-en-phone", url: "/en/login", viewport: "phone", before: wrongPassword },
  { name: "18-forgot-en-desktop", url: "/en/forgot-password", viewport: "desktop" },
  { name: "19-forgot-en-phone", url: "/en/forgot-password", viewport: "phone" },
  { name: "20-forgot-code-en-desktop", url: "/en/forgot-password", viewport: "desktop", before: toCodeStep },
  { name: "21-forgot-code-en-phone", url: "/en/forgot-password", viewport: "phone", before: toCodeStep },
  { name: "22-forgot-new-password-en-desktop", url: "/en/forgot-password", viewport: "desktop", before: toPasswordStep },
  { name: "23-forgot-new-password-en-phone", url: "/en/forgot-password", viewport: "phone", before: toPasswordStep },
];

export default shots;
