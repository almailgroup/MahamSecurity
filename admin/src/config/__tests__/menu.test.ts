import { describe, expect, it } from "vitest";

import { lookup } from "@/i18n/translate";
import { getDictionary } from "@/i18n/dictionaries";
import { locales } from "@/i18n/config";

import { isActiveItem, menu, visibleMenu } from "../menu";
import { appPages, findAppPage } from "../pages";

const items = menu.flatMap((group) => group.items);

describe("menu config", () => {
  it("has the agreed groups in order", () => {
    expect(menu.map((group) => group.id)).toEqual([
      "overview",
      "customers",
      "team",
      "messages",
      "safety",
      "content",
      "settings",
    ]);
  });

  it("has unique ids and links", () => {
    expect(new Set(items.map((entry) => entry.id)).size).toBe(items.length);
    expect(new Set(items.map((entry) => entry.href)).size).toBe(items.length);
  });

  it("links only to real pages, without a language prefix", () => {
    for (const entry of items) {
      expect(entry.href).toBe(appPages[entry.id].path);
      expect(entry.href).toMatch(/^\/[a-z-]+$/);
      expect(entry.href).not.toMatch(/^\/(en|ar)(\/|$)/);
    }
  });

  it("has words for every group and item in every language", () => {
    for (const locale of locales) {
      const dictionary = getDictionary(locale);
      for (const group of menu) {
        expect(typeof lookup(dictionary, group.labelKey)).toBe("string");
        for (const entry of group.items) expect(typeof lookup(dictionary, entry.labelKey)).toBe("string");
      }
    }
  });

  it("gives every item an icon", () => {
    for (const entry of items) expect(entry.icon).toBeTruthy();
  });

  it("keeps the design page and personal pages out of the menu", () => {
    const ids = items.map((entry) => entry.id);
    expect(ids).not.toContain("design");
    expect(ids).not.toContain("profile");
    expect(ids).not.toContain("notifications");
  });

  it("shows everything to the platform owner and filters by permission for sub admins", () => {
    expect(visibleMenu(menu, null)).toBe(menu);
    const limited = visibleMenu(menu, ["companies", "sos"]);
    expect(limited.flatMap((group) => group.items.map((entry) => entry.id))).toEqual(["dashboard", "companies", "sos"]);
    expect(limited.map((group) => group.id)).toEqual(["overview", "customers", "safety"]);
  });

  it("marks the current page and its sub-pages active", () => {
    expect(isActiveItem("/companies", "/companies")).toBe(true);
    expect(isActiveItem("/companies", "/companies/12")).toBe(true);
    expect(isActiveItem("/news", "/newsletter")).toBe(false);
  });

  it("finds the page for a path", () => {
    expect(findAppPage("/sub-admins")).toBe("subAdmins");
    expect(findAppPage("/companies/12/edit")).toBe("companies");
    expect(findAppPage("/nowhere")).toBeUndefined();
  });
});
