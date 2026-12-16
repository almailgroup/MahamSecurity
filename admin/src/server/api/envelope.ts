import "server-only";

import { createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from "node:crypto";

/**
 * The backend's request and response envelope (docs/native-apps/01-networking.md §3):
 * AES-256-CBC with PKCS#7 padding, then `{ value, mac }` where `value` is the base64 ciphertext and
 * `mac` is hex HMAC-SHA256 over base64(IV) + value, keyed with the same key. Keys and IVs are used
 * as their UTF-8 bytes (32 and 16 characters).
 */
export type Envelope = { mac: string; value: string };

export class EnvelopeError extends Error {
  constructor(reason: "mac" | "decrypt" | "shape") {
    // Never include the body or keys: only the reason.
    super(`The backend response could not be opened (${reason}).`);
    this.name = "EnvelopeError";
  }
}

export function isEnvelope(body: unknown): body is Envelope {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof (body as Envelope).value === "string" &&
    typeof (body as Envelope).mac === "string"
  );
}

function mac(key: string, iv: string, value: string): string {
  return createHmac("sha256", key)
    .update(Buffer.from(iv, "utf8").toString("base64") + value, "utf8")
    .digest("hex");
}

/** Encrypts a JSON value the way the backend expects request bodies. */
export function seal(data: unknown, key: string, iv: string): Envelope {
  const cipher = createCipheriv("aes-256-cbc", Buffer.from(key, "utf8"), Buffer.from(iv, "utf8"));
  const value = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]).toString("base64");
  return { mac: mac(key, iv, value), value };
}

/** Checks the MAC, then decrypts and parses an envelope. Throws EnvelopeError on any problem. */
export function open(envelope: Envelope, key: string, iv: string): unknown {
  const expected = Buffer.from(mac(key, iv, envelope.value), "hex");
  const given = Buffer.from(envelope.mac, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new EnvelopeError("mac");
  let text: string;
  try {
    const decipher = createDecipheriv("aes-256-cbc", Buffer.from(key, "utf8"), Buffer.from(iv, "utf8"));
    text = Buffer.concat([decipher.update(envelope.value, "base64"), decipher.final()]).toString("utf8");
  } catch {
    throw new EnvelopeError("decrypt");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new EnvelopeError("shape");
  }
}
