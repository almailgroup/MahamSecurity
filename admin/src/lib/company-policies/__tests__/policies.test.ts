import { describe, expect, it } from "vitest";

import { opsMenus, opsPermissionLabels } from "@/config/company-ops";
import { findPanelPage, panelMenus, visiblePanelMenu } from "@/config/company-panel";
import { getDictionary } from "@/i18n/dictionaries";
import { createTranslator } from "@/i18n/translate";
import type { MessageKey } from "@/i18n/types";
import { emptyLangText } from "@/lib/content/languages";
import { buildPostBody, checkPost, toPost } from "@/lib/content/posts";

import {
  isRecent,
  isUnread,
  NEW_DAYS,
  policyRights,
  policyRoleCodes,
  readCompanyRoles,
  readSeen,
  seenStorageKey,
  templateRefusal,
  withSeen,
} from "../policies";

const owner = { userType: 3, permissions: [] as string[] };
const site = { userType: 6, permissions: [] as string[] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });
/** The practice "Policy desk" role (mock/data/company-policies.mjs): no delete. */
const policyDesk = staff("company_dashboard", "policy_create_list", "policy_List", "add_policy", "edit_policy", "policy_status");

describe("who may manage policies", () => {
  it("gives the owner everything and site management nothing", () => {
    expect(policyRights(owner, "company")).toEqual({ manage: true, list: true, add: true, edit: true, remove: true, status: true });
    expect(policyRights(site, "site")).toEqual({ manage: false, list: false, add: false, edit: false, remove: false, status: false });
  });

  it("follows the staff role's keys, under the list keys", () => {
    expect(policyRights(policyDesk, "company")).toEqual({ manage: true, list: true, add: true, edit: true, remove: false, status: true });
    // Any of the three list keys opens the management view; the server lists only for policy_List.
    expect(policyRights(staff("policy_list", "add_policy"), "company")).toMatchObject({ manage: true, list: false, add: true });
    // The old status key works too.
    expect(policyRights(staff("policy_create_list", "status_policy"), "company").status).toBe(true);
    // Buttons need the management view, as in the old portal.
    expect(policyRights(staff("add_policy", "delete_policy"), "company")).toMatchObject({ manage: false, add: false, remove: false });
    expect(policyRights(staff("company_dashboard", "leave_list"), "company").manage).toBe(false);
  });

  it("shows Policies under Messages in both panels, after announcements", () => {
    const ids = (panel: "company" | "site") => panelMenus[panel].find((group) => group.id === "messages")?.items.map((item) => item.id) ?? [];
    expect(ids("company").indexOf("policies")).toBe(ids("company").indexOf("announcements") + 1);
    expect(ids("site").indexOf("policies")).toBe(ids("site").indexOf("announcements") + 1);
    expect(opsMenus.companyMessages.map((item) => item.id)).toEqual(["policies"]);
    // Everyone reads what was sent to them, so a staff member with no policy key still sees the item.
    const messages = visiblePanelMenu("company", staff("company_dashboard")).find((group) => group.id === "messages");
    expect(messages?.items.map((item) => item.id)).toContain("policies");
    expect(findPanelPage("/company/policies/new")).toBe("companyPolicyNew");
    expect(findPanelPage("/site/policies")).toBe("sitePolicies");
  });

  it("names every policy key in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const { t } = createTranslator(locale, getDictionary(locale));
      for (const key of ["policy_create_list", "policy_list", "policy_List", "add_policy", "edit_policy", "delete_policy", "policy_status", "status_policy"]) {
        const label = opsPermissionLabels[key] as MessageKey;
        expect(label).toBe(`companyPolicies.permissions.${key}`);
        expect(t(label)).not.toBe(label);
      }
    }
  });
});

describe("the company's staff roles", () => {
  it("reads the company's own roles and the Admin's templates", () => {
    const roles = readCompanyRoles([
      { _id: "r1", roleName: "Front desk", roleCode: "SUPERVISOR" },
      { _id: "r2", roleName: "مكتب السياسات", roleCode: null },
      { _id: "r3", roleCode: "HR", defaultName: "HR", roleName: "Human resources" },
      { _id: "r4", roleName: "Front desk", roleCode: "SUPERVISOR" },
      { _id: "r5", roleName: "Old desk", status: 2 },
      "junk",
      { _id: "r6" },
    ]);
    expect(roles).toEqual([
      { id: "r1", code: "SUPERVISOR", name: "Front desk", active: true },
      { id: "r2", code: "مكتب السياسات", name: "مكتب السياسات", active: true },
      { id: "r3", code: "HR", name: "Human resources", active: true },
    ]);
    expect(readCompanyRoles({ data: [] })).toEqual([]);
  });

  it("ticks a saved policy's roles by id first, then by name", () => {
    const choices = readCompanyRoles([
      { _id: "r1", roleName: "Front desk", roleCode: "SUPERVISOR" },
      { _id: "r2", roleName: "Leave desk", roleCode: null },
    ]);
    // The list answer swaps SUPERVISOR for the Admin template name "Supervisor".
    expect(policyRoleCodes(["Supervisor", "Leave desk"], ["r1", "r2"], choices)).toEqual(["SUPERVISOR", "Leave desk"]);
    expect(policyRoleCodes(["Leave desk"], [], choices)).toEqual(["Leave desk"]);
    expect(policyRoleCodes(["all"], [], choices)).toEqual(["all"]);
  });

  it("sends a company's role names as they are", () => {
    const values = { audience: "company" as const, owner: false, roles: ["Leave desk"], title: { ...emptyLangText(), en: "Leave" }, description: emptyLangText() };
    expect(buildPostBody("policies", values, { template: "6b4000000000000000000004" })).toMatchObject({ targetType: 3, targetOwner: false, roleCodes: ["Leave desk"], policyTemplate: "6b4000000000000000000004" });
    // Policies need every language, and a company has no owners box.
    expect(checkPost("policies", values, "company")).toMatchObject({ "title.ar": "content.errors.titleRequired", "description.en": "content.errors.descriptionRequired" });
    expect(checkPost("policies", { ...values, roles: [] }, "company")).toHaveProperty("owner");
  });

  it("keeps the role ids of a list row", () => {
    expect(toPost({ _id: "p", roleIds: ["a", { _id: "b" }, 3, null] }).roleIds).toEqual(["a", "b"]);
    expect(toPost({ _id: "p" }).roleIds).toEqual([]);
  });
});

describe("the New mark", () => {
  const now = Date.parse("2026-12-29T09:00:00.000Z");
  const row = (id: string, createdAt: string, updatedAt = createdAt) => ({ id, createdAt, updatedAt, recent: isRecent({ createdAt, updatedAt }, now) });

  it("marks recent policies until they are opened", () => {
    const fresh = row("a", "2026-12-27T08:00:00.000Z");
    const old = row("b", "2026-10-01T08:00:00.000Z");
    expect(fresh.recent).toBe(true);
    expect(old.recent).toBe(false);
    expect(isRecent({ createdAt: new Date(now - NEW_DAYS * 86_400_000 - 1).toISOString(), updatedAt: "" }, now)).toBe(false);
    expect(isRecent({ createdAt: "", updatedAt: "" }, now)).toBe(false);
    expect(isUnread(fresh, {})).toBe(true);
    expect(isUnread(old, {})).toBe(false);
    const seen = readSeen(withSeen(null, "a", fresh.updatedAt));
    expect(isUnread(fresh, seen)).toBe(false);
    // A change made after it was opened marks it again.
    expect(isUnread(row("a", "2026-12-27T08:00:00.000Z", "2026-12-28T08:00:00.000Z"), seen)).toBe(true);
  });

  it("reads only well-formed records and keeps the newest 300", () => {
    expect(readSeen("not json")).toEqual({});
    expect(readSeen("[1,2]")).toEqual({});
    expect(readSeen('{"a":"x","b":2}')).toEqual({ a: "x" });
    let raw: string | null = null;
    for (let index = 0; index < 305; index += 1) raw = withSeen(raw, `p${index}`, "v");
    const seen = readSeen(raw);
    expect(Object.keys(seen)).toHaveLength(300);
    expect(seen.p0).toBeUndefined();
    expect(seen.p304).toBe("v");
    expect(seenStorageKey("67b0")).toBe("maham.policies.read.67b0");
  });
});

describe("the server's refusals", () => {
  it("turns the English template refusals into our words", () => {
    expect(templateRefusal("This policy is already assigned to ALL roles.")).toEqual({ key: "templateUsedAll" });
    expect(templateRefusal("This policy is already assigned to specific roles. Please remove them before assigning to ALL roles.")).toEqual({ key: "templateUsedSome" });
    expect(templateRefusal("This policy is already assigned to role(s): HR, Leave desk")).toEqual({ key: "templateUsedRoles", roles: "HR, Leave desk" });
    expect(templateRefusal("This policy is already assigned.")).toEqual({ key: "templateUsed" });
    expect(templateRefusal("This policy is already assigned to Company Owner.")).toEqual({ key: "templateUsed" });
    expect(templateRefusal("Something else")).toBeNull();
  });
});
