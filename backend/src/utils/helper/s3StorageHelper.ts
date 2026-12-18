import fs from "fs";
import path from "path";
import { S3Client, PutObjectCommand, DeleteObjectCommand, DeleteObjectsCommand, ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import md5 from "md5";
import { throwError } from "../handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { ENV } from "../config/envConfig";
import { sanitizeRelativeUploadPath } from "./imageFileHelper";

let s3Client: S3Client | null = null;

export function isS3StorageEnabled(): boolean {
  return Boolean(ENV.AWS_S3_BUCKET?.trim());
}

export function getS3Client(): S3Client {
  if (s3Client) {
    return s3Client;
  }

  const region = ENV.AWS_REGION;
  const accessKeyId = ENV.AWS_ACCESS_KEY_ID;
  const secretAccessKey = ENV.AWS_SECRET_ACCESS_KEY;

  if (!region || !accessKeyId || !secretAccessKey) {
    throwError("error.S3_storage_not_configured", StatusCodes.INTERNAL_SERVER_ERROR);
  }

  s3Client = new S3Client({
    region,
    credentials: { accessKeyId, secretAccessKey },
  });

  return s3Client;
}

/**
 * Builds the S3 object key stored in DB (e.g. profile/image.jpg → uploads/profile/image.jpg when prefix set).
 */
export function buildS3ObjectKey(relativePath: string): string {
  return relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
}

function parseHttpS3Url(
  urlString: string,
  invalidPathKey: string
): { bucket: string; key: string } {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
  }

  const host = parsed.hostname;
  const pathname = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));

  // bucket.s3.<region>.amazonaws.com/<key>
  const virtualHosted = host.match(/^(.+)\.s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com$/i);
  if (virtualHosted) {
    return { bucket: virtualHosted[1], key: pathname };
  }

  // s3.<region>.amazonaws.com/<bucket>/<key>
  const pathStyle = host.match(/^s3[.-][a-z0-9-]+\.amazonaws\.com$/i);
  if (pathStyle) {
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length < 2) {
      throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
    }
    const [bucket, ...rest] = segments;
    return { bucket, key: rest.join("/") };
  }

  const defaultBucket = ENV.AWS_S3_BUCKET?.trim();
  if (defaultBucket && pathname) {
    return { bucket: defaultBucket, key: pathname };
  }

  throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
}

function parseS3Uri(
  uri: string,
  invalidPathKey: string
): { bucket: string; key: string } {
  const match = uri.match(/^s3:\/\/([^/]+)\/(.+)$/i);
  if (!match) {
    throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
  }
  return { bucket: match[1], key: match[2] };
}

/**
 * Resolves a stored image reference (relative path or S3 URL) to bucket + key for Rekognition S3Object.
 */
export function resolveS3Location(
  storedPath: string,
  invalidPathKey = "guard.Invalid_profile_image_path"
): { bucket: string; key: string } {
  const trimmed = storedPath.trim();
  if (!trimmed) {
    throwError(invalidPathKey, StatusCodes.BAD_REQUEST);
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return parseHttpS3Url(trimmed, invalidPathKey);
  }

  if (trimmed.startsWith("s3://")) {
    return parseS3Uri(trimmed, invalidPathKey);
  }

  const bucket = ENV.AWS_S3_BUCKET?.trim();
  if (!bucket) {
    throwError("error.S3_storage_not_configured", StatusCodes.INTERNAL_SERVER_ERROR);
  }

  const relativeKey = sanitizeRelativeUploadPath(trimmed, invalidPathKey);
  return { bucket, key: buildS3ObjectKey(relativeKey) };
}

export function toRekognitionS3Object(
  storedPath: string,
  invalidPathKey?: string
): { Bucket: string; Name: string } {
  const { bucket, key } = resolveS3Location(storedPath, invalidPathKey);
  return { Bucket: bucket, Name: key };
}

/**
 * Returns the value that should be stored in DB for an uploaded image.
 * As per system design, we only store the relative path (e.g. profile/image.jpg).
 */
export function buildStoredImagePath(relativeStoredPath: string): string {
  return buildS3ObjectKey(relativeStoredPath);
}

/**
 * Uploads a local file to S3 (same key layout as buildS3ObjectKey).
 */
export async function uploadLocalFileToS3(
  localAbsolutePath: string,
  relativeStoredPath: string,
  contentType?: string
): Promise<void> {
  if (!isS3StorageEnabled()) {
    return;
  }

  const key = buildS3ObjectKey(relativeStoredPath);
  const bucket = ENV.AWS_S3_BUCKET!.trim();
  const body = fs.readFileSync(localAbsolutePath);

  await getS3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType || "application/octet-stream",
    })
  );
}

export async function getUploadSignedUrlHelper(params: {
  fileType: string;
  fileSize: number;
  fileName: string;
  folderName?: string;
  privateBucket?: boolean;
}) {
  try {
    const { fileType, fileName, folderName } = params;
    const date = Date.now();
    const fileExt = (fileName ?? "").split('.').pop()?.toLowerCase() || "";
    const folder = folderName || "images";
    const fileKey = fileName
      ? `${folder}/${date}_${md5(fileName)}.${fileExt}`
      : `${folder}/${date}`;

    const bucket = ENV.AWS_S3_BUCKET;

    const putObjectCommand = new PutObjectCommand({
      Bucket: bucket,
      Key: fileKey,
      ContentType: fileType,
    });

    const url = await getSignedUrl(getS3Client(), putObjectCommand, { expiresIn: 60 });
    return { url, fileKey };
  } catch (error) {
    console.error("[getUploadSignedUrlHelper] Error:", error);
    throw error;
  }
}


const HLS_BUNDLE_KEY = /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+\/index\.m3u8$/;

export async function deleteImageS3BucketHelper(params: { fileKey: string; privateBucket?: boolean }) {
  try {
    const { fileKey, privateBucket } = params;
    // A video bundle is "<folder>/<bundle>/index.m3u8"; deleting it removes the bundle's folder.
    // Anything else ending in .m3u8 (such as "profile/index.m3u8", which would empty the whole
    // profile folder) is treated as a single file.
    const isM3U8 = HLS_BUNDLE_KEY.test(fileKey);
    const bucket = ENV.AWS_S3_BUCKET;

    if (isM3U8) {
      const listCommand = new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: `${fileKey.replace("/index.m3u8", "")}/`,
      });
      const { Contents } = await getS3Client().send(listCommand);
      if (!Contents || Contents.length === 0) {
        return true;
      }
      const deleteParams = {
        Bucket: bucket,
        Delete: { Objects: Contents.map(obj => ({ Key: obj.Key! })) },
      };
      await getS3Client().send(new DeleteObjectsCommand(deleteParams));
      return true;
    } else {
      const deleteParams = {
        Bucket: bucket,
        Key: fileKey,
      };
      await getS3Client().send(new DeleteObjectCommand(deleteParams));
      return true;
    }
  } catch (error) {
    console.error("[deleteImageS3BucketHelper] Error:", error);
    throw error;
  }
}

