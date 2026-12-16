import { describe, expect, it } from "vitest";

import { lookup } from "@/i18n/translate";
import { getDictionary } from "@/i18n/dictionaries";
import { locales } from "@/i18n/config";

import { pageAccess, UserType } from "../access";
import { isActiveItem, menu, visibleMenu, type MenuGroup } from "../menu";
import { appPages, findAppPage } from "../pages";

const items = menu.flatMap((group) => group.items);
const ids = (groups: MenuGroup[]) => groups.flatMap((group) => group.items.map((entry) => entry.id as string));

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

  it("uses the page guard's rule for every item", () => {
    for (const entry of items) expect(entry.rule).toBe(pageAccess[entry.id]);
  });

  it("has one Account delete requests item with the pending-requests badge", () => {
    const entries = items.filter((entry) => entry.id === "deleteRequests");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ href: "/delete-requests", countKey: "deleteRequests" });
    expect(ids(menu)).not.toContain("activationRequests");
  });

  it("shows everything to the platform owner", () => {
    expect(visibleMenu(menu, { userType: UserType.ADMIN, permissions: [] })).toEqual(menu);
  });

  it("shows a limited sub admin only their items and the always-open ones", () => {
    const limited = visibleMenu(menu, {
      userType: UserType.SUB_ADMIN,
      permissions: ["company_list", "admin_sos_list", "admin_policy_List"],
    });
    expect(ids(limited)).toEqual(["dashboard", "companies", "deleteRequests", "chat", "notes", "sos", "policies"]);
    expect(limited.map((group) => group.id)).toEqual(["overview", "customers", "messages", "safety", "content"]);
  });

  it("shows a sub admin without permissions only the always-open items", () => {
    const none = visibleMenu(menu, { userType: UserType.SUB_ADMIN, permissions: [] });
    expect(ids(none)).toEqual(["dashboard", "deleteRequests", "chat", "notes"]);
    expect(none.map((group) => group.id)).toEqual(["overview", "customers", "messages"]);
  });

  it("shows the team group when the sub admin has either of its permissions (row 5)", () => {
    const roles = visibleMenu(menu, { userType: UserType.SUB_ADMIN, permissions: ["admin_role_list"] });
    expect(roles.find((group) => group.id === "team")?.items.map((entry) => entry.id)).toEqual(["roles"]);
    const admins = visibleMenu(menu, { userType: UserType.SUB_ADMIN, permissions: ["sub_admin_list"] });
    expect(admins.find((group) => group.id === "team")?.items.map((entry) => entry.id)).toEqual(["subAdmins"]);
  });

  it("marks the current page and its sub-pages active", () => {
    expect(isActiveItem("/companies", "/companies")).toBe(true);
    expect(isActiveItem("/companies", "/companies/12")).toBe(true);
    expect(isActiveItem("/news", "/newsletter")).toBe(false);
  });

  it("finds the page for a path", () => {
    expect(findAppPage("/sub-admins")).toBe("subAdmins");
    expect(findAppPage("/companies/12/edit")).toBe("companies");
    expect(findAppPage("/profile/two-step")).toBe("twoStep");
    expect(findAppPage("/profile")).toBe("profile");
    expect(findAppPage("/nowhere")).toBeUndefined();
  });
});
