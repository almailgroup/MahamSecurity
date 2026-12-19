import { describe, expect, it } from "vitest";

import { canAccess, pageAccess, UserType } from "../access";
import { accountsAccess } from "../accounts-access";
import { menu, visibleMenu } from "../menu";

/** Every permission name a sub admin's role can hold (the catalogue of mock/data/team.mjs and more). */
const everyKey = [
  "admin_dashboard",
  "company_list",
  "company_guard_list",
  "company_guard_view",
  "company_site_list",
  "sub_admin_list",
  "admin_role_list",
  "admin_profile_view",
  "admin_profile_update",
  "common_setting_view",
  "feedback_list",
];

describe("All accounts (GET /user/all-accounts, JwtAuth([UserType.ADMIN]))", () => {
  it("lets the platform owner list and download", () => {
    const owner = { userType: UserType.ADMIN, permissions: [] };
    expect(canAccess(owner, accountsAccess.list)).toBe(true);
    expect(canAccess(owner, accountsAccess.download)).toBe(true);
  });

  it("never lets a sub admin in, whatever their role holds", () => {
    const subAdmin = { userType: UserType.SUB_ADMIN, permissions: everyKey };
    expect(canAccess(subAdmin, accountsAccess.list)).toBe(false);
    expect(canAccess(subAdmin, accountsAccess.download)).toBe(false);
    expect(canAccess({ userType: 3, permissions: everyKey }, pageAccess.accounts)).toBe(false);
  });

  it("is the menu's second item in Overview, for the platform owner only", () => {
    const overview = menu.find((group) => group.id === "overview");
    expect(overview?.items.map((entry) => entry.id)).toEqual(["dashboard", "accounts"]);
    expect(overview?.items[1]).toMatchObject({ href: "/accounts", labelKey: "nav.accounts" });
    const forSubAdmin = visibleMenu(menu, { userType: UserType.SUB_ADMIN, permissions: everyKey });
    expect(forSubAdmin.flatMap((group) => group.items.map((entry) => entry.id))).not.toContain("accounts");
  });
});
