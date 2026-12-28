import { describe, expect, it } from "vitest";

import {
  canDecideApproval,
  canReviewSelfie,
  canRevokeApproval,
  canRevokeManual,
  canRevokeSelfie,
  dayLocked,
  isSimpleManualRequest,
  peerClosable,
  peerReassignable,
  readSelfieTab,
  scheduleState,
  toApproval,
  toAttendanceDay,
  toAvailability,
  toInstruction,
  toManualEntry,
  toOptions,
  toPeerCheck,
  toPenaltyOptions,
  toSchedule,
  toSelfieRequest,
  toShift,
  toSiteGap,
} from "../model";

const ZONE = "Asia/Kuwait";
const IMAGES = "https://files.example/bucket";

describe("shifts and instructions", () => {
  it("reads a shift and marks one that ends the next day", () => {
    const shift = toShift({ _id: "s1", shiftName: "Night", startTime: "22:00", endTime: "6:00", isActive: 2, site: { _id: "a", name: "Sharq" } });
    expect(shift).toMatchObject({ id: "s1", name: "Night", start: "22:00", end: "06:00", overnight: true, active: false, siteId: "a" });
    expect(toShift({ startTime: "08:00", endTime: "16:00", isActive: 1 })).toMatchObject({ overnight: false, active: true, site: null });
    expect(toShift({ startTime: "25:00" }).start).toBe("");
  });

  it("reads an instruction and keeps the server's HTML for cleaning later", () => {
    expect(toInstruction({ _id: "i1", title: "Gate", description: "<p>x</p>", site: { _id: "a", name: "Sharq" } })).toEqual({
      id: "i1",
      title: "Gate",
      description: "<p>x</p>",
      site: { id: "a", name: "Sharq" },
    });
  });
});

describe("schedules", () => {
  it("works out where a schedule stands on the company's day", () => {
    expect(scheduleState(true, "2026-12-01", "2026-12-31", "2026-12-10")).toBe("cancelled");
    expect(scheduleState(false, "2026-12-11", "2026-12-31", "2026-12-10")).toBe("upcoming");
    expect(scheduleState(false, "2026-12-01", "2026-12-09", "2026-12-10")).toBe("ended");
    expect(scheduleState(false, "2026-12-10", "2026-12-10", "2026-12-10")).toBe("running");
  });

  it("reads the list row with its days in the company's time zone", () => {
    const row = toSchedule(
      {
        _id: "x1",
        assigneeId: "p1",
        assigneeUserType: 8,
        guard: { name: "Sunil", email: "s@example.com" },
        site: { _id: "a", name: "Sharq" },
        shiftId: "s1",
        shift: { shiftName: "Morning", startTime: "06:00", endTime: "14:00" },
        // Midnight in Kuwait is 21:00 UTC the day before.
        fromDate: "2026-12-07T21:00:00.000Z",
        toDate: "2026-12-19T21:00:00.000Z",
        isCancel: 1,
        instructions: [{ _id: "i1", title: "Gate", description: "<p>x</p>" }],
      },
      ZONE,
      "2026-12-10",
    );
    expect(row).toMatchObject({ id: "x1", workforce: "supervisor", from: "2026-12-08", to: "2026-12-20", state: "running", cancelled: false });
    expect(row.person).toEqual({ id: "p1", name: "Sunil", email: "s@example.com", mobile: "" });
    expect(row.shift).toEqual({ id: "s1", name: "Morning", start: "06:00", end: "14:00" });
    expect(row.instructions).toEqual([{ id: "i1", title: "Gate", description: "<p>x</p>" }]);
  });
});

describe("availability", () => {
  it("reads people and the sites without people", () => {
    expect(toAvailability({ guardId: "g", guardName: "Bader", status: "free", daysLeft: null }, ZONE)).toMatchObject({ id: "g", status: "free", daysLeft: null });
    expect(toAvailability({ guardId: "g", status: "odd", daysLeft: "3" }, ZONE)).toMatchObject({ status: "expiring", daysLeft: 3 });
    expect(toSiteGap({ siteManagementId: "s", siteName: "Fintas", email: "f@example.com" })).toEqual({ id: "s", name: "Fintas", email: "f@example.com" });
  });
});

describe("attendance days", () => {
  const raw = {
    _id: "d1",
    date: "2026-12-07T21:00:00.000Z",
    status: 1,
    guard: { _id: "g1", name: "Dil", userType: 5 },
    site: { _id: "a", name: "Sharq", address: { fullAddress: "Block 3, Sharq" } },
    shifting: { shiftName: "Morning", startTime: "06:00", endTime: "14:00" },
    attendances: [
      {
        _id: "s1",
        checkIn: "2026-12-08T03:10:00.000Z",
        checkOut: "",
        checkInLocation: { location: { coordinates: [47.98, 29.34] }, address: { fullAddress: "Gate" } },
        selfieVerifications: { imageUrl: "selfies/a.jpg" },
        checkInApprovalRequest: { siteStatus: 2, companyStatus: 1 },
      },
    ],
    selfieReminders: [{ _id: "r1", sentAt: "2026-12-08T07:00:00.000Z", status: 3, source: 2, selfieImageUrl: "https://cdn.example/r.jpg" }],
    pendingManualEntryRequests: [{ _id: "m1", actionType: 1, reason: "Phone died" }],
    pendingManualEntryRequest: { _id: "m1", actionType: 1 },
    dayFinalActionType: 3,
    dayFinalActionPenaltyAmount: 5.25,
  };

  it("reads sessions, selfies, places and waiting requests once each", () => {
    const day = toAttendanceDay(raw, ZONE, IMAGES);
    expect(day.date).toBe("2026-12-08");
    expect(day.site).toEqual({ id: "a", name: "Sharq", address: "Block 3, Sharq" });
    expect(day.sessions[0]).toMatchObject({
      id: "s1",
      checkOut: "",
      inSelfie: `${IMAGES}/selfies/a.jpg`,
      outSelfie: null,
      inPlace: { lat: 29.34, lng: 47.98, address: "Gate" },
      pendingApproval: true,
    });
    expect(day.reminders[0]).toMatchObject({ scheduled: false, selfie: "https://cdn.example/r.jpg" });
    expect(day.pendingManual.map((entry) => entry.id)).toEqual(["m1"]);
    expect(day.finalAction).toEqual({ type: 3, amount: 5.25 });
  });

  it("locks today's day and a day with something waiting, as the old portal did", () => {
    const day = toAttendanceDay(raw, ZONE, IMAGES);
    expect(dayLocked(day, "2026-12-08")).toBe("today");
    expect(dayLocked(day, "2026-12-09")).toBe("pending");
    const quiet = toAttendanceDay({ ...raw, pendingManualEntryRequests: [], pendingManualEntryRequest: null, attendances: [] }, ZONE, IMAGES);
    expect(dayLocked(quiet, "2026-12-09")).toBeNull();
  });

  it("refuses picture addresses that are not files", () => {
    const day = toAttendanceDay({ attendances: [{ selfieVerifications: { imageUrl: "javascript:alert(1)" } }] }, ZONE, IMAGES);
    expect(day.sessions[0]?.inSelfie).toBeNull();
  });
});

describe("attendance approvals", () => {
  const base = { _id: "a1", guard: { _id: "g", name: "Dil", userType: 5 }, type: 1, siteStatus: 2, companyStatus: 1 };

  it("lets the company decide once the site has", () => {
    expect(canDecideApproval(toApproval(base, IMAGES))).toBe(true);
    expect(canDecideApproval(toApproval({ ...base, siteStatus: 1 }, IMAGES))).toBe(false);
    expect(canDecideApproval(toApproval({ ...base, siteStatus: 4 }, IMAGES))).toBe(true);
    expect(canDecideApproval(toApproval({ ...base, companyStatus: 2 }, IMAGES))).toBe(false);
  });

  it("offers revoke only on the day's current refusal", () => {
    const refused = { ...base, companyStatus: 3, rejectionActionType: 3, isDayFinalAttendanceAction: true };
    expect(canRevokeApproval(toApproval(refused, IMAGES))).toBe(true);
    expect(canRevokeApproval(toApproval({ ...refused, penaltyRevoked: true }, IMAGES))).toBe(false);
    expect(canRevokeApproval(toApproval({ ...refused, isDayFinalAttendanceAction: false }, IMAGES))).toBe(false);
  });

  it("reads the earlier outcome of the day", () => {
    const row = toApproval({ ...base, hasPreviousDayFinalAction: true, previousDayFinalActionLabel: "Half day" }, IMAGES);
    expect(row.previous).toEqual({ exists: true, label: "Half day", action: null, amount: null });
  });
});

describe("manual entries", () => {
  const base = { _id: "m1", guard: { _id: "g", name: "Dil" }, date: "2026-12-07T21:00:00.000Z", actionType: 1, status: 2, isDayFinalAttendanceAction: true };

  it("reads the request and what was applied", () => {
    const row = toManualEntry({ ...base, appliedActionType: 2, checkInTime: "06:00", appliedCheckInTime: "06:30" }, ZONE);
    expect(row).toMatchObject({ date: "2026-12-08", checkIn: "06:00", applied: { action: 2, checkIn: "06:30" } });
  });

  it("approves delete and edit requests as they are, and revokes applied outcomes only", () => {
    expect(isSimpleManualRequest(toManualEntry({ ...base, actionType: 4 }, ZONE))).toBe(true);
    expect(isSimpleManualRequest(toManualEntry({ ...base, actionType: 5 }, ZONE))).toBe(true);
    expect(isSimpleManualRequest(toManualEntry(base, ZONE))).toBe(false);
    expect(canRevokeManual(toManualEntry(base, ZONE))).toBe(true);
    expect(canRevokeManual(toManualEntry({ ...base, status: 1 }, ZONE))).toBe(false);
    expect(canRevokeManual(toManualEntry({ ...base, actionType: 4, appliedActionType: null }, ZONE))).toBe(false);
  });
});

describe("selfie requests", () => {
  it("falls back like the old helper when the row has no statuses", () => {
    const row = toSelfieRequest({ _id: "r", status: 7, actionStatus: 2, reviewDecision: 2, siteReviewedBy: "x" }, IMAGES);
    expect(row).toMatchObject({ siteStatus: 2, companyStatus: 3 });
  });

  it("opens the company's review after the site, or at once when the employee gave a reason", () => {
    expect(canReviewSelfie(toSelfieRequest({ status: 6, siteStatus: 1, companyStatus: 1 }, IMAGES))).toBe(true);
    expect(canReviewSelfie(toSelfieRequest({ status: 4, siteStatus: 2, companyStatus: 1 }, IMAGES))).toBe(true);
    expect(canReviewSelfie(toSelfieRequest({ status: 4, siteStatus: 1, companyStatus: 1 }, IMAGES))).toBe(false);
    expect(canReviewSelfie(toSelfieRequest({ status: 7, siteStatus: 2, companyStatus: 2 }, IMAGES))).toBe(false);
  });

  it("revokes a refused day-final outcome that is still in place", () => {
    const refused = { status: 7, reviewDecision: 2, reviewAction: 1, isDayFinalAttendanceAction: true };
    expect(canRevokeSelfie(toSelfieRequest(refused, IMAGES))).toBe(true);
    expect(canRevokeSelfie(toSelfieRequest({ ...refused, dayFinalRevoked: true }, IMAGES))).toBe(false);
    expect(canRevokeSelfie(toSelfieRequest({ ...refused, reviewDecision: 1 }, IMAGES))).toBe(false);
  });

  it("reads only the tabs the page offers", () => {
    expect([readSelfieTab("sent"), readSelfieTab("resolved"), readSelfieTab("dayfinal"), readSelfieTab("")]).toEqual(["sent", "resolved", "missed", "missed"]);
  });
});

describe("peer checks", () => {
  it("reads the check and who may close or assign it again", () => {
    const row = toPeerCheck(
      {
        _id: "p",
        status: 2,
        failureReason: 1,
        guard: { _id: "g", name: "Dil" },
        assignedColleagues: [{ _id: "c", name: "Khaled" }, null],
        location: { coordinates: [47.98, 29.34] },
        assignedBy: { _id: "o", name: "Nawaf", userType: 3 },
      },
      IMAGES,
    );
    expect(row).toMatchObject({ status: 2, failureReason: 1, place: { lat: 29.34, lng: 47.98 }, assigned: [{ id: "c", name: "Khaled" }] });
    expect(peerClosable(row)).toBe(true);
    expect(peerReassignable(row)).toBe(true);
    expect(peerClosable({ ...row, assignedBy: { id: "s", name: "Sunil", userType: 8 } })).toBe(false);
    expect(peerClosable({ ...row, status: 1 })).toBe(false);
  });
});

describe("pickers", () => {
  it("keeps options with an id and a label, and picks the penalty title in the language", () => {
    expect(toOptions([{ _id: "a", name: "Sharq" }, { _id: "", name: "x" }, { _id: "b" }])).toEqual([{ value: "a", label: "Sharq" }]);
    const options = toPenaltyOptions([{ _id: "p", title: { en: "Late", ar: "تأخر" }, amount: 2 }, { _id: "q", title: { en: "Early" } }], "ar");
    expect(options).toEqual([
      { id: "p", title: "تأخر", amount: 2 },
      { id: "q", title: "Early", amount: null },
    ]);
  });
});
