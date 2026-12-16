import { describe, expect, it } from "vitest";

import { canAccess, canRequestOwnDeletion, featureAccess, pageAccess, UserType, type AccessRule } from "../access";

/**
 * The menu table of docs/admin-web/inventory-admin-core.md §2, column "Sub Admin sees it when",
 * copied row by row. ADMIN sees every row.
 */
type Expected = "always" | "never" | { all: string[] } | { any: string[] };

const inventoryTable: Array<[row: string, rule: AccessRule, expected: Expected]> = [
  ["1 Dashboard", pageAccess.dashboard, "always"],
  ["2 Company", pageAccess.companies, { all: ["company_list"] }],
  ["3 Package", pageAccess.packages, { all: ["package_list"] }],
  ["4 SOS", pageAccess.sos, { all: ["admin_sos_list"] }],
  ["5a Admin list", pageAccess.subAdmins, { all: ["sub_admin_list"] }],
  ["5b Role list", pageAccess.roles, { all: ["admin_role_list"] }],
  ["6 Account delete requests", pageAccess.deleteRequests, "always"],
  ["6a Account delete requests, company", featureAccess.deleteRequestsCompany, "always"],
  ["6b Account delete requests, sub admin", featureAccess.deleteRequestsSubAdmin, "never"],
  ["7 News", pageAccess.news, { all: ["admin_news_create_list"] }],
  ["8 Announcement", pageAccess.announcements, { all: ["admin_announcement_create_list"] }],
  ["9a Send notification", pageAccess.sendNotification, { all: ["admin_send_notification_list"] }],
  ["9b Send email", pageAccess.sendEmail, { all: ["admin_send_email_list"] }],
  ["10 Notes", pageAccess.notes, "always"],
  ["10b Notes of companies, sites, supervisors, employees", featureAccess.notesOthers, { all: ["admin_employee_list_notes"] }],
  ["11 Policy", pageAccess.policies, { any: ["admin_policy_create_list", "admin_policy_list", "admin_policy_List"] }],
  ["12 Support ticket", pageAccess.support, { all: ["admin_support_ticket_list"] }],
  ["13 Chat", pageAccess.chat, "always"],
  ["14 Feedbacks", pageAccess.feedback, { all: ["feedback_list"] }],
  ["15 Incident types", pageAccess.incidentTypes, { all: ["admin_incident_type_list"] }],
  ["16 CMS", pageAccess.pages, { all: ["admin_cms_page_view"] }],
  ["17 Common Setting", pageAccess.settings, { all: ["common_setting_view"] }],
];

const admin = (permissions: string[] = []) => ({ userType: UserType.ADMIN, permissions });
const subAdmin = (permissions: string[] = []) => ({ userType: UserType.SUB_ADMIN, permissions });
const everyKey = [
  ...new Set(
    inventoryTable.flatMap(([, , expected]) =>
      typeof expected === "string" ? [] : "all" in expected ? expected.all : expected.any,
    ),
  ),
];

describe("access rules match the inventory's menu table", () => {
  it.each(inventoryTable)("row %s", (_row, rule, expected) => {
    expect(canAccess(admin(), rule)).toBe(true);
    if (expected === "always") {
      expect(canAccess(subAdmin(), rule)).toBe(true);
    } else if (expected === "never") {
      expect(canAccess(subAdmin(everyKey), rule)).toBe(false);
    } else if ("all" in expected) {
      expect(canAccess(subAdmin(), rule)).toBe(false);
      expect(canAccess(subAdmin(expected.all), rule)).toBe(true);
      const others = everyKey.filter((key) => !expected.all.includes(key));
      expect(canAccess(subAdmin(others), rule)).toBe(false);
      for (const missing of expected.all) {
        expect(canAccess(subAdmin(expected.all.filter((key) => key !== missing)), rule)).toBe(false);
      }
    } else {
      expect(canAccess(subAdmin(), rule)).toBe(false);
      for (const one of expected.any) expect(canAccess(subAdmin([one]), rule)).toBe(true);
      const others = everyKey.filter((key) => !expected.any.includes(key));
      expect(canAccess(subAdmin(others), rule)).toBe(false);
    }
  });

  it("gives nothing to account types that cannot use the Admin panel", () => {
    for (const userType of [0, 3, 4, 5, 6, 7]) {
      expect(canAccess({ userType, permissions: everyKey }, pageAccess.dashboard)).toBe(false);
    }
  });

  it("follows the own-account rules of §1", () => {
    expect(canAccess(subAdmin(["admin_profile_view"]), featureAccess.profileEdit)).toBe(false);
    expect(canAccess(subAdmin(["admin_profile_view", "admin_profile_update"]), featureAccess.profileEdit)).toBe(true);
    expect(canAccess(subAdmin(), pageAccess.password)).toBe(false);
    expect(canAccess(subAdmin(["admin_changes_password"]), pageAccess.password)).toBe(true);
    expect(canAccess(subAdmin(), pageAccess.twoStep)).toBe(true);
    expect(canRequestOwnDeletion({ userType: UserType.SUB_ADMIN })).toBe(true);
    expect(canRequestOwnDeletion({ userType: UserType.ADMIN })).toBe(false);
  });
});
