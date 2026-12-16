import { describe, expect, it } from "vitest";

import { toAlert } from "../sos";

describe("toAlert", () => {
  it("reads a new SOS alert", () => {
    expect(
      toAlert({
        type: "new",
        data: {
          _id: "a1",
          message: " Help at gate 3 ",
          createdAt: "2026-12-16T10:00:00.000Z",
          sender: { name: "Ravi" },
        },
      }),
    ).toEqual({ id: "a1", name: "Ravi", message: "Help at gate 3", at: Date.parse("2026-12-16T10:00:00.000Z") });
  });

  it("ignores replies and broken payloads", () => {
    expect(toAlert({ type: "reply", data: { sosId: "a1" } })).toBeNull();
    expect(toAlert({ type: "new", data: { message: "no id" } })).toBeNull();
    expect(toAlert(null)).toBeNull();
    expect(toAlert("new")).toBeNull();
  });

  it("uses now when the time is missing or wrong", () => {
    const before = Date.now();
    const alert = toAlert({ type: "new", data: { _id: "a2", createdAt: "not a date" } });
    expect(alert?.at).toBeGreaterThanOrEqual(before);
    expect(alert?.name).toBe("");
    expect(alert?.message).toBe("");
  });
});
