import { describe, expect, it } from "vitest";

import { findPanelPage, panelPages, visiblePanelMenu } from "../company-panel";
import { canPay, payAccess, payMenus, payPages, type PayKey } from "../company-pay";
import { pendingTiles } from "../../lib/panel/dashboard";

const owner = { userType: 3, permissions: [] };
const site = { userType: 6, permissions: [] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });
/** The practice "Leave desk" role: it may see leave requests and nothing else of this area. */
const leaveDesk = staff("company_dashboard", "leave_list", "company_profile_view");

describe("leave, payroll and penalty access", () => {
  it("lets the owner do everything", () => {
    for (const key of Object.keys(payAccess) as PayKey[]) expect(canPay(owner, key)).toBe(true);
  });

  it("gives staff exactly what their role's permission keys allow", () => {
    expect(canPay(leaveDesk, "leave")).toBe(true);
    expect(canPay(leaveDesk, "leaveView")).toBe(false);
    expect(canPay(leaveDesk, "leaveDecide")).toBe(false);
    expect(canPay(leaveDesk, "payroll")).toBe(false);
    expect(canPay(leaveDesk, "penalties")).toBe(false);
    // The leave list and its export accept either key, as the server does.
    expect(canPay(staff("payroll_release"), "leave")).toBe(true);
    expect(canPay(staff("leave_list", "leave_status_update"), "leaveDecide")).toBe(true);
    expect(canPay(staff("leave_status_update"), "leaveDecide")).toBe(false);
    expect(canPay(staff("payroll_setting_list", "payroll_release"), "payrollRun")).toBe(true);
    expect(canPay(staff("payroll_release"), "payrollRun")).toBe(false);
    expect(canPay(staff("payroll_setting_list", "payroll_summary"), "payslip")).toBe(true);
    expect(canPay(staff("penalty_list", "penalty_review"), "penaltyReview")).toBe(true);
    expect(canPay(staff("penalty_list", "penalty_review"), "taskPenaltyRevoke")).toBe(true);
    expect(canPay(staff("penalty_list"), "penaltyAdd")).toBe(false);
  });

  it("lets site management see its own leave, and list, open and issue penalties only", () => {
    for (const key of ["leave", "leaveView", "penalties", "penaltyView", "penaltyAdd"] as const) expect(canPay(site, key, "site")).toBe(true);
    for (const key of ["leaveDecide", "leaveApply", "leaveCancel", "penaltyReview", "payroll", "payrollRun", "payslip", "leavePolicies", "penaltyOptions"] as const) {
      expect(canPay(site, key, "site")).toBe(false);
    }
    expect(canPay(site, "leave", "company")).toBe(false);
    expect(canPay(owner, "leave", "site")).toBe(false);
  });
});

describe("pages and menus", () => {
  it("registers every page under its panel", () => {
    for (const [id, page] of Object.entries(payPages)) {
      expect(panelPages[id as keyof typeof panelPages]).toBeDefined();
      expect(page.path.startsWith(`/${page.panel}/`)).toBe(true);
    }
    expect(findPanelPage("/company/leave/67d100000000000000000001")).toBe("companyLeave");
    expect(findPanelPage("/company/leave/new")).toBe("companyLeaveNew");
    expect(findPanelPage("/company/payroll/run")).toBe("companyPayrollRun");
    expect(findPanelPage("/company/payroll/payslip/67b400000000000000000001")).toBe("companyPayslip");
    expect(findPanelPage("/company/payroll/history/67b400000000000000000001")).toBe("companySalaryHistory");
    expect(findPanelPage("/company/payroll/67d200000000000000000001/edit")).toBe("companyPayroll");
    expect(findPanelPage("/site/penalties/new")).toBe("sitePenaltyNew");
  });

  const payIds = new Set(Object.values(payMenus).flatMap((group) => group.map((entry) => entry.id)));
  const items = (panel: "company" | "site", viewer: { userType: number; permissions: string[] }, group: string) =>
    (visiblePanelMenu(panel, viewer).find((entry) => entry.id === group)?.items.map((entry) => entry.id) ?? []).filter((id) => payIds.has(id));

  it("puts leave, penalties and payroll in Daily work, and the rules in Settings", () => {
    expect(items("company", owner, "daily-work")).toEqual(["leave", "penalties", "payroll"]);
    expect(items("company", leaveDesk, "daily-work")).toEqual(["leave"]);
    expect(items("company", owner, "settings").sort()).toEqual(["leave-policies", "penalty-options"]);
    expect(items("company", leaveDesk, "settings")).toEqual([]);
  });

  it("shows site management its leave and penalties, and no payroll", () => {
    expect(items("site", site, "leave-penalties")).toEqual(["leave", "penalties"]);
    const all = visiblePanelMenu("site", site).flatMap((group) => group.items.map((entry) => entry.id));
    expect(all).not.toContain("payroll");
  });
});

describe("the dashboard tiles", () => {
  it("open the waiting leave and penalties in the same tab", () => {
    const tiles = pendingTiles(owner, { pendingLeaveRequests: 4, pendingPenalties: 2, pendingLeaveRequestsSiteSupervisors: 1 });
    const paths = Object.fromEntries(tiles.filter((tile) => tile.newPath).map((tile) => [tile.id, tile.newPath]));
    expect(paths).toMatchObject({
      leave: "/company/leave?companyStatus=pending",
      penalties: "/company/penalties?status=pending",
      supervisorLeave: "/company/leave?companyStatus=pending&workforce=supervisor",
    });
  });
});
