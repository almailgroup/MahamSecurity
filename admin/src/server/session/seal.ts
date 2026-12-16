import "server-only";

import { compactDecrypt, CompactEncrypt } from "jose";
import { createHash } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";

/**
 * Sealed cookie values: JSON, compressed, then encrypted and authenticated with JWE
 * (`dir` + `A256GCM`) under a key made from MAHAM_SESSION_SECRET. The browser can store them but
 * cannot read or change them. Each value names its purpose and expiry, so one sealed cookie
 * cannot be passed off as another or used after it ends.
 */

type Envelope<T> = { p: string; x: number; d: T };

const keys = new Map<string, Uint8Array>();

function keyFor(secret: string): Uint8Array {
  let key = keys.get(secret);
  if (!key) {
    key = new Uint8Array(createHash("sha256").update(`maham-admin-cookie:${secret}`, "utf8").digest());
    keys.set(secret, key);
  }
  return key;
}

export async function sealValue<T>(
  purpose: string,
  data: T,
  secret: string,
  maxAgeSeconds: number,
  now = Date.now(),
): Promise<string> {
  const envelope: Envelope<T> = { p: purpose, x: Math.floor(now / 1000) + Math.max(1, Math.floor(maxAgeSeconds)), d: data };
  const compressed = deflateRawSync(Buffer.from(JSON.stringify(envelope), "utf8"));
  return new CompactEncrypt(new Uint8Array(compressed))
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .encrypt(keyFor(secret));
}

/** The sealed data, or null when the value is missing, changed, expired or for another purpose. */
export async function unsealValue<T>(
  purpose: string,
  value: string | undefined | null,
  secret: string,
  now = Date.now(),
): Promise<T | null> {
  if (!value) return null;
  try {
    const { plaintext } = await compactDecrypt(value, keyFor(secret), {
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
    });
    const envelope = JSON.parse(inflateRawSync(Buffer.from(plaintext)).toString("utf8")) as Envelope<T>;
    if (envelope.p !== purpose || typeof envelope.x !== "number" || envelope.x * 1000 <= now) return null;
    return envelope.d;
  } catch {
    return null;
  }
}
