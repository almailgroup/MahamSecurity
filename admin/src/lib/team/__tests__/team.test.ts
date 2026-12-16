import { describe, expect, it } from "vitest";

import { getDictionary } from "@/i18n/dictionaries";
import { createTranslator } from "@/i18n/translate";

import { minutesOf, settingsSchema, splitMinutes, toAdminSettings, readWholeNumber, toMinutes } from "../admin-settings";
import { formatDay, formatDayTime, formatTime, isoDay } from "../dates";
import { canDecide, namesMatch, readStatusFilter as readRequestFilter, rejectSchema, toRequestRows, type DeleteRequestRow } from "../delete-requests";
import { cleanSearch, listHref, pageCount, readListParams, readMeta, safeReturnPath, searchPattern } from "../list-params";
import { roleSummaryText } from "../role-summary-text";
import {
  filterGroups,
  isLookOnlyKey,
  readableKey,
  roleFormSchema,
  splitIds,
  summarizeRole,
  toPermissionGroups,
  toRoleDetail,
  toRoleRows,
} from "../roles";
import { addSubAdminSchema, editSubAdminSchema, storedMobile, toSubAdminRows } from "../sub-admins";

/** The first problem of each field, as the form shows it. */
const issuesOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) => {
  const found: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) found[issue.path.join(".")] ??= issue.message;
  return found;
};

const id = (n: number) => `67c1a2b3c4d5e6f7a8b9${n.toString(16).padStart(4, "0")}`;

/** The shape of GET /permission/list. */
const catalogue = {
  Dashboard: [{ _id: id(1), permissionName: "admin_dashboard", showName: "View dashboard", moduleName: "Dashboard" }],
  Company: [
    { _id: id(2), permissionName: "company_list", showName: "Company list", moduleName: "Company" },
    { _id: id(3), permissionName: "company_add", showName: "Add company", moduleName: "Company" },
  ],
  Guard: [{ _id: id(4), permissionName: "company_guard_list", showName: "", moduleName: "Guard" }],
  "Change Password": [
    { _id: id(5), permissionName: "company_changes_password", showName: "Change company password", moduleName: "Change Password" },
    { _id: id(6), permissionName: "subadmin_changes_password", showName: "Change sub admin password", moduleName: "Change Password" },
    { _id: id(7), permissionName: "admin_changes_password", showName: "Change own password", moduleName: "Change Password" },
  ],
  "Sub Admin": [{ _id: id(8), permissionName: "sub_admin_list", showName: "Sub admin list", moduleName: "Sub Admin" }],
  Setting: [
    { _id: id(9), permissionName: "common_setting_view", showName: "View settings", moduleName: "Setting" },
    { _id: id(2), permissionName: "company_list", showName: "Duplicate", moduleName: "Setting" },
  ],
};

describe("list addresses", () => {
  it("reads page, page size and search safely", () => {
    expect(readListParams({ page: "3", limit: "25", search: "  Al   Noor " })).toEqual({ page: 3, limit: 25, search: "Al Noor" });
    expect(readListParams({ page: "-1", limit: "7" })).toEqual({ page: 1, limit: 10, search: "" });
    expect(readListParams({ page: ["2", "5"], limit: "50" })).toMatchObject({ page: 2, limit: 50 });
  });

  it("leaves defaults out of the address", () => {
    expect(listHref("/en/roles", { search: "ops", page: 1, limit: 10, status: "" })).toBe("/en/roles?search=ops");
    expect(listHref("/en/roles", { page: 2, limit: 25 })).toBe("/en/roles?page=2&limit=25");
    expect(listHref("/en/roles", {})).toBe("/en/roles");
  });

  it("cuts long searches and escapes the server's pattern characters", () => {
    expect(cleanSearch("x".repeat(150))).toHaveLength(100);
    expect(searchPattern("+965 (5)")).toBe("\\+965 \\(5\\)");
    expect(new RegExp(searchPattern("a.b*")).test("a.b*")).toBe(true);
  });

  it("reads the paging meta with fallbacks", () => {
    expect(readMeta({ total: 42, page: 2, limit: 10 }, { page: 1, limit: 10 }, 10)).toEqual({ total: 42, page: 2, limit: 10 });
    expect(readMeta(undefined, { page: 3, limit: 25 }, 7)).toEqual({ total: 7, page: 3, limit: 25 });
    expect(pageCount(0, 10)).toBe(1);
    expect(pageCount(21, 10)).toBe(3);
  });

  it("only goes back to addresses inside the area", () => {
    expect(safeReturnPath("/en/sub-admins?search=ali&page=2", "/en/sub-admins")).toBe("/en/sub-admins?search=ali&page=2");
    expect(safeReturnPath("/en/sub-admins/65f0a1b2c3d4e5f607182902", "/en/sub-admins")).toBe("/en/sub-admins/65f0a1b2c3d4e5f607182902");
    for (const bad of ["https://evil.example", "//evil.example", "/en/sub-adminsX", "/en/roles", "/en/sub-admins/..\\x", "/en/sub-admins?x=javascript:1"]) {
      expect(safeReturnPath(bad, "/en/sub-admins")).toBe("/en/sub-admins");
    }
    expect(safeReturnPath(undefined, "/en/sub-admins")).toBe("/en/sub-admins");
  });
});

describe("dates", () => {
  const value = "2026-12-08T19:00:00.000Z";
  it("writes 8 Dec 2026 and 10:00 PM in Kuwait time, Latin digits in Arabic", () => {
    expect(formatDay(value, "en-GB", "Asia/Kuwait")).toBe("8 Dec 2026");
    expect(formatTime(value, "en-GB", "Asia/Kuwait")).toBe("10:00 PM");
    expect(formatDayTime(value, "en-GB", "Asia/Kuwait")).toBe("8 Dec 2026, 10:00 PM");
    expect(formatDay(value, "ar-u-nu-latn", "Asia/Kuwait")).toMatch(/8/);
    expect(formatDay("not a date", "en-GB")).toBe("");
  });

  it("accepts only real YYYY-MM-DD days", () => {
    expect(isoDay("2026-02-28")).toBe("2026-02-28");
    expect(isoDay("2026-02-30")).toBe("");
    expect(isoDay("28/02/2026")).toBe("");
  });
});

describe("roles", () => {
  const groups = toPermissionGroups(catalogue);

  it("groups the catalogue, renames Guard to Employee and moves the two password permissions", () => {
    expect(groups.map((group) => group.module)).toEqual(["Dashboard", "Company", "Employee", "Change Password", "Sub Admin", "Setting"]);
    expect(groups.find((group) => group.module === "Company")!.items.map((item) => item.key)).toEqual([
      "company_list",
      "company_add",
      "company_changes_password",
    ]);
    expect(groups.find((group) => group.module === "Sub Admin")!.items.map((item) => item.key)).toContain("subadmin_changes_password");
    expect(groups.find((group) => group.module === "Change Password")!.items.map((item) => item.key)).toEqual(["admin_changes_password"]);
    // A permission listed twice is kept once; a missing name becomes a readable key.
    expect(groups.flatMap((group) => group.items).filter((item) => item.id === id(2))).toHaveLength(1);
    expect(groups.find((group) => group.module === "Employee")!.items[0]!.name).toBe("Company guard list");
    expect(toPermissionGroups(null)).toEqual([]);
    expect(readableKey("admin_role_list")).toBe("Admin role list");
  });

  it("finds permissions by name, key or group, keeping whole groups that match", () => {
    expect(filterGroups(groups, "company").map((group) => group.module)).toEqual(["Company", "Employee"]);
    expect(filterGroups(groups, "settings view").flatMap((group) => group.items.map((item) => item.key))).toEqual(["common_setting_view"]);
    expect(filterGroups(groups, "  ")).toBe(groups);
    expect(filterGroups(groups, "zzz")).toEqual([]);
  });

  it("says in plain words what a role allows", () => {
    expect(summarizeRole([], groups)).toEqual({ kind: "none" });
    expect(summarizeRole(["company_list", "company_add", "common_setting_view"], groups)).toEqual({
      kind: "areas",
      manage: ["Company"],
      see: ["Setting"],
    });
    const everything = groups.flatMap((group) => group.items.map((item) => item.key));
    expect(summarizeRole(everything, groups)).toEqual({ kind: "full" });
    expect(summarizeRole(["company_list"], [])).toEqual({ kind: "count", count: 1 });
    expect(isLookOnlyKey("company_list")).toBe(true);
    expect(isLookOnlyKey("company_changes_password")).toBe(false);

    const { t } = createTranslator("en", getDictionary("en"));
    expect(roleSummaryText({ kind: "areas", manage: ["Companies", "Packages"], see: ["Support tickets"] }, t, "en-GB")).toBe(
      "Can manage Companies and Packages; can see Support tickets.",
    );
    expect(roleSummaryText(null, t, "en-GB")).toBe("Could not be loaded.");
  });

  it("reads role rows and details", () => {
    expect(toRoleRows([{ _id: "a1", roleName: " Ops ", status: 2 }, null, { roleName: "no id" }])).toEqual([
      { id: "a1", name: "Ops", active: false },
    ]);
    expect(toRoleDetail({ allPermission: [] })).toBeNull();
    expect(
      toRoleDetail({
        allPermission: { _id: "r1", roleName: "Ops", status: 1, permissions: [{ _id: id(2), permissionName: "company_list" }] },
      }),
    ).toEqual({ id: "r1", name: "Ops", active: true, permissionIds: [id(2)], permissionKeys: ["company_list"] });
  });

  it("checks the role form like the server, with a 100 character name", () => {
    expect(issuesOf(roleFormSchema.safeParse({ roleName: " ", permissionIds: "" }))).toEqual({
      roleName: "roles.errors.nameRequired",
      permissionIds: "roles.errors.permissionsRequired",
    });
    expect(issuesOf(roleFormSchema.safeParse({ roleName: "Ops-team!", permissionIds: id(1) }))).toEqual({
      roleName: "roles.errors.nameCharacters",
    });
    expect(roleFormSchema.safeParse({ roleName: "فريق العمليات 2", permissionIds: `${id(1)},${id(2)}` }).success).toBe(true);
    expect(issuesOf(roleFormSchema.safeParse({ roleName: "a".repeat(101), permissionIds: id(1) }))).toEqual({
      roleName: "roles.errors.nameLong",
    });
    expect(splitIds(`${id(1)}, bad ,${id(2)}`)).toEqual([id(1), id(2)]);
  });
});

describe("sub admins", () => {
  it("reads rows with the populated role", () => {
    expect(
      toSubAdminRows([
        { _id: "u1", name: "Noura", email: "n@example.com", mobile: "+965 60004321", isActive: 1, roleId: { _id: "r1", roleName: "Ops" } },
        { _id: "u2", name: "Dana", isActive: 2, roleId: null },
      ]),
    ).toEqual([
      { id: "u1", name: "Noura", email: "n@example.com", mobile: "+965 60004321", active: true, roleId: "r1", roleName: "Ops" },
      { id: "u2", name: "Dana", email: "", mobile: "", active: false, roleId: "", roleName: "" },
    ]);
  });

  const valid = { name: "Salem Al Ajmi", email: "salem@example.com", dial: "965", mobile: "97001122", roleId: id(1), password: "Secret@123" };

  it("checks the add form like the server (names without digits or hyphens, password rules, a role)", () => {
    expect(addSubAdminSchema.safeParse(valid).success).toBe(true);
    expect(addSubAdminSchema.safeParse({ ...valid, name: "نوف الهاجري" }).success).toBe(true);
    expect(
      issuesOf(addSubAdminSchema.safeParse({ ...valid, name: "Al-Sabah 2", email: "x", mobile: "12", roleId: "", password: "secret" })),
    ).toEqual({
      name: "subAdmins.errors.nameLetters",
      email: "subAdmins.errors.emailInvalid",
      mobile: "subAdmins.errors.mobileInvalid",
      roleId: "subAdmins.errors.roleRequired",
      password: "subAdmins.errors.passwordRules",
    });
    expect(issuesOf(addSubAdminSchema.safeParse({ ...valid, password: "" }))).toEqual({ password: "subAdmins.errors.passwordRequired" });
    expect(issuesOf(addSubAdminSchema.safeParse({ ...valid, dial: "1234", mobile: "123456789012345" }))).toEqual({
      mobile: "subAdmins.errors.mobileLength",
    });
  });

  it("does not ask for a password when editing", () => {
    const edit: Partial<typeof valid> = { ...valid };
    delete edit.password;
    expect(editSubAdminSchema.safeParse(edit).success).toBe(true);
    expect(storedMobile("965", "97001122")).toBe("+965 97001122");
    expect(storedMobile("1234", "1234567890123456")).toBeNull();
  });
});

describe("account delete requests", () => {
  const row = (fields: Partial<DeleteRequestRow>): DeleteRequestRow => ({
    id: "q1",
    userId: "u1",
    name: "Gulf Shield",
    requester: 3,
    adminStatus: 1,
    status: 1,
    decidedBy: "",
    rejectReason: "",
    reason: "",
    createdAt: "",
    open: true,
    ...fields,
  });
  const owner = { id: "owner", isOwner: true };
  const subAdmin = { id: "u9", isOwner: false };

  it("follows the server's rules for who may decide", () => {
    expect(canDecide(row({}), owner)).toBe(true);
    expect(canDecide(row({}), subAdmin)).toBe(true);
    expect(canDecide(row({ requester: 2 }), owner)).toBe(true);
    expect(canDecide(row({ requester: 2 }), subAdmin)).toBe(false);
    expect(canDecide(row({ userId: "u9", requester: 2 }), subAdmin)).toBe(false);
    expect(canDecide(row({ adminStatus: 2 }), owner)).toBe(false);
    expect(canDecide(row({ open: false }), owner)).toBe(false);
  });

  it("reads rows and the status filter", () => {
    const [first] = toRequestRows([
      {
        _id: "q1",
        userId: "u1",
        name: "Gulf",
        requesterUserType: 3,
        status: 3,
        adminStatus: 3,
        adminActionBy: { name: "Fahad" },
        adminRejectReason: "Unpaid",
        accountDeleteReason: null,
        createdAt: "2026-11-28T06:00:00.000Z",
        canAdminAct: false,
      },
    ]);
    expect(first).toMatchObject({ id: "q1", requester: 3, adminStatus: 3, decidedBy: "Fahad", rejectReason: "Unpaid", reason: "", open: false });
    expect(readRequestFilter("")).toBe("waiting");
    expect(readRequestFilter("rejected")).toBe("rejected");
    expect(readRequestFilter("nonsense")).toBe("waiting");
  });

  it("asks for the exact company name, ignoring case and extra spaces", () => {
    expect(namesMatch("  gulf   shield ", "Gulf Shield")).toBe(true);
    expect(namesMatch("Gulf", "Gulf Shield")).toBe(false);
    expect(namesMatch("", "")).toBe(false);
    expect(namesMatch("شركة الخليج", "شركة  الخليج")).toBe(true);
  });

  it("needs a reason to reject, up to 500 characters", () => {
    expect(issuesOf(rejectSchema.safeParse({ reason: "   " }))).toEqual({ reason: "deleteRequests.errors.reasonRequired" });
    expect(issuesOf(rejectSchema.safeParse({ reason: "x".repeat(501) }))).toEqual({ reason: "deleteRequests.errors.reasonLong" });
    expect(rejectSchema.safeParse({ reason: "Unpaid invoices" }).success).toBe(true);
  });
});

describe("settings", () => {
  it("shows stored minutes in the biggest whole unit", () => {
    expect(splitMinutes(1440)).toEqual({ value: 1, unit: "days" });
    expect(splitMinutes(2880)).toEqual({ value: 2, unit: "days" });
    expect(splitMinutes(120)).toEqual({ value: 2, unit: "hours" });
    expect(splitMinutes(90)).toEqual({ value: 90, unit: "minutes" });
    expect(toMinutes(3, "hours")).toBe(180);
    expect(minutesOf("٢", "days")).toBe(2880);
    expect(readWholeNumber("1.5")).toBeNaN();
  });

  it("fills in the defaults for missing values", () => {
    expect(toAdminSettings({ supportTicketReminderInterval: 60, supportTicketEscalationInterval: 120 })).toEqual({
      reminder: 60,
      escalation: 120,
      chatEdit: 15,
    });
    expect(toAdminSettings(null)).toEqual({ reminder: 1440, escalation: 2880, chatEdit: 15 });
  });

  const form = { reminder: "1", reminderUnit: "days", escalation: "2", escalationUnit: "days", chatEdit: "15", chatEditUnit: "minutes" };

  it("checks the limits and the order like the server", () => {
    expect(settingsSchema.safeParse(form).success).toBe(true);
    expect(issuesOf(settingsSchema.safeParse({ ...form, reminder: "", escalation: "8", chatEdit: "0" }))).toEqual({
      reminder: "settings.errors.required",
      escalation: "settings.errors.range.escalation",
      chatEdit: "settings.errors.wholeNumber",
    });
    expect(issuesOf(settingsSchema.safeParse({ ...form, reminder: "3" }))).toEqual({
      reminder: "settings.errors.reminderBeforeEscalation",
    });
    expect(issuesOf(settingsSchema.safeParse({ ...form, reminder: "4", reminderUnit: "minutes" }))).toEqual({
      reminder: "settings.errors.range.reminder",
    });
  });
});
