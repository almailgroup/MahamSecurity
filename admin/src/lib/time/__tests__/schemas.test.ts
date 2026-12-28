import { describe, expect, it } from "vitest";

import {
  approvalRejectSchema,
  changePeriodSchema,
  idList,
  instructionSchema,
  manualApproveSchema,
  manualEntrySchema,
  peerAssignSchema,
  revokeSchema,
  scheduleSchema,
  selfieReviewSchema,
  selfieSendSchema,
  shiftSchema,
} from "../schemas";

const ID = "67b300000000000000000001";
const OTHER = "67b400000000000000000001";

/** The field → message key pairs of a failed check. */
function problems(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));
}

describe("shift and instruction forms", () => {
  it("checks a shift like the server", () => {
    expect(shiftSchema.safeParse({ siteId: ID, shiftName: "Night", startTime: "22:00", endTime: "06:00" }).success).toBe(true);
    expect(problems(shiftSchema.safeParse({ siteId: "x", shiftName: "N", startTime: "9:00", endTime: "9:00" }))).toEqual({
      siteId: "time.errors.siteRequired",
      shiftName: "time.errors.shiftNameLength",
      startTime: "time.errors.timeRequired",
      endTime: "time.errors.timeRequired",
    });
    expect(problems(shiftSchema.safeParse({ siteId: ID, shiftName: "Night <b>", startTime: "08:00", endTime: "08:00" }))).toEqual({
      shiftName: "time.errors.shiftNameLetters",
      endTime: "time.errors.sameTimes",
    });
    expect(shiftSchema.safeParse({ siteId: ID, shiftName: "مناوبة ليلية", startTime: "22:00", endTime: "06:00" }).success).toBe(true);
  });

  it("wants instruction text, not only tags", () => {
    expect(problems(instructionSchema.safeParse({ site: ID, title: "Gate", description: "<p> </p>" }))).toEqual({ description: "time.errors.descriptionRequired" });
    expect(instructionSchema.safeParse({ site: ID, title: "Gate", description: "<p>Ask for a civil ID.</p>" }).success).toBe(true);
  });
});

describe("schedule forms", () => {
  const valid = { assigneeUserType: "5", assigneeId: OTHER, siteId: ID, shiftId: ID, fromDate: "2026-12-10", toDate: "2026-12-20", instructions: "" };

  it("refuses past days and a last day before the first", () => {
    expect(scheduleSchema("2026-12-08").safeParse(valid).success).toBe(true);
    expect(problems(scheduleSchema("2026-12-08").safeParse({ ...valid, fromDate: "2026-12-01" }))).toEqual({ fromDate: "time.errors.pastDay" });
    expect(problems(scheduleSchema("2026-12-08").safeParse({ ...valid, toDate: "2026-12-09" }))).toEqual({ toDate: "time.errors.toBeforeFrom" });
  });

  it("lets a running schedule keep its first day when edited", () => {
    expect(scheduleSchema("2026-12-08", true).safeParse({ ...valid, assigneeUserType: "", fromDate: "2026-12-01" }).success).toBe(true);
    expect(problems(scheduleSchema("2026-12-08", true).safeParse({ ...valid, toDate: "2026-12-07", fromDate: "2026-12-01" }))).toEqual({ toDate: "time.errors.pastDay" });
  });

  it("needs a standard name for new change-period times", () => {
    const period = { assigneeUserType: "5", siteId: ID, assigneeIds: `${OTHER},bad`, schedulingId: "", fromDate: "2026-12-10", toDate: "2026-12-12", shiftId: "new", shiftName: "Night", startTime: "07:00", endTime: "15:00" };
    expect(problems(changePeriodSchema("2026-12-08").safeParse(period))).toEqual({ shiftName: "time.errors.shiftNameRequired" });
    expect(changePeriodSchema("2026-12-08").safeParse({ ...period, shiftName: "Morning" }).success).toBe(true);
    expect(idList(period.assigneeIds)).toEqual([OTHER]);
  });
});

describe("attendance forms", () => {
  it("asks for times and an amount only where the outcome needs them", () => {
    expect(manualEntrySchema.safeParse({ actionType: "3", reason: "Did not come" }).success).toBe(true);
    expect(problems(manualEntrySchema.safeParse({ actionType: "1", checkInTime: "06:00", checkOutTime: "14:00", penaltyAmount: "1.2345", reason: "x" }))).toEqual({
      penaltyAmount: "time.errors.amountFormat",
      reason: "time.errors.reasonLength",
    });
    expect(manualApproveSchema(true).safeParse({}).success).toBe(true);
    expect(problems(manualApproveSchema(false).safeParse({ appliedActionType: "2" }))).toEqual({
      appliedCheckInTime: "time.errors.timeRequired",
      appliedCheckOutTime: "time.errors.timeRequired",
    });
  });

  it("needs a penalty option and amount for a penalty refusal", () => {
    expect(problems(approvalRejectSchema.safeParse({ rejectionActionType: "3", rejectionReason: "Late again" }))).toEqual({
      penaltyOptionId: "time.errors.penaltyOptionRequired",
      penaltyAmount: "time.errors.amountRequired",
    });
    expect(approvalRejectSchema.safeParse({ rejectionActionType: "1", rejectionReason: "Late again" }).success).toBe(true);
  });

  it("warns that the server refuses a revoke reason with no English letter", () => {
    expect(problems(revokeSchema(false).safeParse({ revokeReason: "خطأ في الإدخال" }))).toEqual({ revokeReason: "time.errors.revokeReasonLatin" });
    expect(revokeSchema(false).safeParse({ revokeReason: "خطأ entry" }).success).toBe(true);
    expect(problems(revokeSchema(true).safeParse({ revokeReason: "Wrong day", attendanceAction: "" }))).toEqual({ attendanceAction: "time.errors.revokeChoiceRequired" });
  });
});

describe("selfie and peer forms", () => {
  it("checks a selfie review", () => {
    expect(problems(selfieReviewSchema.safeParse({ decision: "2", reviewAction: "", reviewNotes: "ok" }))).toEqual({
      reviewNotes: "time.errors.selfieNoteLength",
      reviewAction: "time.errors.actionRequired",
    });
    expect(selfieReviewSchema.safeParse({ decision: "1", reviewNotes: "Checked with the site." }).success).toBe(true);
  });

  it("checks who gets a selfie request", () => {
    expect(selfieSendSchema.safeParse({ targetType: "4", siteIds: `${ID},${ID}` }).success).toBe(true);
    expect(problems(selfieSendSchema.safeParse({ targetType: "2", guardIds: "" }))).toEqual({ guardIds: "time.errors.peopleRequired" });
    expect(problems(selfieSendSchema.safeParse({ targetType: "9" }))).toEqual({ targetType: "time.errors.targetRequired" });
  });

  it("checks a peer check's colleagues and deadline", () => {
    expect(peerAssignSchema(false).safeParse({ siteId: ID, guardId: OTHER, colleagueIds: ID, deadlineMinutes: "30" }).success).toBe(true);
    expect(problems(peerAssignSchema(true).safeParse({ colleagueIds: "", deadlineMinutes: "500" }))).toEqual({
      colleagueIds: "time.errors.colleaguesRequired",
      deadlineMinutes: "time.errors.deadlineRange",
    });
  });
});
