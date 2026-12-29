/**
 * Public pages without sign-in (batch C8a), against mock/data/public-pages.mjs: the legal pages in
 * four languages, the visitor pass (phone first), the not-found page, the site root and the old
 * portal's addresses, and maham.solutions as Hostinger's nginx will forward it (X-Maham-Site:
 * welcome, the Vercel host as Host). The "nginx" here is a small local forwarder; nothing leaves
 * this machine.
 */
import assert from "node:assert/strict";
import { createServer, request as httpRequest } from "node:http";

import qrcode from "qrcode-generator";

import { signIn } from "../lib/accounts.mjs";
import { freePort, startApp } from "../lib/stack.mjs";

const PASSWORD = "Maham@12345";
const owner = { email: "nawaf.owner@albayan-security.example", password: PASSWORD };
const staff = { email: "haya.staff@albayan-security.example", password: PASSWORD };
const siteManager = { email: "sharq.site@albayan-security.example", password: PASSWORD };
const admin = { email: "fahad.admin@example.com" };

const ACTIVE = "VS-261229-A1B2C3";
const EXPIRED = "VS-261228-9F8E7D";
const TWO_VEHICLES_ID = "67c8a0000000000000000003";
/** Contact details in the practice passes and the CMS reply: never on a page. */
const HIDDEN = ["96550001111", "abdulrahman.visitor@example.com", "avenues.site@example.com", "96522001100", "super.admin@example.com", "96550000001"];

const LEGAL = [
  { path: "privacy-policy", en: "Privacy policy", ar: "سياسة الخصوصية" },
  { path: "terms-conditions", en: "Terms and conditions", ar: "الشروط والأحكام" },
  { path: "end-user-license", en: "End user licence agreement", ar: "اتفاقية ترخيص المستخدم النهائي" },
];
const PAGE_LOCALE = { en: "en", ar: "ar", hi: "en", ur: "ar" };

/** The dark squares of the QR for `text`, as lib/people/qr.ts draws them. */
function qrPath(text) {
  const code = qrcode(0, "M");
  code.addData(text, "Byte");
  code.make();
  const count = code.getModuleCount();
  const parts = [];
  for (let row = 0; row < count; row += 1) {
    let col = 0;
    while (col < count) {
      if (!code.isDark(row, col)) {
        col += 1;
        continue;
      }
      const start = col;
      while (col < count && code.isDark(row, col)) col += 1;
      parts.push(`M${start + 4} ${row + 4}h${col - start}v1h-${col - start}z`);
    }
  }
  return parts.join("");
}

async function fillSignIn(page, account) {
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email or mobile number", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password ?? "Secret@123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** A second browser window whose language is Arabic (Kuwait). */
async function inArabicBrowser(page, run) {
  const context = await page.context().browser().newContext({ locale: "ar-KW" });
  try {
    await run(await context.newPage());
  } finally {
    await context.close();
  }
}

async function assertNoContactDetails(page) {
  const html = await page.content();
  for (const text of HIDDEN) assert.equal(html.includes(text), false, `${text} is on the page`);
}

/**
 * Hostinger's nginx for maham.solutions, in small: /api/ goes to the backend (the practice server,
 * /api removed), everything else to "Vercel" (the app) with the Vercel host as Host and
 * X-Maham-Site: welcome. Every Location the app sends is kept, to check none names the Vercel host.
 */
async function startWelcomeForwarder({ appPort, mockPort }) {
  const port = await freePort();
  const vercelHost = `vercel.localhost:${appPort}`;
  const locations = [];
  const server = createServer((req, res) => {
    const toBackend = req.url.startsWith("/api/");
    const headers = { ...req.headers };
    if (!toBackend) {
      headers.host = vercelHost;
      headers["x-maham-site"] = "welcome";
      headers["x-forwarded-proto"] = "http";
      delete headers["x-forwarded-host"];
    }
    const upstream = httpRequest(
      { host: "127.0.0.1", port: toBackend ? mockPort : appPort, path: toBackend ? req.url.slice(4) : req.url, method: req.method, headers },
      (answer) => {
        if (answer.headers.location) locations.push(answer.headers.location);
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      },
    );
    upstream.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return { origin: `http://welcome.localhost:${port}`, port, vercelHost, locations, stop: () => new Promise((resolve) => server.close(resolve)) };
}

const tests = [
  {
    name: "public-pages: the legal pages open without sign-in in English, Arabic, Hindi and Urdu",
    async run({ page, base, mock }) {
      for (const legal of LEGAL) {
        for (const lang of ["en", "ar", "hi", "ur"]) {
          const response = await page.goto(`${base}/${lang}/${legal.path}`);
          assert.equal(response?.status(), 200, `${lang}/${legal.path}`);
          assert.equal(new URL(page.url()).pathname, `/${lang}/${legal.path}`);
          const pageLocale = PAGE_LOCALE[lang];
          assert.equal(await page.locator("html").getAttribute("dir"), pageLocale === "ar" ? "rtl" : "ltr");
          await page.getByRole("heading", { level: 1, name: legal[pageLocale] }).waitFor();
          const current = page.getByRole("navigation", { name: pageLocale === "ar" ? "اللغات" : "Languages" }).locator('[aria-current="page"]');
          assert.equal(await current.getAttribute("hreflang"), lang);
        }
      }
      // Every call sent the language: none fell back to the backend's Arabic.
      const { publicCmsLangs } = await mock.stats();
      assert.equal(publicCmsLangs.length, 12);
      assert.deepEqual([...new Set(publicCmsLangs)].sort(), ["ar", "en", "hi", "ur"]);

      // The text is cleaned: no script ran, no frame, no handlers, no javascript: links.
      await page.goto(`${base}/en/privacy-policy`);
      await page.getByRole("heading", { name: "How we look after your information" }).waitFor();
      assert.equal(await page.evaluate(() => window.__maham_pwned ?? null), null);
      const text = page.locator('div[lang="en"][dir="ltr"]').filter({ hasText: "What we keep" });
      assert.equal(await text.locator("script, iframe, [onclick], [onerror], img").count(), 0);
      assert.equal(await text.locator('a[href^="javascript"]').count(), 0);
      assert.equal(await text.getByRole("link", { name: "visit the help pages" }).getAttribute("href"), "https://maham.example/help");
      await assertNoContactDetails(page);

      // Urdu: the text right to left in Urdu, in the Arabic page.
      await page.getByRole("link", { name: "اردو" }).click();
      await page.waitForURL(`${base}/ur/privacy-policy`);
      await page.getByRole("heading", { name: "رازداری کی پالیسی" }).waitFor();
      assert.equal(await page.locator('div[lang="ur"][dir="rtl"]').count(), 1);

      // Not written in Hindi yet: a calm line and the English text one tap away.
      await page.goto(`${base}/hi/end-user-license`);
      await page.getByText("This page is not available yet.").waitFor();
      await page.getByRole("link", { name: "Read it in English" }).click();
      await page.waitForURL(`${base}/en/end-user-license`);
      await page.getByRole("heading", { name: "Your licence" }).waitFor();

      // Without a language (store listings): English, even in an Arabic browser. Old languages too.
      await inArabicBrowser(page, async (arabic) => {
        await arabic.goto(`${base}/privacy-policy`);
        await arabic.waitForURL(`${base}/en/privacy-policy`);
      });
      await page.goto(`${base}/ne/terms-conditions`);
      await page.waitForURL(`${base}/en/terms-conditions`);

      // The welcome page links to these pages on the same address.
      await page.goto(`${base}/en/login`);
      const legalNav = page.getByRole("navigation", { name: "Legal" });
      assert.equal(await legalNav.getByRole("link", { name: "Privacy policy" }).getAttribute("href"), "/en/privacy-policy");
      await legalNav.getByRole("link", { name: "Terms and conditions" }).click();
      await page.waitForURL(`${base}/en/terms-conditions`);
      await page.goto(`${base}/ar/login`);
      assert.equal(await page.getByRole("navigation", { name: "معلومات قانونية" }).getByRole("link").first().getAttribute("href"), "/ar/privacy-policy");

      // Signed in, the page still opens (no trip to the dashboard).
      await signIn(page, base, owner, { password: PASSWORD });
      await page.goto(`${base}/en/end-user-license`);
      assert.equal(new URL(page.url()).pathname, "/en/end-user-license");
    },
  },
  {
    name: "public-pages: the visitor pass on a phone, Active and Expired, without contact details",
    async run({ page, base }) {
      await page.setViewportSize({ width: 390, height: 844 });
      const response = await page.goto(`${base}/en/visitor-pass/${ACTIVE}`);
      assert.equal(response?.status(), 200);
      await page.getByRole("heading", { level: 1, name: "Visitor pass" }).waitFor();
      assert.equal(await page.locator("#pass-state").getAttribute("data-state"), "active");
      await page.locator("#pass-state").getByText("Active", { exact: true }).waitFor();
      await page.getByTestId("pass-name").getByText("Abdulrahman Mohammed Al-Qahtani Al-Mutairi").waitFor();
      await page.getByText("The Avenues Mall, Phase 4 – North Gate").waitFor();
      await page.getByText("Meeting", { exact: true }).waitFor();
      assert.equal(await page.getByText("Kuwait time (GMT+3)").count(), 2);
      await page.getByText(ACTIVE, { exact: true }).waitFor();
      await page.getByRole("img", { name: "Picture of 12/34567" }).waitFor();
      await page.getByText("Meeting with the operations manager on the third floor.").waitFor();
      // The QR holds the full pass link, as the apps make it.
      const qr = page.getByRole("img", { name: "QR code of the visitor pass for Abdulrahman Mohammed Al-Qahtani Al-Mutairi" });
      assert.equal(await qr.locator("path").getAttribute("d"), qrPath(`${base}/en/visitor-pass/${ACTIVE}`));
      await page.getByRole("button", { name: "Download QR code" }).waitFor();
      await assertNoContactDetails(page);
      // Nothing is wider than the phone.
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);

      // The pass number as typed in lower case, or the record id, opens the same kind of page.
      await page.goto(`${base}/en/visitor-pass/${ACTIVE.toLowerCase()}`);
      await page.locator("#pass-state").getByText("Active", { exact: true }).waitFor();
      await page.goto(`${base}/en/visitor-pass/${TWO_VEHICLES_ID}`);
      await page.getByText("Fahad Al-Shammari").waitFor();
      await page.getByText("When the guard checks the visitor out").waitFor();
      await page.getByRole("img", { name: "Picture of 45/11223" }).waitFor();
      await page.getByRole("img", { name: "Picture of 7/90876" }).waitFor();
      await page.getByText("Delivery", { exact: true }).waitFor();

      // Arabic, expired.
      await page.goto(`${base}/ar/visitor-pass/${EXPIRED}`);
      assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
      assert.equal(await page.locator("#pass-state").getAttribute("data-state"), "expired");
      await page.locator("#pass-state").getByText("منتهي", { exact: true }).waitFor();
      await page.getByText("نورة سالم العجمي").waitFor();
      await page.getByText("أخرى", { exact: true }).waitFor();
      await page.getByText("استلام وثائق من مكتب الاستقبال").waitFor();
      await page.getByText("بتوقيت الكويت (GMT+3)").first().waitFor();
      await page.getByText("لا توجد مركبة مسجلة لهذه الزيارة.").waitFor();
      // The language switch keeps the pass.
      await page.getByRole("link", { name: /English/ }).click();
      await page.waitForURL(`${base}/en/visitor-pass/${EXPIRED}`);
      await page.locator("#pass-state").getByText("Expired", { exact: true }).waitFor();

      // A visitor the company registered in the panel (C5 practice data).
      await page.goto(`${base}/en/visitor-pass/VP-2401`);
      await page.getByRole("heading", { level: 1, name: "Visitor pass" }).waitFor();
      await page.getByText("VP-2401", { exact: true }).waitFor();
    },
  },
  {
    name: "public-pages: a wrong pass and an unknown page say so, with one way out",
    async run({ page, base }) {
      await page.setViewportSize({ width: 390, height: 844 });
      for (const id of ["VS-000000-000000", "hello", "VS-261201-DE1E7E", "abc%22%3E%3Cscript%3E"]) {
        const response = await page.goto(`${base}/en/visitor-pass/${id}`);
        assert.equal(response?.status(), 404, id);
        await page.getByRole("heading", { name: "This pass was not found" }).waitFor();
      }
      await page.getByRole("link", { name: "Go to sign-in" }).click();
      await page.waitForURL(`${base}/en/login`);
      await page.goto(`${base}/ar/visitor-pass/VS-000000-000000`);
      await page.getByRole("heading", { name: "لم يتم العثور على هذا التصريح" }).waitFor();
      await page.getByRole("link", { name: "الانتقال إلى تسجيل الدخول" }).waitFor();

      // Signed out: the not-found page offers sign-in (and is not itself a sign-in).
      const missing = await page.goto(`${base}/en/visitor-pass/a/b`);
      assert.equal(missing?.status(), 404);
      await page.getByRole("heading", { name: "Page not found" }).waitFor();
      await page.goto(`${base}/en/not-found`);
      await page.getByRole("heading", { name: "Page not found" }).waitFor();
      await page.getByRole("link", { name: "Go to sign-in" }).click();
      await page.waitForURL(`${base}/en/login`);

      // Signed in: the person's own dashboard.
      await page.setViewportSize({ width: 1280, height: 860 });
      await signIn(page, base, owner, { password: PASSWORD });
      const unknown = await page.goto(`${base}/en/company/no-such-page`);
      assert.equal(unknown?.status(), 404);
      await page.getByRole("link", { name: "Go to your dashboard" }).click();
      await page.waitForURL(`${base}/en/company/dashboard`);

      // Site Management, in Arabic.
      await page.context().clearCookies();
      await signIn(page, base, siteManager, { password: PASSWORD, locale: "ar" });
      await page.goto(`${base}/ar/site/no-such-page`);
      await page.getByRole("heading", { name: "الصفحة غير موجودة" }).waitFor();
      await page.getByRole("link", { name: "الانتقال إلى لوحة التحكم" }).click();
      await page.waitForURL(`${base}/ar/site/dashboard`);
    },
  },
  {
    name: "public-pages: the site root and the old portal's addresses open the new pages",
    async run({ page, base }) {
      // `/` in the browser's language: Arabic in an Arabic browser, else English.
      await inArabicBrowser(page, async (arabic) => {
        await arabic.goto(`${base}/`);
        await arabic.waitForURL(`${base}/ar/login`);
      });
      await page.goto(`${base}/`);
      await page.waitForURL(`${base}/en/login`);
      await page.goto(`${base}/ar`);
      await page.waitForURL(`${base}/ar/login`);
      await page.getByRole("heading", { name: "تسجيل الدخول" }).waitFor();
      await page.goto(`${base}/en`);
      await page.waitForURL(`${base}/en/login`);

      // Old sign-in steps: the one sign-in or forgot password, in that language, without the old token.
      const steps = [
        ["/en/company/auth/forgot-password", "/en/forgot-password"],
        ["/ar/site/auth/otp-verification?token=abc", "/ar/forgot-password"],
        ["/en/admin/auth/reset-password?token=abc", "/en/forgot-password"],
        ["/ar/admin/auth/login", "/ar/login"],
        ["/hi/company/auth/login", "/en/login"],
        // The backend's emails link to `<web address>/site/auth/login`, without a language.
        ["/site/auth/login", "/en/login"],
      ];
      for (const [old, now] of steps) {
        await page.goto(`${base}${old}`);
        await page.waitForURL(`${base}${now}`);
      }

      // An old Company page: sign in, then the new page.
      await page.goto(`${base}/en/company/guard/list?page=2`);
      await page.waitForURL(`${base}/en/login?next=%2Fen%2Fcompany%2Femployees`);
      await fillSignIn(page, owner);
      await page.waitForURL(`${base}/en/company/employees`);
      await page.goto(`${base}/en/company/visitor`);
      await page.waitForURL(`${base}/en/company/visitors`);
      await page.goto(`${base}/en/company/dashboard`);
      assert.equal(new URL(page.url()).pathname, "/en/company/dashboard");

      // A staff member whose role has no visitors: the new page, which explains.
      await page.context().clearCookies();
      await signIn(page, base, staff, { password: PASSWORD });
      await page.goto(`${base}/en/company/visitor`);
      await page.waitForURL(`${base}/en/company/visitors`);
      await page.getByRole("heading", { name: "You don't have access to this page" }).waitFor();

      // Site Management.
      await page.context().clearCookies();
      await signIn(page, base, siteManager, { password: PASSWORD });
      await page.goto(`${base}/en/site/visitor`);
      await page.waitForURL(`${base}/en/site/visitors`);
      await page.goto(`${base}/en/site/settings`);
      await page.waitForURL(`${base}/en/site/account`);

      // The Admin panel.
      await page.context().clearCookies();
      await signIn(page, base, admin);
      await page.goto(`${base}/en/admin/subadmin/list`);
      await page.waitForURL(`${base}/en/sub-admins`);
      await page.goto(`${base}/en/admin/dashboard`);
      await page.waitForURL(`${base}/en/dashboard`);
    },
  },
  {
    name: "public-pages: maham.solutions through Hostinger's nginx (X-Maham-Site: welcome)",
    async run({ page, mock }) {
      const appPort = await freePort();
      const at = (name) => `http://${name}.localhost:${appPort}`;
      const forwarder = await startWelcomeForwarder({ appPort, mockPort: mock.port });
      const welcome = forwarder.origin;
      const origins = [`welcome=${welcome}`, ...["admin", "company", "site"].map((name) => `${name}=${at(name)}`)].join(",");
      const app = await startApp({ mode: "start", mockPort: mock.port, port: appPort, quiet: true, env: { MAHAM_PANEL_ORIGINS: origins } });
      try {
        await app.ready();
        await page.goto(`${welcome}/`);
        await page.waitForURL(`${welcome}/en/login`);
        await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();

        await page.goto(`${welcome}/privacy-policy`);
        await page.waitForURL(`${welcome}/en/privacy-policy`);
        await page.getByRole("heading", { name: "How we look after your information" }).waitFor();
        await page.goto(`${welcome}/ur/terms-conditions`);
        await page.getByRole("heading", { name: "شرائط و ضوابط" }).waitFor();

        // The pass opens on maham.solutions, and its QR holds the maham.solutions link.
        await page.goto(`${welcome}/en/visitor-pass/${ACTIVE}`);
        await page.locator("#pass-state").getByText("Active", { exact: true }).waitFor();
        const qr = page.getByRole("img", { name: /^QR code of the visitor pass/ });
        assert.equal(await qr.locator("path").getAttribute("d"), qrPath(`${welcome}/en/visitor-pass/${ACTIVE}`));

        // Old addresses on maham.solutions.
        await page.goto(`${welcome}/en/company/auth/login`);
        await page.waitForURL(`${welcome}/en/login`);
        await page.goto(`${welcome}/en/company/guard/list`);
        await page.waitForURL((url) => url.origin === welcome && url.pathname === "/en/login" && url.searchParams.get("next") === "/en/company/employees");
        await fillSignIn(page, owner);
        await page.waitForURL(`${at("company")}/en/company/employees`);

        // No answer named the Vercel host, and /api/ reached the backend.
        assert.deepEqual(forwarder.locations.filter((location) => location.includes("vercel.localhost")), []);
        const backend = await fetch(`http://127.0.0.1:${forwarder.port}/api/cms/public-cms?type=1`, { headers: { env: "test", lang: "en" } }).then((answer) => answer.json());
        assert.match(backend.data.description, /How we look after your information/);
      } finally {
        app.stop();
        await forwarder.stop();
      }
    },
  },
];

export default tests;
