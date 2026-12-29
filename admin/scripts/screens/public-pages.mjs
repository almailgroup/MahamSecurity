/**
 * Public pages without sign-in (batch C8a): the visitor pass first and on a phone (a guard holds it
 * up), then the legal pages in four languages and the not-found pages, against
 * mock/data/public-pages.mjs.
 */
const phone = { viewport: "phone" };
const desktop = { viewport: "desktop" };

const ACTIVE = "/visitor-pass/VS-261229-A1B2C3";
const EXPIRED = "/visitor-pass/VS-261228-9F8E7D";
const TWO_VEHICLES = "/visitor-pass/67c8a0000000000000000003";

const shots = [
  { name: "c8-01-pass-active-en-phone", url: `/en${ACTIVE}`, ...phone, fullPage: true },
  { name: "c8-02-pass-active-ar-phone", url: `/ar${ACTIVE}`, ...phone, fullPage: true },
  { name: "c8-03-pass-expired-en-phone", url: `/en${EXPIRED}`, ...phone, fullPage: true },
  { name: "c8-04-pass-two-vehicles-en-phone", url: `/en${TWO_VEHICLES}`, ...phone, fullPage: true },
  { name: "c8-05-pass-not-found-en-phone", url: "/en/visitor-pass/VS-000000-000000", ...phone, expectStatus: 404 },
  { name: "c8-06-pass-active-en-desktop", url: `/en${ACTIVE}`, ...desktop, fullPage: true },
  { name: "c8-07-pass-expired-ar-desktop", url: `/ar${EXPIRED}`, ...desktop, fullPage: true },
  { name: "c8-08-pass-not-found-ar-desktop", url: "/ar/visitor-pass/hello", ...desktop, expectStatus: 404 },
  { name: "c8-09-privacy-en-desktop", url: "/en/privacy-policy", ...desktop, fullPage: true },
  { name: "c8-10-privacy-ar-desktop", url: "/ar/privacy-policy", ...desktop, fullPage: true },
  { name: "c8-11-privacy-en-phone", url: "/en/privacy-policy", ...phone, fullPage: true },
  { name: "c8-12-privacy-hi-desktop", url: "/hi/privacy-policy", ...desktop },
  { name: "c8-13-privacy-ur-desktop", url: "/ur/privacy-policy", ...desktop },
  { name: "c8-14-licence-hi-empty-desktop", url: "/hi/end-user-license", ...desktop },
  { name: "c8-15-terms-ar-phone", url: "/ar/terms-conditions", ...phone, fullPage: true },
  { name: "c8-16-not-found-signed-out-en-desktop", url: "/en/not-found", ...desktop, expectStatus: 404 },
  { name: "c8-17-not-found-company-en-desktop", url: "/en/company/no-such-page", ...desktop, signIn: "companyOwner", expectStatus: 404 },
  { name: "c8-18-not-found-site-ar-desktop", url: "/ar/site/no-such-page", ...desktop, signIn: "siteManager", expectStatus: 404 },
  { name: "c8-19-not-found-signed-out-en-phone", url: "/en/visitor-pass/a/b", ...phone, expectStatus: 404 },
];

export default shots;
