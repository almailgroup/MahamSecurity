import { describe, expect, it } from "vitest";

import {
  canCancelLeave,
  canDecideLeave,
  canEditLeave,
  firstOfLastMonth,
  payslipFileName,
  releasePlan,
  toLeave,
  toLeavePolicy,
  toLeaveTypeChoices,
  toMonthStatuses,
  toPayrollSetting,
  toPayslip,
  toPenalty,
  toReleaseFailures,
  toRunRow,
  toTaskPenalty,
} from "../model";

const ZONE = "Asia/Kuwait";

const leaveRow = (over: Record<string, unknown> = {}) => ({
  _id: "67d100000000000000000001",
  userId: { _id: "67b400000000000000000001", name: "Dil Bahadur Gurung", email: "dil@example.com", isActive: 1, isDeleted: 0 },
  companyLeaveTypeId: "67c2600000000000414c5f5f",
  leaveName: "Annual leave",
  leaveCode: "AL",
  // Midnight in Kuwait is 21:00 UTC the day before.
  leaveDate: [
    { date: "2026-12-09T21:00:00.000Z", durationType: 3 },
    { date: "2026-12-08T21:00:00.000Z", durationType: 3 },
  ],
  totalDays: 2,
  reason: "Family visit",
  siteStatus: 2,
  companyStatus: 1,
  isCancelled: false,
  siteId: { _id: "67b300000000000000000001", name: "Sharq Pearl Residence" },
  ...over,
});

describe("leave", () => {
  it("reads days in the company zone, sorted", () => {
    const leave = toLeave(leaveRow(), ZONE);
    expect(leave.from).toBe("2026-12-09");
    expect(leave.to).toBe("2026-12-10");
    expect(leave.site).toEqual({ id: "67b300000000000000000001", name: "Sharq Pearl Residence" });
    expect(leave.person.active).toBe(true);
  });

  it("treats status 99 as cancelled and reads the old refusal field", () => {
    const leave = toLeave(leaveRow({ status: 99, companyStatus: 3, rejectionReason: "Short staffed" }), ZONE);
    expect(leave.cancelled).toBe(true);
    expect(leave.companyReason).toBe("Short staffed");
  });

  it("lets the company decide only what the site has looked at", () => {
    expect(canDecideLeave(toLeave(leaveRow(), ZONE))).toBe(true);
    expect(canDecideLeave(toLeave(leaveRow({ siteStatus: 4 }), ZONE))).toBe(true);
    expect(canDecideLeave(toLeave(leaveRow({ siteStatus: 1 }), ZONE))).toBe(false);
    expect(canDecideLeave(toLeave(leaveRow({ companyStatus: 2 }), ZONE))).toBe(false);
    expect(canDecideLeave(toLeave(leaveRow({ isCancelled: true }), ZONE))).toBe(false);
  });

  it("follows the old client's edit and cancel rules", () => {
    expect(canEditLeave(toLeave(leaveRow(), ZONE))).toBe(true);
    expect(canEditLeave(toLeave(leaveRow({ isSalaryReleased: true }), ZONE))).toBe(false);
    expect(canEditLeave(toLeave(leaveRow({ isPolicyChanged: true }), ZONE))).toBe(false);
    expect(canEditLeave(toLeave(leaveRow({ companyStatus: 3 }), ZONE))).toBe(false);
    const approved = toLeave(leaveRow({ companyStatus: 2 }), ZONE);
    expect(canCancelLeave(approved, "2026-12-28")).toBe(true);
    expect(canCancelLeave(approved, "2027-02-01")).toBe(false);
    expect(canCancelLeave(toLeave(leaveRow(), ZONE), "2026-12-28")).toBe(false);
    expect(firstOfLastMonth("2027-01-15")).toBe("2026-12-01");
  });

  it("reads a person's leave types with their ids", () => {
    const choices = toLeaveTypeChoices({
      leaveBalances: [
        { companyLeaveTypeId: "67c2600000000000414c5f5f", leaveName: "Annual leave", leaveCode: "AL", remainingDays: 28, medicalDocumentRequired: false },
        { leaveName: "No id" },
      ],
    });
    expect(choices).toEqual([{ id: "67c2600000000000414c5f5f", name: "Annual leave", code: "AL", remaining: 28, medical: false, notice: false }]);
  });

  it("reads a leave policy with its days", () => {
    const policy = toLeavePolicy(
      {
        policy: { _id: "67d700000000000000000001", createdAt: "2026-11-18T17:45:24.781Z" },
        policyName: "Ramadan flexible leave",
        leaveYearType: 2,
        applicableFor: 3,
        financialYearStart: "2026-04-01",
        leaveTypes: [
          { _id: "a", leaveName: "Annual", leaveCode: "AL", leaveType: 1, numberOfDaysPerYear: 30, advanceNoticeRequired: true, advanceNoticeDays: [{ leaveDays: 3, applyBeforeDays: 7 }] },
          { _id: "b", leaveName: "Unpaid", leaveCode: "UL", leaveType: 0, numberOfDaysPerYear: 15 },
        ],
      },
      ZONE,
    );
    expect(policy).toMatchObject({ name: "Ramadan flexible leave", yearType: 2, applicableFor: 3, totalDays: 45, financialYearStart: "2026-04-01" });
    expect(policy.types[0]?.noticeRules).toEqual([{ leaveDays: 3, applyBeforeDays: 7 }]);
    expect(policy.types[1]?.paid).toBe(false);
  });
});

describe("payroll", () => {
  it("reads a wage setting and flags missing bank details", () => {
    const setting = toPayrollSetting({
      _id: "s1",
      guardDetails: { _id: "g1", name: "Ahmad", userType: 8 },
      basicWage: 180.5,
      grossWage: 200,
      netWage: 195.25,
      effectedDate: "2026-11-01T00:00:00.000Z",
      bankDetails: { accountNumber: "123456789", accountHolderName: "Ahmad" },
    });
    expect(setting.person.workforce).toBe("supervisor");
    expect(setting.effective).toBe("2026-11");
    expect(setting.net).toBe(195.25);
  });

  const run = (id: string, over: Record<string, unknown> = {}) =>
    toRunRow({
      guard: { _id: id, name: id, guardDetails: { guardNumber: "ABS-1" } },
      payrollSetting: { _id: `s${id}`, bankDetails: { accountNumber: "1", accountHolderName: "x", bankName: "y", swiftCode: "z" } },
      payrollSummary: { netSalary: 100.125 },
      isSalaryGiven: false,
      ...over,
    });

  it("pays only chosen people with wages who are not paid yet, to 3 decimals", () => {
    const rows = [run("a"), run("b"), run("c", { isSalaryGiven: true }), run("d", { payrollSetting: null }), run("e")];
    const plan = releasePlan(rows, new Set(["a", "b", "c", "d"]));
    expect(plan.rows.map((row) => row.id)).toEqual(["a", "b"]);
    expect(plan.total).toBe(200.25);
    expect(plan.skipped).toBe(2);
    expect(rows[3]?.bankMissing).toBe(true);
  });

  it("reads release failures in either shape", () => {
    const failure = { guardId: "g1", name: "Ali", message: "NET_WAGE_NOT_SET", code: "NET_WAGE_NOT_SET" };
    expect(toReleaseFailures([failure])).toEqual([{ id: "g1", name: "Ali", error: "NET_WAGE_NOT_SET", code: "NET_WAGE_NOT_SET" }]);
    expect(toReleaseFailures({ failed: [failure] })).toHaveLength(1);
    expect(toReleaseFailures({ message: "ok" })).toEqual([]);
  });

  it("keeps known month statuses only", () => {
    const months = toMonthStatuses([{ month: 1, year: 2026, totalGuards: 3, paid: 1, status: "PARTIAL" }, { month: 13 }, { month: 2, status: "ODD" }]);
    expect(months).toHaveLength(2);
    expect(months[1]?.status).toBe("PENDING");
  });

  it("reads a payslip and names the file after the chosen month", () => {
    const slip = toPayslip({ guard: { name: "Ali", guardDetails: { guardNumber: "ABS-2001" } }, payrollSummary: { netSalary: 190.5, penaltyDeductions: 5 }, isSalaryGiven: true });
    expect(slip).toMatchObject({ name: "Ali", number: "ABS-2001", payable: 190.5, penalty: 5, released: true });
    expect(payslipFileName("ABS-2001", 11, 2026)).toBe("payslip-ABS-2001-11-2026.pdf");
    expect(payslipFileName("../x y", 1, 2027)).toBe("payslip-xy-1-2027.pdf");
  });
});

describe("penalties", () => {
  it("prefers the company's amount and reads the title in the page language", () => {
    const row = toPenalty(
      {
        _id: "p1",
        guardId: { _id: "g1", name: "Ali" },
        assigneeUserType: 8,
        penaltyOptionId: { title: { en: "Sleeping on duty", ar: "النوم أثناء العمل" } },
        sitePenaltyAmount: 10,
        companyPenaltyAmount: 7.5,
        status: 2,
        hasPreviousDayFinalAction: true,
        previousDayFinalActionLabel: "Absent",
      },
      "ar",
    );
    expect(row).toMatchObject({ amount: 7.5, siteAmount: 10, option: "النوم أثناء العمل", workforce: "supervisor" });
    expect(row.previous).toMatchObject({ exists: true, label: "Absent" });
    expect(toPenalty({ sitePenaltyAmount: 3 }, "en").amount).toBe(3);
  });

  it("keeps only safe picture addresses", () => {
    const row = toPenalty({ attachments: [{ path: "penalties/a.jpg" }, { path: "javascript:alert(1)" }, { path: "../x.jpg" }, {}] }, "en", "https://files.example");
    expect(row.pictures).toEqual(["https://files.example/penalties/a.jpg"]);
  });

  it("reads a task penalty", () => {
    expect(toTaskPenalty({ _id: "t1", guard: { name: "Ali" }, task: { title: "Patrol" }, incompletePenaltyDecision: 1, incompletePenaltyAmount: 2 })).toMatchObject({
      person: "Ali",
      task: "Patrol",
      decision: 1,
      amount: 2,
    });
  });
});
