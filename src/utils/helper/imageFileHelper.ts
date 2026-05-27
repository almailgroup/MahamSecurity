import fs from "fs";
import path from "path";
import { throwError } from "../handler/errorHandler";
import { StatusCodes } from "http-status-codes";

const UPLOADS_ROOT = path.join(process.cwd(), "uploads");

/**
 * Validates a relative upload path (e.g. profile/image_123.jpg). Does not check filesystem or S3.
 */
export function sanitizeRelativeUploadPath(
  relativePath: string,
  invalidPathKey = "guard.Invalid_profile_image_path"
): string {
  if (!relativePath || typeof relativePath !== "string") {
    throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
  }

  const normalized = path.normalize(relativePath.trim()).replace(/\\/g, "/");
  if (
    normalized.includes("..") ||
    path.isAbsolute(normalized) ||
    normalized.startsWith("/")
  ) {
    throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
  }

  return normalized;
}

/**
 * Resolves a relative upload path (e.g. profile/image_123.jpg) to an absolute file path.
 * Rejects path traversal and missing files (local storage only).
 */
export function resolveUploadImagePath(
  relativePath: string,
  invalidPathKey = "guard.Invalid_profile_image_path"
): string {
  const normalized = sanitizeRelativeUploadPath(relativePath, invalidPathKey);

  const absolutePath = path.join(UPLOADS_ROOT, normalized);
  const resolvedRoot = path.resolve(UPLOADS_ROOT);
  const resolvedFile = path.resolve(absolutePath);

  if (!resolvedFile.startsWith(resolvedRoot)) {
    throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
  }

  if (!fs.existsSync(resolvedFile)) {
    throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
  }

  return resolvedFile;
}

export function readUploadImageBytes(relativePath: string, invalidPathKey?: string): Buffer {
  const absolutePath = resolveUploadImagePath(relativePath, invalidPathKey);
  return fs.readFileSync(absolutePath);
}
