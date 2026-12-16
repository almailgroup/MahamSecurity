import { describe, expect, it } from "vitest";

import {
  assignSchema,
  canCloseTicket,
  filterValues,
  isFiltered,
  mergeMessages,
  readTicketFilters,
  replyBlock,
  replySchema,
  ticketQuery,
  toHistory,
  toTicket,
  toTicketMessage,
  toTickets,
} from "../tickets";

const row = {
  ticketId: "67a100000000000000000001",
  ticketNo: "TKT-1001",
  subject: "  Guard attendance not syncing ",
  message: "Details",
  mediaMessage: ["support/a.png", "", 3],
  status: 1,
  reviewStatus: 0,
  userType: 3,
  createdAt: "2026-12-01T08:00:00.000Z",
  userData: { _id: "u1", name: "Abdullah", userType: 3, isActive: 1 },
  assignToRoleData: { roleName: "Support desk" },
  canApprove: true,
};

describe("tickets from the server", () => {
  it("reads a list row and skips rows without an id", () => {
    const ticket = toTicket(row);
    expect(ticket?.id).toBe(row.ticketId);
    expect(ticket?.subject).toBe("Guard attendance not syncing");
    expect(ticket?.media).toEqual(["support/a.png"]);
    expect(ticket?.assignedTo).toBe("Support desk");
    expect(ticket?.raisedBy.name).toBe("Abdullah");
    expect(toTickets([row, { subject: "no id" }, null])).toHaveLength(1);
    expect(toTickets({ tickets: [row] })).toHaveLength(1);
  });

  it("reads chat messages, from the list and from the socket, and merges them oldest first without repeats", () => {
    const a = toTicketMessage({ _id: "m1", message: "Hi", createdAt: "2026-12-01T08:00:00.000Z", senderId: "u1", userData: { name: "A" } });
    const b = toTicketMessage({ _id: "m2", message: "Hello", createdAt: "2026-12-01T09:00:00.000Z", userData: { _id: "u2", name: "B", userType: 1 } });
    expect(a && b).toBeTruthy();
    const merged = mergeMessages([b!], [a!, b!]);
    expect(merged.map((message) => message.id)).toEqual(["m1", "m2"]);
    expect(merged[1]?.sender.id).toBe("u2");
  });

  it("reads the history with who did what", () => {
    const history = toHistory([
      { _id: "h1", action: "ASSIGNED", actionBy: { name: "Fahad", userType: 1 }, actionAssign: { name: "Support desk", specificUserName: "Lulwa" }, notes: " Today ", createdAt: "x" },
      "junk",
    ]);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ action: "ASSIGNED", by: "Fahad", to: "Support desk", toPerson: "Lulwa", notes: "Today" });
  });
});

describe("who may reply or close", () => {
  const open = { userType: 3, status: 1, reviewStatus: 0 };
  it("the owner works on open company tickets that are not given to a team", () => {
    expect(replyBlock(open, { isOwner: true, canSend: false })).toBeNull();
    expect(replyBlock({ ...open, reviewStatus: 1 }, { isOwner: true, canSend: true })).toBe("assigned");
    expect(replyBlock({ ...open, reviewStatus: 2 }, { isOwner: true, canSend: true })).toBeNull();
    expect(replyBlock({ ...open, status: 0 }, { isOwner: true, canSend: true })).toBe("closed");
    expect(canCloseTicket({ ...open, reviewStatus: 1 }, { isOwner: true, canClose: true })).toBe(false);
  });
  it("a sub admin needs the send and close permissions", () => {
    expect(replyBlock({ ...open, reviewStatus: 1 }, { isOwner: false, canSend: false })).toBe("noPermission");
    expect(replyBlock({ ...open, reviewStatus: 1 }, { isOwner: false, canSend: true })).toBeNull();
    expect(canCloseTicket(open, { isOwner: false, canClose: true })).toBe(true);
    expect(canCloseTicket({ ...open, status: 0 }, { isOwner: false, canClose: true })).toBe(false);
  });
});

describe("filters in the address", () => {
  it("reads known values, swaps a reversed date range and drops unknown words", () => {
    const filters = readTicketFilters({ who: "staff", status: "open", review: "nope", from: "2026-12-10", to: "2026-12-01", search: "  gate  " });
    expect(filters).toMatchObject({ who: "staff", status: "open", review: "all", from: "2026-12-01", to: "2026-12-10", search: "gate" });
    expect(isFiltered(filters)).toBe(true);
    expect(isFiltered(readTicketFilters({}))).toBe(false);
  });
  it("turns words into the server's numbers", () => {
    const filters = readTicketFilters({ who: "owner", status: "closed", review: "assigned" });
    expect(ticketQuery(filters)).toEqual({ status: 0, reviewStatus: 1, userType: "3", fromDate: undefined, toDate: undefined });
    expect(filterValues(filters)).toMatchObject({ who: "owner", status: "closed", review: "assigned" });
    expect(ticketQuery(readTicketFilters({}))).toEqual({ status: undefined, reviewStatus: undefined, userType: undefined, fromDate: undefined, toDate: undefined });
  });
});

describe("forms", () => {
  it("a reply needs words or a file, up to 2000 characters", () => {
    expect(replySchema.safeParse({ message: "  ", files: [] }).success).toBe(false);
    expect(replySchema.safeParse({ message: "", files: ["support/a.png"] }).success).toBe(true);
    expect(replySchema.safeParse({ message: "x".repeat(2001), files: [] }).success).toBe(false);
  });
  it("assigning needs a role id; notes up to 500 characters", () => {
    expect(assignSchema.safeParse({ roleId: "nope", userIds: [], notes: "" }).success).toBe(false);
    expect(assignSchema.safeParse({ roleId: "66a1b2c3d4e5f60718293b05", userIds: [], notes: "x".repeat(501) }).success).toBe(false);
    expect(assignSchema.safeParse({ roleId: "66a1b2c3d4e5f60718293b05", userIds: ["65f1c0de0000000000000005"], notes: "Today" }).success).toBe(true);
  });
});
