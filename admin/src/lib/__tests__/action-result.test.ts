import { describe, expect, it } from "vitest";

import { errorText, mapApiError } from "../action-result";

describe("mapApiError", () => {
  it.each([
    [null, undefined, { kind: "network" }],
    [500, { error: "Something broke" }, { kind: "network" }],
    [503, null, { kind: "network" }],
    [401, { error: "Token expired." }, { kind: "signedOut" }],
    [406, { error: "You do not have permission." }, { kind: "permission" }],
    [
      422,
      { error: { email: "Invalid email.", password: "Required.", blank: "  " } },
      { kind: "fields", fields: { email: "Invalid email.", password: "Required." } },
    ],
    [422, { error: "Invalid OTP." }, { kind: "message", message: "Invalid OTP.", status: 422 }],
    [404, { error: "User not found." }, { kind: "message", message: "User not found.", status: 404 }],
    [404, null, { kind: "needsUpdate" }],
    [400, { message: "Already pending." }, { kind: "message", message: "Already pending.", status: 400 }],
    [429, { success: false, error: "Too many requests." }, { kind: "message", message: "Too many requests.", status: 429 }],
    [400, {}, { kind: "network" }],
  ])("status %s → %o", (status, body, expected) => {
    expect(mapApiError(status, body)).toEqual(expected);
  });
});

describe("errorText", () => {
  const t = (key: string) => `t(${key})`;
  it("uses the server's words when there are some, and our own otherwise", () => {
    expect(errorText({ kind: "message", message: "Invalid OTP." }, t)).toBe("Invalid OTP.");
    expect(errorText({ kind: "permission" }, t)).toBe("t(errors.permission)");
    expect(errorText({ kind: "network" }, t)).toBe("t(errors.network)");
    expect(errorText({ kind: "signedOut" }, t)).toBe("t(errors.sessionEnded)");
    expect(errorText({ kind: "needsUpdate" }, t)).toBe("t(errors.needsUpdate)");
  });
});
