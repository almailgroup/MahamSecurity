import { describe, expect, it } from "vitest";

import {
  approvalQuery,
  attendanceQuery,
  availabilityQuery,
  manualQuery,
  peerQuery,
  readApprovalFilters,
  readAttendanceFilters,
  readAvailabilityFilters,
  readManualFilters,
  readPeerFilters,
  readScheduleFilters,
  readSelfieFilters,
  readShiftFilters,
  scheduleQuery,
  selfieQuery,
  shiftQuery,
} from "../filters";

const SITE = "67b300000000000000000001";

describe("filters in the address", () => {
  it("keeps only known values, real ids and real days", () => {
    const filters = readShiftFilters({ page: "2", limit: "25", search: "  night  ", site: "nope", status: "odd" });
    expect(filters).toEqual({ page: 2, limit: 25, search: "night", site: "", status: "" });
    expect(readShiftFilters({ limit: "7" }).limit).toBe(10);
    expect(readScheduleFilters({ from: "2026-02-30", to: "2026-12-08", workforce: "supervisor" })).toMatchObject({ from: "", to: "2026-12-08", workforce: "supervisor" });
  });

  it("turns the dashboard's today=1 into today's day", () => {
    const filters = readAttendanceFilters({ today: "1", from: "2026-01-01", status: "late" }, "2026-12-08");
    expect(filters).toMatchObject({ from: "2026-12-08", to: "2026-12-08", status: "late" });
  });
});

describe("the backend queries", () => {
  it("escapes searches the server turns into a regular expression", () => {
    expect(shiftQuery(readShiftFilters({ search: "a.b (c)" })).search).toBe("a\\.b \\(c\\)");
    expect(shiftQuery(readShiftFilters({ status: "off" })).isActive).toBe(2);
  });

  it("sends the peer check and availability searches as typed (the server escapes them or matches plainly)", () => {
    expect(peerQuery(readPeerFilters({ search: "a.b", status: "pending" }))).toMatchObject({ search: "a.b", status: 0 });
    expect(availabilityQuery(readAvailabilityFilters({ search: "a.b", days: "free" }))).toMatchObject({ search: "a.b", daysLeft: "free", exactMatch: true, assigneeUserType: 5 });
    expect(availabilityQuery(readAvailabilityFilters({ view: "noEmployee", search: "x" }))).toEqual({ page: 1, limit: 10, search: "x" });
  });

  it("limits site management to its own site", () => {
    const schedules = readScheduleFilters({ site: SITE, status: "cancelled" });
    expect(scheduleQuery(schedules, "company")).toMatchObject({ siteId: SITE, isCancel: 2 });
    expect(scheduleQuery(schedules, "site")).not.toHaveProperty("siteId");
    expect(scheduleQuery(schedules, "site")).not.toHaveProperty("isCancel");
    const days = readAttendanceFilters({ site: SITE }, "2026-12-08");
    expect(attendanceQuery(days, "company").siteId).toBe(SITE);
    expect(attendanceQuery(days, "site").siteId).toBeUndefined();
    expect(manualQuery(readManualFilters({ site: SITE }), "site").siteManagementId).toBeUndefined();
  });

  it("maps statuses to the server's numbers", () => {
    expect(attendanceQuery(readAttendanceFilters({ status: "absent" }, "2026-12-08", ), "company")).toMatchObject({ status: 2, checkInTiming: undefined });
    expect(attendanceQuery(readAttendanceFilters({ status: "onTime", workforce: "supervisor" }, "2026-12-08"), "company")).toMatchObject({ status: undefined, checkInTiming: "onTime", assigneeUserType: 8 });
    expect(approvalQuery(readApprovalFilters({ status: "escalated", type: "early" }))).toMatchObject({ status: undefined, siteStatus: 4, type: 2 });
    expect(approvalQuery(readApprovalFilters({ status: "refused" }))).toMatchObject({ status: 3, siteStatus: undefined });
    // The Site panel's own step is the site step: "Escalated" goes as status=4 there.
    expect(approvalQuery(readApprovalFilters({ status: "escalated" }), "site")).toMatchObject({ status: 4, siteStatus: undefined });
    expect(approvalQuery(readApprovalFilters({ status: "pending" }), "site")).toMatchObject({ status: 1, siteStatus: undefined });
    expect(manualQuery(readManualFilters({ status: "revoked" }), "company").status).toBe(6);
    expect(selfieQuery(readSelfieFilters({ tab: "resolved", site: SITE }))).toMatchObject({ listType: "resolved", siteId: SITE });
    expect(selfieQuery(readSelfieFilters({ tab: "dayfinal" })).listType).toBe("missed");
  });
});
