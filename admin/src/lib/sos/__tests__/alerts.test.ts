import { describe, expect, it } from "vitest";

import { readSosEvent, readSosFilters, replySchema, senderRoleKey, sortResponses, toSos, toSosList } from "../alerts";

const raw = {
  _id: "67b100000000000000000001",
  message: " Help at the gate ",
  alertTime: "2026-12-01T08:00:00.000Z",
  address: { city: "Salmiya", country: "Kuwait" },
  location: { coordinates: [47.97, 29.33] },
  sender: { _id: "g1", name: "Ravi", userType: 5, guardTypeTitle: "Static guard" },
  company: { name: "Al Noor" },
  siteManagement: { name: "Salmiya Tower" },
  siteSupervisors: [{ name: "Waleed" }, { name: "" }],
  responses: [
    { _id: "r1", message: "First", createdAt: "2026-12-01T08:01:00.000Z", user: { name: "Fahad" } },
    { _id: "r2", message: "Second", createdAt: "2026-12-01T08:05:00.000Z", user: { name: "Noura" } },
    { _id: "r3", message: "  ", createdAt: "2026-12-01T08:06:00.000Z" },
  ],
};

describe("SOS alerts", () => {
  it("reads who, where and the replies, newest reply first", () => {
    const sos = toSos(raw);
    expect(sos).toMatchObject({ id: raw._id, message: "Help at the gate", company: "Al Noor", site: "Salmiya Tower", address: "Salmiya, Kuwait" });
    expect(sos?.sender).toMatchObject({ name: "Ravi", userType: 5, guardType: "Static guard" });
    expect(sos?.responses.map((response) => response.id)).toEqual(["r2", "r1"]);
    expect(toSosList([raw, {}])).toHaveLength(1);
  });

  it("sorts replies newest first without changing the list it was given", () => {
    const list = [
      { id: "a", userId: "", name: "", message: "x", createdAt: "2026-01-01T00:00:00Z" },
      { id: "b", userId: "", name: "", message: "y", createdAt: "2026-02-01T00:00:00Z" },
    ];
    expect(sortResponses(list).map((entry) => entry.id)).toEqual(["b", "a"]);
    expect(list[0]?.id).toBe("a");
  });

  it("reads live events and ignores anything else", () => {
    expect(readSosEvent({ type: "new", data: raw })?.type).toBe("new");
    const reply = readSosEvent({ type: "reply", data: { sosId: "s1", reply: { _id: "r9", message: "On my way", user: { name: "Fahad" } } } });
    expect(reply).toMatchObject({ type: "reply", sosId: "s1" });
    expect(readSosEvent({ type: "other", data: {} })).toBeNull();
    expect(readSosEvent("nope")).toBeNull();
  });

  it("keeps date filters in order and checks the reply length", () => {
    expect(readSosFilters({ start: "2026-12-09", end: "2026-12-01" })).toMatchObject({ start: "2026-12-01", end: "2026-12-09" });
    expect(replySchema.safeParse({ message: "a" }).success).toBe(false);
    expect(replySchema.safeParse({ message: "ok" }).success).toBe(true);
    expect(replySchema.safeParse({ message: "x".repeat(256) }).success).toBe(false);
  });

  it("names the sender's kind of account", () => {
    expect([5, 6, 8, 3, 4, 99].map(senderRoleKey)).toEqual(["guard", "site", "supervisor", "company", "staff", "account"]);
  });
});
