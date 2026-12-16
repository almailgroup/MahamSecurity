import { describe, expect, it } from "vitest";

import { canAccess, UserType, type Viewer } from "../access";
import { companyAccess, dashboardAccess, packageAccess } from "../company-access";

const owner: Viewer = { userType: UserType.ADMIN, permissions: [] };
const sub = (...permissions: string[]): Viewer => ({
  userType: UserType.SUB_ADMIN,
  permissions,
});

describe("company, package and dashboard rules", () => {
  it("lets the platform owner do everything", () => {
    for (const rule of [
      ...Object.values(companyAccess),
      ...Object.values(packageAccess),
      ...Object.values(dashboardAccess),
    ]) {
      expect(canAccess(owner, rule)).toBe(true);
    }
  });

  it("needs the list key with each action key, like the server", () => {
    expect(canAccess(sub("company_add"), companyAccess.add)).toBe(false);
    expect(canAccess(sub("company_list", "company_add"), companyAccess.add)).toBe(true);
    expect(canAccess(sub("company_list", "company_update"), companyAccess.edit)).toBe(true);
    expect(canAccess(sub("company_list"), companyAccess.remove)).toBe(false);
    expect(canAccess(sub("company_list", "company_guard_list"), companyAccess.employees)).toBe(true);
    expect(canAccess(sub("company_list", "company_guard_list"), companyAccess.employee)).toBe(false);
    expect(canAccess(sub("company_list", "company_guard_list", "company_guard_view"), companyAccess.employee)).toBe(
      true,
    );
    expect(canAccess(sub("company_list", "company_site_view"), companyAccess.site)).toBe(false);
    expect(canAccess(sub("company_changes_password"), companyAccess.password)).toBe(true);
  });

  it("gates packages and the dashboard body", () => {
    expect(canAccess(sub("package_list"), packageAccess.list)).toBe(true);
    expect(canAccess(sub("package_list"), packageAccess.edit)).toBe(false);
    expect(canAccess(sub("package_list", "package_delete"), packageAccess.remove)).toBe(true);
    expect(canAccess(sub(), dashboardAccess.body)).toBe(false);
    expect(canAccess(sub("admin_dashboard"), dashboardAccess.body)).toBe(true);
  });
});
