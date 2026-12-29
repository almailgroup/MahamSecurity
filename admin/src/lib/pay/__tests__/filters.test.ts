import { describe, expect, it } from "vitest";

import {
  lastMonth,
  leaveQuery,
  monthEnded,
  penaltyQuery,
  readLeaveFilters,
  readPayslipMonth,
  readPenaltyFilters,
  readRunFilters,
  readTaskPenaltyFilters,
  taskPenaltyQuery,
} from "../filters";

describe("leave filters", () => {
  it("reads the address and drops what it does not know", () => {
    const filters = readLeaveFilters({ companyStatus: "pending", siteStatus: "odd", workforce: "supervisor", site: "x", from: "2026-12-01", page: "2", limit: "25" });
    expect(filters).toMatchObject({ companyStatus: "pending", siteStatus: "", workforce: "supervisor", site: "", from: "2026-12-01", page: 2, limit: 25 });
  });

  it("becomes the server's query, escaping the search", () => {
    const query = leaveQuery(readLeaveFilters({ search: "a.b", companyStatus: "cancelled", site: "67b300000000000000000001" }), "company");
    expect(query).toMatchObject({ search: "a\\.b", companyStatus: 99, assigneeUserType: 5, siteId: "67b300000000000000000001" });
    // The company never sees requests the site has not looked at, so "pending" on the site step is dropped there.
    expect(leaveQuery(readLeaveFilters({ siteStatus: "pending" }), "company").siteStatus).toBeUndefined();
    expect(leaveQuery(readLeaveFilters({ siteStatus: "pending" }), "site").siteStatus).toBe(1);
    // The site list filters by date only when both come: a lone end gets an open other end.
    expect(leaveQuery(readLeaveFilters({ from: "2026-12-01" }), "site")).toMatchObject({ startDate: "2026-12-01", endDate: "9999-12-31" });
    expect(leaveQuery(readLeaveFilters({ to: "2026-12-31" }), "site")).toMatchObject({ startDate: "1970-01-01", endDate: "2026-12-31" });
    expect(leaveQuery(readLeaveFilters({ from: "2026-12-01" }), "company")).toMatchObject({ startDate: "2026-12-01", endDate: undefined });
    expect(leaveQuery(readLeaveFilters({ site: "67b300000000000000000001" }), "site").siteId).toBeUndefined();
  });
});

describe("payroll months", () => {
  it("defaults to last month and refuses future months", () => {
    expect(lastMonth("2027-01-05")).toEqual({ month: 12, year: 2026 });
    expect(readRunFilters({ month: "13", year: "2026" }, "2026-12-28")).toMatchObject({ month: 11, year: 2026 });
    expect(readRunFilters({ month: "3", year: "2030" }, "2026-12-28")).toMatchObject({ month: 11, year: 2026 });
    expect(readRunFilters({ month: "6", year: "2026" }, "2026-12-28")).toMatchObject({ month: 6, year: 2026 });
    expect(readPayslipMonth({ month: "12", year: "2026" }, "2026-12-28")).toEqual({ month: 12, year: 2026 });
    expect(readPayslipMonth({ month: "1", year: "2027" }, "2026-12-28")).toEqual({ month: 11, year: 2026 });
  });

  it("knows a month has ended in the company zone", () => {
    expect(monthEnded({ month: 11, year: 2026 }, "2026-12-01")).toBe(true);
    expect(monthEnded({ month: 12, year: 2026 }, "2026-12-31")).toBe(false);
  });
});

describe("penalty filters", () => {
  it("sends standard penalties with the status code", () => {
    const query = penaltyQuery(readPenaltyFilters({ status: "revoked", from: "2026-12-01", to: "bad" }), "company");
    expect(query).toMatchObject({ status: 4, fromDate: "2026-12-01", source: "standard" });
    expect(query.toDate).toBeUndefined();
  });

  it("sends the task penalty decision code", () => {
    expect(taskPenaltyQuery(readTaskPenaltyFilters({ decision: "waived", workforce: "supervisor" }))).toMatchObject({ decision: 2, assigneeUserType: 8 });
  });
});
