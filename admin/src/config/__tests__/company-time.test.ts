import { describe, expect, it } from "vitest";

import { findPanelPage, panelPages, visiblePanelMenu } from "../company-panel";
import { canTime, timeAccess, timeMenus, timePages, type TimeKey } from "../company-time";
import { pendingTiles, todayNewPath } from "../../lib/panel/dashboard";

const owner = { userType: 3, permissions: [] };
const site = { userType: 6, permissions: [] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });
const scheduleDesk = staff("shifting_list", "instruction_list", "instruction_update", "scheduling_list", "attendance_list", "manual_entry_list");

describe("time and attendance access", () => {
  it("lets the owner do everything", () => {
    for (const key of Object.keys(timeAccess) as TimeKey[]) expect(canTime(owner, key)).toBe(true);
  });

  it("gives staff exactly what their role's permission keys allow", () => {
    expect(canTime(scheduleDesk, "scheduling")).toBe(true);
    expect(canTime(scheduleDesk, "scheduleAdd")).toBe(false);
    expect(canTime(scheduleDesk, "approvals")).toBe(false);
    // Cancel and change period use the server's own rule: scheduling_update.
    expect(canTime(staff("scheduling_list", "scheduling_update"), "scheduleEdit")).toBe(true);
    expect(canTime(staff("scheduling_update"), "scheduleEdit")).toBe(false);
    // The server lets manual_entry_add both file and approve manual entries.
    expect(canTime(staff("manual_entry_list", "manual_entry_add"), "manualDecide")).toBe(true);
    expect(canTime(staff("missed_selfie_list"), "selfieReview")).toBe(true);
    expect(canTime(staff("penalty_review"), "penaltyReview")).toBe(true);
  });

  it("keeps instruction edit and delete to the owner until the server's staff lookup is fixed", () => {
    const full = staff("instruction_list", "instruction_add", "instruction_update", "instruction_delete");
    expect(canTime(full, "instructionAdd")).toBe(true);
    expect(canTime(full, "instructionEdit")).toBe(false);
    expect(canTime(full, "instructionDelete")).toBe(false);
  });

  it("lets site management read its own lists and change nothing", () => {
    for (const key of ["shifts", "instructions", "scheduling", "attendance", "approvals", "manualEntries"] as const) expect(canTime(site, key, "site")).toBe(true);
    for (const key of ["scheduleAdd", "attendanceEdit", "approvalDecide", "manualDecide", "availability", "selfies", "peerChecks"] as const) {
      expect(canTime(site, key, "site")).toBe(false);
    }
    expect(canTime(site, "shifts", "company")).toBe(false);
    expect(canTime(owner, "shifts", "site")).toBe(false);
  });
});

describe("pages and menus", () => {
  it("registers every page under its panel", () => {
    for (const [id, page] of Object.entries(timePages)) {
      expect(panelPages[id as keyof typeof panelPages]).toBeDefined();
      expect(page.path.startsWith(`/${page.panel}/`)).toBe(true);
    }
    expect(findPanelPage("/company/attendance/67c340000000000000000001")).toBe("companyAttendance");
    expect(findPanelPage("/company/scheduling/change-period")).toBe("companyChangePeriod");
    expect(findPanelPage("/site/approvals/67c360000000000000000001")).toBe("siteApprovals");
  });

  // Other batches add their own items to these groups (their tests check those).
  const timeIds = new Set(Object.values(timeMenus).flatMap((group) => group.map((entry) => entry.id)));
  const items = (panel: "company" | "site", viewer: { userType: number; permissions: string[] }, group: string) =>
    (visiblePanelMenu(panel, viewer).find((entry) => entry.id === group)?.items.map((entry) => entry.id) ?? []).filter((id) => timeIds.has(id));

  it("shows Daily work and Requests to the owner, and only allowed items to staff", () => {
    expect(items("company", owner, "daily-work")).toEqual(["shifts", "instructions", "scheduling", "availability", "attendance", "approvals", "manual-entries"]);
    expect(items("company", owner, "requests")).toEqual(["selfie-requests", "peer-checks"]);
    expect(items("company", scheduleDesk, "daily-work")).toEqual(["shifts", "instructions", "scheduling", "attendance", "manual-entries"]);
    expect(items("company", scheduleDesk, "requests")).toEqual([]);
  });

  it("shows Scheduling and Attendance to site management", () => {
    expect(items("site", site, "scheduling")).toEqual(["shifts", "instructions", "scheduling"]);
    expect(items("site", site, "attendance")).toEqual(["attendance", "approvals", "manual-entries"]);
  });
});

describe("the dashboard tiles", () => {
  it("open the rebuilt lists in the same tab", () => {
    const tiles = pendingTiles(owner, { pendingApprovals: 3, pendingManualEntryRequests: 2, missedSelfieReminders: 1 });
    const paths = Object.fromEntries(tiles.filter((tile) => tile.newPath).map((tile) => [tile.id, tile.newPath]));
    expect(paths).toMatchObject({
      approvals: "/company/approvals?status=pending",
      supervisorApprovals: "/company/approvals?status=pending&workforce=supervisor",
      manualEntries: "/company/manual-entries?status=pending",
      missedSelfies: "/company/selfie-requests",
    });
    // Leave and penalties open their C4 pages (company-pay.test.ts checks those), tickets their C6 page.
    expect(tiles.find((tile) => tile.id === "employeeTickets")?.newPath).toBe("/company/support?tab=ours&raised=employee&review=pending");
  });

  it("open today's attendance with the number's status", () => {
    expect(todayNewPath("company", "employee", "late")).toBe("/company/attendance?today=1&status=late");
    expect(todayNewPath("company", "siteSupervisor", "onLeave")).toBe("/company/attendance?today=1&status=leave&workforce=supervisor");
    expect(todayNewPath("site", "employee", "absent")).toBe("/site/attendance?today=1&status=absent");
  });
});
