import { describe, expect, it } from "vitest";

import { isLegalPath, isPublicPath, languageRoute } from "../paths";

describe("public pages", () => {
  it("are the three legal pages, every visitor pass address and the old not-found page", () => {
    expect(isLegalPath("/privacy-policy")).toBe(true);
    expect(isLegalPath("/terms-conditions/")).toBe(true);
    expect(isLegalPath("/end-user-license")).toBe(true);
    expect(isLegalPath("/privacy-policy/more")).toBe(false);
    expect(isPublicPath("/visitor-pass/VS-261229-A1B2C3")).toBe(true);
    expect(isPublicPath("/visitor-pass")).toBe(true);
    expect(isPublicPath("/not-found")).toBe(true);
    expect(isPublicPath("/visitor-passes")).toBe(false);
    expect(isPublicPath("/company/visitors")).toBe(false);
    expect(isPublicPath("/login")).toBe(false);
  });
});

describe("addresses without the portal's language", () => {
  it("leave English and Arabic addresses alone", () => {
    expect(languageRoute("/en/privacy-policy")).toBeNull();
    expect(languageRoute("/ar/company/dashboard")).toBeNull();
  });

  it("open a public page without a language in English, whatever the browser asks for", () => {
    expect(languageRoute("/privacy-policy")).toEqual({ kind: "redirect", location: "/en/privacy-policy" });
    expect(languageRoute("/end-user-license/")).toEqual({ kind: "redirect", location: "/en/end-user-license" });
    expect(languageRoute("/visitor-pass/VS-261229-A1B2C3", "?x=1")).toEqual({ kind: "redirect", location: "/en/visitor-pass/VS-261229-A1B2C3?x=1" });
  });

  it("show Hindi and Urdu legal texts at their own address, in the English and Arabic page", () => {
    expect(languageRoute("/hi/privacy-policy")).toEqual({ kind: "rewrite", pathname: "/en/privacy-policy", textLang: "hi" });
    expect(languageRoute("/ur/terms-conditions/")).toEqual({ kind: "rewrite", pathname: "/ar/terms-conditions", textLang: "ur" });
  });

  it("open other old languages' pages in English, old addresses as their new page", () => {
    expect(languageRoute("/ne/privacy-policy")).toEqual({ kind: "redirect", location: "/en/privacy-policy" });
    expect(languageRoute("/hi/visitor-pass/VS-1")).toEqual({ kind: "redirect", location: "/en/visitor-pass/VS-1" });
    expect(languageRoute("/ta/company/auth/login")).toEqual({ kind: "redirect", location: "/en/login" });
    expect(languageRoute("/ur/company/guard/list", "?page=2")).toEqual({ kind: "redirect", location: "/en/company/employees" });
    expect(languageRoute("/hi/company/dashboard")).toEqual({ kind: "redirect", location: "/en/company/dashboard" });
    expect(languageRoute("/hi")).toEqual({ kind: "redirect", location: "/en" });
  });

  it("leave everything else to the browser's language", () => {
    expect(languageRoute("/")).toBeNull();
    expect(languageRoute("/company/dashboard")).toBeNull();
    expect(languageRoute("/fr/privacy-policy")).toBeNull();
  });
});
