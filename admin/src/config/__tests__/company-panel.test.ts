import { describe, expect, it } from "vitest";

import {
  canPanelAccess,
  companyAccess,
  findPanelPage,
  missingPermissions,
  oldPortalPage,
  oldPortalSignIn,
  panelItemHref,
  panelPages,
  visiblePanelMenu,
} from "../company-panel";
import { canUseOwnAccount, confirmsDeletionWithName, missingOwnAccountKeys } from "../own-account";

const owner = { userType: 3, permissions: [] };
const site = { userType: 6, permissions: [] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });

describe("Company and Site panel access", () => {
  it("lets the owner use everything in the Company panel, and site management everything in the Site panel", () => {
    for (const rule of Object.values(companyAccess)) {
      expect(canPanelAccess(owner, rule)).toBe(true);
      expect(canPanelAccess(site, rule, "site")).toBe(true);
    }
  });

  it("keeps each account type to its own panel", () => {
    expect(canPanelAccess(owner, companyAccess.dashboard, "site")).toBe(false);
    expect(canPanelAccess(site, companyAccess.dashboard, "company")).toBe(false);
    expect(canPanelAccess({ userType: 1, permissions: [] }, companyAccess.dashboard)).toBe(false);
    expect(canPanelAccess({ userType: 5, permissions: [] }, { kind: "everyone" })).toBe(false);
  });

  it("checks a staff member's role permissions and names the missing ones", () => {
    expect(canPanelAccess(staff("company_dashboard"), companyAccess.dashboard)).toBe(true);
    expect(canPanelAccess(staff(), companyAccess.dashboard)).toBe(false);
    expect(missingPermissions(staff(), companyAccess.dashboard)).toEqual(["company_dashboard"]);
    expect(missingPermissions(staff("company_profile_view"), companyAccess.profileEdit)).toEqual(["company_profile_update"]);
    expect(missingPermissions(owner, companyAccess.profileEdit)).toEqual([]);
    expect(canPanelAccess(staff("a"), { kind: "any", permissions: ["a", "b"] })).toBe(true);
    expect(missingPermissions(staff(), { kind: "any", permissions: ["a", "b"] })).toEqual(["a", "b"]);
  });

  it("finds the page of a path, the longest match first", () => {
    expect(findPanelPage("/company/dashboard")).toBe("companyDashboard");
    expect(findPanelPage("/company/dashboard/all")).toBe("companySeeAll");
    expect(findPanelPage("/company/account/password")).toBe("companyPassword");
    expect(findPanelPage("/site/account")).toBe("siteAccount");
    expect(findPanelPage("/companies")).toBeNull();
    expect(Object.values(panelPages).every((page) => page.path.startsWith(`/${page.panel}/`))).toBe(true);
  });

  it("shows Dashboard, My account and the old portal in both menus", () => {
    // Later batches add their own items between these (their tests check those).
    const shellItems = ["dashboard", "account", "old-portal"];
    const ids = (panel: "company" | "site", viewer: { userType: number; permissions: string[] }) =>
      visiblePanelMenu(panel, viewer)
        .flatMap((group) => group.items.map((entry) => entry.id))
        .filter((id) => shellItems.includes(id));
    expect(ids("company", owner)).toEqual(["dashboard", "account", "old-portal"]);
    expect(ids("company", staff())).toEqual(["dashboard", "account", "old-portal"]);
    expect(ids("site", site)).toEqual(["dashboard", "account", "old-portal"]);
    expect(ids("site", owner)).toEqual([]);
  });

  it("opens the old portal's own sign-in for pages not rebuilt yet", () => {
    expect(oldPortalSignIn("company", "en")).toBe("https://maham.solutions/en/company/auth/login");
    expect(oldPortalSignIn("site", "ar")).toBe("https://maham.solutions/ar/site/auth/login");
    expect(oldPortalPage("company", "en", "/leave?companyStatus=1")).toBe("https://maham.solutions/en/company/leave?companyStatus=1");
    const more = visiblePanelMenu("company", owner).find((group) => group.id === "more")!.items[0]!;
    expect(panelItemHref(more, "ar")).toBe("https://maham.solutions/ar/company/auth/login");
  });
});

describe("your own account in every panel", () => {
  it("lets owners and site management do everything", () => {
    for (const use of ["view", "edit", "password", "delete"] as const) {
      expect(canUseOwnAccount(owner, use)).toBe(true);
      expect(canUseOwnAccount(site, use)).toBe(true);
    }
  });

  it("follows the staff member's role, the same keys the server checks", () => {
    const limited = staff("company_profile_view");
    expect(canUseOwnAccount(limited, "view")).toBe(true);
    expect(canUseOwnAccount(limited, "edit")).toBe(false);
    expect(canUseOwnAccount(limited, "password")).toBe(false);
    expect(canUseOwnAccount(limited, "delete")).toBe(true);
    expect(missingOwnAccountKeys(limited, "edit")).toEqual(["company_profile_update"]);
    expect(canUseOwnAccount(staff("company_profile_view", "company_profile_update", "company_changes_password"), "edit")).toBe(true);
  });

  it("keeps the Admin rules for admins", () => {
    expect(canUseOwnAccount({ userType: 1, permissions: [] }, "delete")).toBe(false);
    expect(canUseOwnAccount({ userType: 1, permissions: [] }, "edit")).toBe(true);
    expect(canUseOwnAccount({ userType: 2, permissions: [] }, "edit")).toBe(false);
    expect(canUseOwnAccount({ userType: 5, permissions: [] }, "view")).toBe(false);
  });

  it("asks company owners, staff and site management to type their name to confirm a deletion", () => {
    expect([1, 2, 3, 4, 5, 6, 8].filter(confirmsDeletionWithName)).toEqual([3, 4, 6]);
  });
});
