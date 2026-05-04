import crypto from "crypto";
import { UserType } from "../utils/enum";
import { User } from "../models/userModel";

/**
 * QR Key Format (decodable by the mobile app):
 *
 *   <base64url(siteId)>.<hmac_sha256_hex(base64url(siteId) + ":" + nonce, QR_HMAC_SECRET)>
 *
 * Example:
 *   NjRhMWIyYzNkNGU1ZjZhN2I4YzlkMGUx.a3f9c2e1b4d7f8a2c1e3b5d9f0a2c4e6...
 *
 * The mobile app splits on "." to get:
 *   - part[0] = base64url(siteId)  → decode to get siteId
 *   - part[1] = HMAC signature     → send full qrKey to backend for validation
 *
 * The backend validates by:
 *   1. Looking up User where qrKey = submitted key (DB lookup)
 *   2. Extracting siteId from part[0] for schedule validation
 */

export interface QRCodeResult {
  qrKey: string;   // Full key: base64url(siteId).hmac
  siteId: string;
  generatedAt: Date;
  generatedBy: string;
}

function getSecret(): string {
  const secret = process.env.QR_HMAC_SECRET;
  if (!secret) throw new Error("QR_HMAC_SECRET environment variable is not set");
  return secret;
}

/**
 * Encodes siteId as URL-safe base64.
 */
function encodeSiteId(siteId: string): string {
  return Buffer.from(siteId).toString("base64url");
}

/**
 * Decodes the siteId from the first part of the qrKey.
 * Returns null if decoding fails.
 */
export function decodeSiteIdFromQRKey(qrKey: string): string | null {
  try {
    const parts = qrKey.split(".");
    if (parts.length !== 2) return null;
    return Buffer.from(parts[0], "base64url").toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Builds the full QR key: base64url(siteId).hmac
 */
function buildQRKey(siteId: string, nonce: string): string {
  const encoded = encodeSiteId(siteId);
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(`${encoded}:${nonce}`)
    .digest("hex");
  return `${encoded}.${signature}`;
}

/**
 * Generates a QR key for a site and stores it on the User document.
 * Called automatically inside createSite after User.create().
 */
async function generateForSite(
  siteId: string,
  generatedBy: string,
  companyId?: string
): Promise<void> {
  const nonce = crypto.randomBytes(16).toString("hex");
  const qrKey = buildQRKey(siteId, nonce);

  await User.findByIdAndUpdate(siteId, {
    $set: {
      qrKey,
      qrGeneratedAt: new Date(),
      qrGeneratedBy: generatedBy,
    },
  });
}

/**
 * Verifies a QR key submitted by a guard during check-in.
 * Looks up the User collection by qrKey — if found and site is active,
 * returns { valid: true, siteId }.
 */
async function verifyKey(
  qrKey: string
): Promise<{ valid: boolean; siteId?: string; reason?: string }> {
  if (!qrKey) return { valid: false, reason: "missing_key" };

  const site = await User.findOne({
    qrKey,
    userType: UserType.SITES,
    isDeleted: 0,
    isActive: 1,
  }).select("_id");

  if (!site) return { valid: false, reason: "invalid_or_stale_key" };
  return { valid: true, siteId: site._id.toString() };
}

/**
 * Returns the current QR key and metadata for a site.
 */
async function getQRCode(siteId: string, companyId: string): Promise<QRCodeResult> {
  const site = await User.findOne({
    _id: siteId,
    userType: UserType.SITES,
    isDeleted: 0,
    companyId,
  }).select("qrKey qrGeneratedAt qrGeneratedBy");

  if (!site) {
    const err: any = new Error("site.Site_not_found");
    err.statusCode = 404;
    throw err;
  }
  if (!site.qrKey) {
    const err: any = new Error("qr.No_active_qr_code");
    err.statusCode = 404;
    throw err;
  }

  return {
    qrKey: site.qrKey,
    siteId,
    generatedAt: site.qrGeneratedAt as Date,
    generatedBy: site.qrGeneratedBy?.toString() ?? "",
  };
}

/**
 * Regenerates the QR key for a site.
 * Pass selfService=true for site user self-service (skips companyId check).
 */
async function regenerateForSite(
  siteId: string,
  companyId: string,
  regeneratedBy: string,
  selfService = false
): Promise<QRCodeResult> {
  const query: any = { _id: siteId, userType: UserType.SITES, isDeleted: 0 };
  if (!selfService && companyId) query.companyId = companyId;

  const site = await User.findOne(query).select("_id");
  if (!site) {
    const err: any = new Error("site.Site_not_found");
    err.statusCode = 404;
    throw err;
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const qrKey = buildQRKey(siteId, nonce);
  const generatedAt = new Date();

  await User.findByIdAndUpdate(siteId, {
    $set: { qrKey, qrGeneratedAt: generatedAt, qrGeneratedBy: regeneratedBy },
  });

  return { qrKey, siteId, generatedAt, generatedBy: regeneratedBy };
}

export default {
  generateForSite,
  verifyKey,
  getQRCode,
  regenerateForSite,
  decodeSiteIdFromQRKey,
};
