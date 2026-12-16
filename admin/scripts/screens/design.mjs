/** The /design page: every component in every state (signed in, as it sits inside the shell). */
const openUserPassword = async (page) => {
  await page.getByRole("button", { name: "Change password for Fatima Al-Kandari" }).click();
  await page.getByRole("dialog").waitFor();
};

const shots = [
  { name: "07-design-en-desktop-full", url: "/en/design", viewport: "desktop", signIn: "owner", fullPage: true },
  // A small phone, to check that button rows stack and nothing is cut.
  { name: "09-design-en-phone-360-full", url: "/en/design", viewport: "smallPhone", signIn: "owner", fullPage: true },
  { name: "10-design-ar-desktop-full", url: "/ar/design", viewport: "desktop", signIn: "owner", fullPage: true },
  // The shared "Change this person's password" dialog: Fahad has two-step sign-in off (the gate),
  // Yousef has it on (the code step).
  { name: "36-user-password-gate-en-desktop", url: "/en/design", viewport: "desktop", signIn: "owner", before: openUserPassword },
  { name: "37-user-password-code-en-phone", url: "/en/design", viewport: "phone", signIn: "twoStep", before: openUserPassword },
];

export default shots;
