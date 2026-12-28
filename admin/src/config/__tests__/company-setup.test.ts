import { describe, expect, it } from "vitest";

import type { Viewer } from "../access";
import { findPanelPage, visiblePanelMenu } from "../company-panel";
import { canSetup, SETTINGS_TABS, setupAccess, setupPages, type SetupKey } from "../company-setup";
import { pendingTiles } from "../../lib/panel/dashboard";

const owner: Viewer = { userType: 3, permissions: [] };
const site: Viewer = { userType: 6, permissions: [] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });
/** The practice data's "Records desk": reads profile requests and holidays, nothing else. */
const recordsDesk = staff("company_dashboard", "view_request_profile_list", "holiday_setting_view");

describe("company setup access", () => {
  it("lets the owner do everything", () => {
    for (const key of Object.keys(setupAccess) as SetupKey[]) expect(canSetup(owner, key)).toBe(true);
  });

  it("gives staff exactly what their role's keys allow", () => {
    expect(canSetup(recordsDesk, "profileRequests")).toBe(true);
    expect(canSetup(recordsDesk, "profileDecide")).toBe(false);
    expect(canSetup(recordsDesk, "deleteRequests")).toBe(false);
    expect(canSetup(recordsDesk, "settings")).toBe(true);
    expect(canSetup(recordsDesk, "holidays")).toBe(true);
    expect(canSetup(recordsDesk, "holidayEdit")).toBe(false);
    expect(canSetup(recordsDesk, "companyProfile")).toBe(false);
    expect(canSetup(recordsDesk, "grace")).toBe(false);
    // Writes need the view key too, as the server's middleware asks for both.
    expect(canSetup(staff("holiday_setting_update"), "holidayEdit")).toBe(false);
    expect(canSetup(staff("holiday_setting_view", "holiday_setting_update"), "holidayEdit")).toBe(true);
    expect(canSetup(staff("account_delete_req_approve_reject"), "deleteDecide")).toBe(false);
    expect(canSetup(staff("account_delete_req_list", "account_delete_req_approve_reject"), "deleteDecide")).toBe(true);
    expect(canSetup(staff("grace_setting_view", "grace_setting_update"), "graceEdit")).toBe(true);
  });

  it("gives site management and other panels nothing", () => {
    for (const key of Object.keys(setupAccess) as SetupKey[]) {
      expect(canSetup(site, key, "site")).toBe(false);
      expect(canSetup(owner, key, "site")).toBe(false);
    }
  });

  it("registers every page, the grace group page under grace, and the tabs in order", () => {
    for (const [id, page] of Object.entries(setupPages)) expect(findPanelPage(page.path)).toBe(id);
    expect(findPanelPage("/company/settings/grace/groups/67c740000000000000000001")).toBe("companySettingsGrace");
    expect(SETTINGS_TABS.map((tab) => tab.id)).toEqual(["profile", "common", "selfie", "holidays", "grace"]);
  });

  it("shows each person only the menu items they may open", () => {
    const ids = (viewer: Viewer, panel: "company" | "site" = "company") => visiblePanelMenu(panel, viewer).flatMap((group) => group.items.map((entry) => entry.id));
    expect(ids(owner)).toEqual(expect.arrayContaining(["profile-requests", "delete-requests", "company-settings"]));
    expect(ids(recordsDesk)).toEqual(expect.arrayContaining(["profile-requests", "company-settings"]));
    expect(ids(recordsDesk)).not.toContain("delete-requests");
    expect(ids(staff("company_dashboard"))).not.toContain("company-settings");
    const siteItems = ids(site, "site");
    for (const id of ["profile-requests", "delete-requests", "company-settings"]) expect(siteItems).not.toContain(id);
  });

  it("opens the profile request tile on the new page, waiting for the company", () => {
    const tile = pendingTiles(owner, {}).find((entry) => entry.id === "profileRequests");
    expect(tile?.newPath).toBe("/company/profile-requests?companyStatus=pending");
  });
});
