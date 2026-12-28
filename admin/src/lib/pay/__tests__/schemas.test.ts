import { describe, expect, it } from "vitest";

import {
  addMonths,
  bonusSchema,
  daysFrom,
  leaveFormSchema,
  leavePolicySchema,
  leaveRefuseSchema,
  penaltyReviewSchema,
  penaltyRevokeSchema,
  penaltySchema,
  policyBody,
  taskDecisionSchema,
  wageBody,
  wageSchema,
} from "../schemas";

const messages = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]));

const ID = "67b400000000000000000001";
const TYPE = "67c2600000000000414c5f5f";

describe("leave", () => {
  const leave = (over: Record<string, string> = {}) => ({ assigneeId: ID, companyLeaveTypeId: TYPE, from: "2026-12-30", to: "2026-12-31", duration: "3", reason: "Family visit", ...over });

  it("takes a month back to three months ahead", () => {
    const schema = leaveFormSchema("2026-12-28", false);
    expect(schema.safeParse(leave()).success).toBe(true);
    expect(messages(schema.safeParse(leave({ from: "2026-11-01", to: "2026-11-02" })))).toMatchObject({ from: "pay.errors.leaveWindow" });
    expect(messages(schema.safeParse(leave({ from: "2027-03-27", to: "2027-03-30" })))).toMatchObject({ to: "pay.errors.leaveWindow" });
    expect(messages(schema.safeParse(leave({ to: "2026-12-29" })))).toMatchObject({ to: "pay.errors.toBeforeFrom" });
  });

  it("keeps half days to one day, and needs a reason", () => {
    const schema = leaveFormSchema("2026-12-28", false);
    expect(messages(schema.safeParse(leave({ duration: "1" })))).toMatchObject({ duration: "pay.errors.halfDayOneDay" });
    expect(schema.safeParse(leave({ duration: "2", to: "2026-12-30" })).success).toBe(true);
    expect(messages(schema.safeParse(leave({ reason: " a " })))).toMatchObject({ reason: "pay.errors.leaveReasonShort" });
    expect(messages(schema.safeParse(leave({ assigneeId: "" })))).toMatchObject({ assigneeId: "pay.errors.choosePerson" });
  });

  it("lets an edit keep its old days and needs a refusal reason", () => {
    expect(leaveFormSchema("2026-12-28", true).safeParse(leave({ assigneeId: "", from: "2026-10-01", to: "2026-10-02" })).success).toBe(true);
    expect(leaveRefuseSchema.safeParse({ rejectionReason: "  " }).success).toBe(false);
    expect(leaveRefuseSchema.safeParse({ rejectionReason: "لا يوجد بديل" }).success).toBe(true);
  });

  it("counts days and months", () => {
    expect(daysFrom("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
  });
});

describe("leave policies", () => {
  const base = { policyName: "Contract staff", leaveYearType: "1", applicableFor: "1", t0Name: "Annual", t0Code: "AL", t0Paid: "1", t0Eligible: "0", t0Days: "30", t0Carry: "5", t0Medical: false, t0Notice: true, t0n0Days: "3", t0n0Before: "7" };

  it("checks names, codes, days and notice rules", () => {
    const schema = leavePolicySchema({ notice: [1] });
    expect(schema.safeParse(base).success).toBe(true);
    expect(messages(schema.safeParse({ ...base, t0Code: "al", t0Carry: "40", leaveYearType: "2" }))).toMatchObject({
      t0Code: "pay.errors.typeCode",
      t0Carry: "pay.errors.carryMoreThanDays",
      financialYearStart: "pay.errors.financialYearStart",
    });
    expect(messages(leavePolicySchema({ notice: [0] }).safeParse(base))).toMatchObject({ t0Notice: "pay.errors.noticeRuleNeeded" });
    expect(leavePolicySchema({ notice: [1] }).safeParse({ ...base, policyName: "إجازات المتعاقدين" }).success).toBe(true);
  });

  it("builds the server's body", () => {
    expect(policyBody(base, { notice: [1] })).toEqual({
      policyName: "Contract staff",
      leaveYearType: 1,
      applicableFor: 1,
      leaveTypes: [
        {
          leaveName: "Annual",
          leaveCode: "AL",
          leaveType: 1,
          eligibleAfterDays: 0,
          numberOfDaysPerYear: 30,
          carryForwardDays: 5,
          medicalDocumentRequired: false,
          advanceNoticeRequired: true,
          advanceNoticeDays: [{ leaveDays: 3, applyBeforeDays: 7 }],
        },
      ],
    });
  });
});

describe("payroll", () => {
  const wage = { basicWage: "180.500", grossWage: "200", netWage: "195.250", effectedDate: "2027-01", accountNumber: "", accountHolderName: "", bankName: "", swiftCode: "" };

  it("takes KWD to 3 decimals and the route's 9 to 18 digit account numbers", () => {
    const schema = wageSchema("2026-12");
    expect(schema.safeParse(wage).success).toBe(true);
    expect(messages(schema.safeParse({ ...wage, netWage: "1.2345", accountNumber: "1234567890123456789" }))).toMatchObject({
      netWage: "pay.errors.money",
      accountNumber: "pay.errors.accountNumber",
    });
    expect(messages(schema.safeParse({ ...wage, effectedDate: "2026-11" }))).toMatchObject({ effectedDate: "pay.errors.monthTooEarly" });
    expect(wageBody(schema.parse(wage)).netWage).toBe(195.25);
  });

  it("needs a note with a bonus, and decisions for open tasks", () => {
    expect(messages(bonusSchema.safeParse({ bonus: "5", bonusNote: "" }))).toMatchObject({ bonusNote: "pay.errors.bonusNoteNeeded" });
    expect(bonusSchema.safeParse({ bonus: "0", bonusNote: "" }).success).toBe(true);
    const tasks = taskDecisionSchema(["t1", "t2"]);
    expect(tasks.safeParse({ d_t1: "skip", d_t2: "apply", a_t2: "2", c_t2: "Not done twice" }).success).toBe(true);
    expect(messages(tasks.safeParse({ d_t1: "apply", a_t1: "0", c_t1: "no", d_t2: "skip" }))).toMatchObject({ a_t1: "pay.errors.amountPositive", c_t1: "pay.errors.taskComments" });
  });
});

describe("penalties", () => {
  const OPTION = "67d600000000000000000001";
  const penalty = { guardId: ID, penaltyOptionId: "67d600000000000000000002", penaltyAmount: "3", date: "2026-12-27", comments: "" };

  it("takes a day from the 1st of last month to today, and comments for Others", () => {
    const schema = penaltySchema("2026-12-28", [OPTION]);
    expect(schema.safeParse(penalty).success).toBe(true);
    expect(messages(schema.safeParse({ ...penalty, date: "2026-10-31" }))).toMatchObject({ date: "pay.errors.penaltyDate" });
    expect(messages(schema.safeParse({ ...penalty, date: "2026-12-29" }))).toMatchObject({ date: "pay.errors.penaltyDate" });
    expect(messages(schema.safeParse({ ...penalty, penaltyOptionId: OPTION, comments: "abc" }))).toMatchObject({ comments: "pay.errors.commentsOther" });
    expect(messages(schema.safeParse({ ...penalty, penaltyAmount: "0" }))).toMatchObject({ penaltyAmount: "pay.errors.amountPositive" });
  });

  it("needs an amount to approve and a reason to refuse", () => {
    expect(penaltyReviewSchema.safeParse({ decision: "approve", companyPenaltyAmount: "2.5" }).success).toBe(true);
    expect(messages(penaltyReviewSchema.safeParse({ decision: "approve", companyPenaltyAmount: "" }))).toMatchObject({ companyPenaltyAmount: "pay.errors.amountPositive" });
    expect(messages(penaltyReviewSchema.safeParse({ decision: "refuse", rejectReason: "" }))).toMatchObject({ rejectReason: "pay.errors.reasonShort" });
  });

  it("takes a revoke reason in any language", () => {
    expect(penaltyRevokeSchema(false).safeParse({ revokeReason: "تم الخصم بالخطأ" }).success).toBe(true);
    expect(penaltyRevokeSchema(false).safeParse({ revokeReason: "Wrong person" }).success).toBe(true);
    expect(messages(penaltyRevokeSchema(false).safeParse({ revokeReason: "123 !!" }))).toMatchObject({ revokeReason: "pay.errors.revokeReasonLetters" });
    expect(messages(penaltyRevokeSchema(true).safeParse({ revokeReason: "خطأ" }))).toMatchObject({ attendanceAction: "pay.errors.chooseDayOutcome" });
  });
});
