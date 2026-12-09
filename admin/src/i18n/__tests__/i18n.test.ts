import { describe, expect, it } from "vitest";

import { isLocale, localizePath, matchLocale, stripLocale, switchLocalePath } from "../config";
import { getDictionary } from "../dictionaries";
import { createTranslator, interpolate, lookup } from "../translate";

const english = createTranslator("en", getDictionary("en"));
const arabic = createTranslator("ar", getDictionary("ar"));

describe("t()", () => {
  it("reads nested keys", () => {
    expect(english.t("nav.companies")).toBe("Companies");
    expect(arabic.t("nav.companies")).toBe("الشركات");
  });

  it("returns the key itself when a text is missing, so it is easy to spot", () => {
    // @ts-expect-error: not a real key
    expect(english.t("nav.doesNotExist")).toBe("nav.doesNotExist");
  });

  it("fills {placeholders} and formats numbers", () => {
    expect(english.t("common.pageOf", { page: 2, total: 10 })).toBe("Page 2 of 10");
    expect(english.t("common.pageOf", { page: 1200, total: 1500 })).toBe("Page 1,200 of 1,500");
    expect(interpolate("Hello {name}, {missing}", { name: "Sara" }, new Intl.NumberFormat("en"))).toBe(
      "Hello Sara, {missing}",
    );
  });

  it("uses Latin digits in Arabic", () => {
    expect(arabic.t("common.pageOf", { page: 2, total: 10 })).toBe("الصفحة 2 من 10");
    expect(arabic.formatNumber(1234567)).toMatch(/^[0-9٬,.\s]+$/);
    expect(arabic.formatNumber(1234567)).not.toMatch(/[٠-٩]/);
  });

  it("picks English plural forms, with an explicit zero text", () => {
    expect(english.t("design.filters.results", { count: 0 })).toBe("No companies match.");
    expect(english.t("design.filters.results", { count: 1 })).toBe("1 company matches.");
    expect(english.t("design.filters.results", { count: 4 })).toBe("4 companies match.");
  });

  it("picks all six Arabic plural forms", () => {
    const forms = [0, 1, 2, 3, 11, 100].map((count) => arabic.t("design.filters.results", { count }));
    expect(forms).toEqual([
      "لا توجد شركات مطابقة.",
      "توجد شركة واحدة مطابقة.",
      "توجد شركتان مطابقتان.",
      "توجد 3 شركات مطابقة.",
      "توجد 11 شركة مطابقة.",
      "توجد 100 شركة مطابقة.",
    ]);
  });

  it("formats dates in the language, with Latin digits in Arabic", () => {
    expect(english.formatDate("2026-12-09T12:00:00Z")).toBe("9 December 2026");
    const arabicDate = arabic.formatDate("2026-12-09T12:00:00Z");
    expect(arabicDate).toContain("2026");
    expect(arabicDate).toContain("ديسمبر");
  });

  it("knows the direction of each language", () => {
    expect(english.dir).toBe("ltr");
    expect(arabic.dir).toBe("rtl");
  });

  it("lookup ignores groups that are not texts", () => {
    expect(lookup(getDictionary("en"), "nav.groups")).toBeUndefined();
  });
});

describe("language routing helpers", () => {
  it("matches Accept-Language with q-values and falls back to English", () => {
    expect(matchLocale("ar-KW,ar;q=0.9,en;q=0.8")).toBe("ar");
    expect(matchLocale("en-US,en;q=0.9")).toBe("en");
    expect(matchLocale("fr-FR,ar;q=0.5")).toBe("ar");
    expect(matchLocale("en;q=0.2, ar;q=0.9")).toBe("ar");
    expect(matchLocale("de-DE,fr;q=0.8")).toBe("en");
    expect(matchLocale("")).toBe("en");
    expect(matchLocale(null)).toBe("en");
  });

  it("builds, switches and strips language prefixes", () => {
    expect(localizePath("ar", "/companies")).toBe("/ar/companies");
    expect(localizePath("en", "/")).toBe("/en");
    expect(switchLocalePath("/en/companies", "ar")).toBe("/ar/companies");
    expect(switchLocalePath("/ar", "en")).toBe("/en");
    expect(stripLocale("/ar/companies/12")).toBe("/companies/12");
    expect(stripLocale("/en")).toBe("/");
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("hi")).toBe(false);
  });
});
