import { describe, expect, it } from "vitest";

import { EnvelopeError, isEnvelope, open, seal } from "../envelope";

/*
 * Fixed vectors made by running a statement-for-statement copy of the backend's own
 * encryptedDataResponse (middlewares/secure/encryptData.ts) and DecryptedDataResponse
 * (middlewares/secure/decryptData.ts) with these FAKE test keys. The backend's decrypt read the
 * request vectors back. They are the same fake values as admin/.env.mock; never real keys.
 */
const FAKE = {
  requestKey: "FAKE-test-req-key-tQPdfawY3fd2V3",
  requestIv: "FAKEreqIV-WyPYYR",
  responseKey: "FAKE-test-res-key-2JryNPBWVfZQ3b",
  responseIv: "FAKEresIV-JgChs2",
};

const signInRequest = {
  plaintext: {
    email: "fahad.admin@example.com",
    password: "Secret@123",
    type: 2,
    deviceId: "ADMIN-00000000-0000-4000-8000-000000000000",
    loginUserType: 1,
  },
  envelope: {
    mac: "1c8b7064aea7bfa8e86c50fca3722662dec85969645f728d61a2ca5f95c9f340",
    value:
      "tsKTBThvsJcUmSjunC7OnP55tON7ZT9sVDpMxzqbJTU1lj4dXEuPhPwX0huhmuLIFssOQni42oE5h3WaxyPYzbWpUaIl32bljbVmEKJLrAOdPl2ijdn36G62S9D4WOuzbPzMV0d/TJ3AEggN25h5nwNt3eJoHJMkQ7SCeD38fzjdqML6alwoqcKtSu0nrSSA",
  },
};

const signInResponse = {
  plaintext: { message: "تم تسجيل الدخول بنجاح.", data: { accessToken: "aaa.bbb.ccc", refreshToken: "ddd.eee.fff" } },
  envelope: {
    mac: "ae335578d42e1a7f477f08ee7dff3243cee765371fe82d8cbc8efb56f83198b3",
    value:
      "N+oRUPkdJHwCLHCSCmgcK84R8/naOYVtQIOx9UqzIkmqmDecNA4l3vOg2LZRyf9HWsTMao2/5oJWTmaubcLNa151GALXbdDhnB3XG0F1bN9zHiZD2Y46sYsx2WR5hkGS2yiXwDBS6MsdkwIp6AUCMrlDjwLHJRMYnzTOu9ynSnk=",
  },
};

const oneBlock = {
  plaintext: { otp: "123456" },
  envelope: {
    mac: "9d175354d347231e39f27c30e394700123bb02137bb0043d80e3798e32021a5c",
    value: "dmkZx/rWKTVNNTCV44ESfZdMEYS4NgpQfT/HdjtXmHc=",
  },
};

describe("request envelope (what the backend decrypts)", () => {
  it("encrypts exactly like the backend", () => {
    expect(seal(signInRequest.plaintext, FAKE.requestKey, FAKE.requestIv)).toEqual(signInRequest.envelope);
    expect(seal(oneBlock.plaintext, FAKE.requestKey, FAKE.requestIv)).toEqual(oneBlock.envelope);
  });
});

describe("response envelope (what the backend encrypts)", () => {
  it("opens a backend response, including Arabic text", () => {
    expect(open(signInResponse.envelope, FAKE.responseKey, FAKE.responseIv)).toEqual(signInResponse.plaintext);
  });

  it("refuses a changed MAC or value", () => {
    const badMac = { ...signInResponse.envelope, mac: "00".repeat(32) };
    expect(() => open(badMac, FAKE.responseKey, FAKE.responseIv)).toThrowError(EnvelopeError);
    const badValue = { ...signInResponse.envelope, value: oneBlock.envelope.value };
    expect(() => open(badValue, FAKE.responseKey, FAKE.responseIv)).toThrowError(/mac/);
  });

  it("refuses the wrong key pair (the directions cannot be swapped)", () => {
    expect(() => open(signInResponse.envelope, FAKE.requestKey, FAKE.requestIv)).toThrowError(EnvelopeError);
  });

  it("recognises the envelope shape", () => {
    expect(isEnvelope(signInResponse.envelope)).toBe(true);
    expect(isEnvelope({ error: "Invalid OTP." })).toBe(false);
    expect(isEnvelope(null)).toBe(false);
  });
});
