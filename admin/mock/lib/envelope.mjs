import { createCipheriv, createDecipheriv, createHmac } from "node:crypto";

/*
 * The backend's envelope (backend/src/middlewares/secure/encryptData.ts and decryptData.ts):
 * AES-256-CBC with the key and IV as UTF-8 bytes, `value` base64, `mac` hex HMAC-SHA256 over
 * base64(IV) + value. The mock uses the FAKE keys from .env.mock.
 */

export function seal(data, key, iv) {
  const cipher = createCipheriv("aes-256-cbc", Buffer.from(key, "utf8"), Buffer.from(iv, "utf8"));
  const value = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]).toString("base64");
  const mac = createHmac("sha256", key).update(Buffer.from(iv, "utf8").toString("base64") + value, "utf8").digest("hex");
  return { mac, value };
}

/** Like the backend, the request MAC is not checked; a value that does not decrypt throws. */
export function open(envelope, key, iv) {
  const decipher = createDecipheriv("aes-256-cbc", Buffer.from(key, "utf8"), Buffer.from(iv, "utf8"));
  const text = Buffer.concat([decipher.update(String(envelope.value), "base64"), decipher.final()]).toString("utf8");
  return JSON.parse(text);
}
