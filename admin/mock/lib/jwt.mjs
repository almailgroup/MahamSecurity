import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** HS256 tokens like jsonwebtoken's: { id, iat, exp } (+ jti so two tokens in one second differ). */
export function signToken(payload, secret, ttlSeconds) {
  const iat = Math.floor(Date.now() / 1000);
  const body = { ...payload, jti: randomUUID(), iat, exp: iat + Number(ttlSeconds) };
  const head = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(body)}`;
  const signature = createHmac("sha256", secret).update(head).digest("base64url");
  return `${head}.${signature}`;
}

/** The payload, or null when the signature is wrong or the token has expired. */
export function verifyToken(token, secret) {
  const parts = String(token ?? "").split(".");
  if (parts.length !== 3) return null;
  const expected = createHmac("sha256", secret).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2], "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
