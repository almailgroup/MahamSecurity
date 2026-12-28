import { describe, expect, it } from "vitest";

import { FORCED_REASON_KEYS, FORCED_REASONS, forcedReasonOf, isForcedReason } from "../force-logout";
import {
  countOf,
  dashboardParts,
  pendingTiles,
  todayCounts,
  todayOldPath,
  toAvailabilityRows,
  toCompanyTotals,
  toEmployeeRows,
  toMissingRows,
  toSiteRows,
  toSiteTotals,
  totalOf,
} from "../panel/dashboard";

const owner = { userType: 3, permissions: [] };
const leaveDesk = { userType: 4, permissions: ["company_dashboard", "leave_list"] };

describe("the Company dashboard", () => {
  it("reads counts safely", () => {
    expect([countOf(3), countOf("4"), countOf(-1), countOf("x"), countOf(null), countOf(2.7)]).toEqual([3, 4, 0, 0, 0, 2]);
  });

  it("shows the owner every Needs your action tile, staff only those of their role", () => {
    const summary = { pendingLeaveRequests: 2, pendingLeaveRequestsSiteSupervisors: 1, pendingApprovals: 5, pendingSiteComplaints: 3 };
    const all = pendingTiles(owner, summary);
    expect(all).toHaveLength(14);
    expect(all.find((tile) => tile.id === "approvals")?.count).toBe(5);
    expect(all.find((tile) => tile.id === "siteComplaints")?.count).toBe(3);
    const limited = pendingTiles(leaveDesk, summary);
    expect(limited.map((tile) => [tile.id, tile.count])).toEqual([
      ["leave", 2],
      ["supervisorLeave", 1],
    ]);
    expect(limited[0]?.oldPath).toBe("/leave?companyStatus=1&workforce=employee");
    expect(pendingTiles(leaveDesk, null).map((tile) => tile.count)).toEqual([0, 0]);
  });

  it("reads today's attendance for employees and site supervisors", () => {
    const summary = { onTime: 12, late: 3, notIn: 2, onLeave: 1, onTimeSiteSupervisors: 4, lateSiteSupervisors: 0, notInSiteSupervisors: 1 };
    expect(todayCounts(summary, "employee")).toEqual({ onTime: 12, late: 3, absent: 2, onLeave: 1 });
    expect(todayCounts(summary, "siteSupervisor")).toEqual({ onTime: 4, late: 0, absent: 1, onLeave: 0 });
    expect(todayOldPath("employee", "absent")).toBe("/attendance?status=2&today=1&workforce=employee");
  });

  it("reads the totals of both panels", () => {
    expect(
      toCompanyTotals({
        sites: { totalSites: 9, todaySites: 1, totalSiteManagement: 6, todaySiteManagement: 0, totalSiteSupervisors: 4, todaySiteSupervisors: 1 },
        guard: { totalGuards: 40, todayGuards: 2, activeGuards: 38 },
      }),
    ).toEqual({ sites: 6, sitesToday: 0, siteSupervisors: 4, siteSupervisorsToday: 1, employees: 40, employeesToday: 2, activeEmployees: 38 });
    expect(toCompanyTotals(null).employees).toBe(0);
    expect(toSiteTotals({ guard: { totalGuards: 8, activeGuards: 7 }, visitor: { totalVisitors: 30, todayVisitors: 4 } })).toMatchObject({
      employees: 8,
      activeEmployees: 7,
      visitors: 30,
      visitorsToday: 4,
    });
  });

  it("shows each part with its permission", () => {
    expect(dashboardParts(owner, "company")).toMatchObject({ body: true, today: true, sites: true, employees: true, sos: true, seeAll: true });
    expect(dashboardParts(leaveDesk, "company")).toMatchObject({ body: true, today: false, sites: false, employees: false, sos: false, seeAll: true });
    expect(dashboardParts({ userType: 4, permissions: [] }, "company").body).toBe(false);
    expect(dashboardParts({ userType: 6, permissions: [] }, "site")).toMatchObject({ body: true, seeAll: false, sos: true });
  });

  it("maps the See all rows", () => {
    expect(toSiteRows([{ _id: "s1", name: " Al Hamra Tower ", email: "h@example.com", mobile: "+965 1", isActive: 1 }, "junk"])).toEqual([
      { id: "s1", name: "Al Hamra Tower", email: "h@example.com", mobile: "+965 1", active: true },
    ]);
    expect(toEmployeeRows([{ _id: "g1", name: "Ramesh", siteDetails: { name: "Al Hamra Tower" }, isActive: 2 }])[0]).toMatchObject({ site: "Al Hamra Tower", active: false });
    expect(toAvailabilityRows([{ guardId: "g1", guardName: "Ramesh", siteName: "Tower", scheduleTo: "2027-01-02", daysLeft: 3, status: "expiring" }, { guardId: "g2", guardName: "Sunil", status: "free", daysLeft: null }])).toEqual([
      { id: "g1", name: "Ramesh", site: "Tower", until: "2027-01-02", daysLeft: 3, free: false },
      { id: "g2", name: "Sunil", site: "", until: "", daysLeft: null, free: true },
    ]);
    expect(toMissingRows([{ siteManagementId: "m1", siteName: "Tower", email: "t@example.com" }])).toEqual([{ id: "m1", name: "Tower", email: "t@example.com" }]);
    expect(totalOf({ total: 41 }, 10)).toBe(41);
    expect(totalOf(undefined, 10)).toBe(10);
  });
});

describe("forced sign-out reasons", () => {
  it("turns the server's sentences into plain codes", () => {
    expect(forcedReasonOf("Your Role has been deactivated")).toBe("role");
    expect(forcedReasonOf("Your company account has been deactivated")).toBe("company");
    expect(forcedReasonOf("Your account has been deactivated")).toBe("account");
    expect(forcedReasonOf("Account deactivated")).toBe("account");
    expect(forcedReasonOf("Your account has been deleted")).toBe("deleted");
    expect(forcedReasonOf("Your credentials were updated. Please log in again.")).toBe("credentials");
    expect(forcedReasonOf("Your password has been changed")).toBe("password");
    expect(forcedReasonOf("auth.password_reset_by_admin")).toBe("password");
    expect(forcedReasonOf("something new")).toBeNull();
    expect(forcedReasonOf(undefined)).toBeNull();
  });

  it("has words for every code", () => {
    expect(FORCED_REASONS.every((code) => isForcedReason(code) && FORCED_REASON_KEYS[code].startsWith("welcome.forced."))).toBe(true);
    expect(isForcedReason("<script>")).toBe(false);
  });
});
