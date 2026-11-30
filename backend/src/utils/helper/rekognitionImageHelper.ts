import type { Image } from "@aws-sdk/client-rekognition";
import { readUploadImageBytes } from "./imageFileHelper";
import { isS3StorageEnabled, toRekognitionS3Object } from "./s3StorageHelper";

/**
 * Builds Rekognition Image input: S3Object in production (when AWS_S3_BUCKET is set), Bytes locally.
 */
export function buildRekognitionImage(
  storedPath: string,
  invalidPathKey = "guard.Invalid_profile_image_path"
): Image {
  if (isS3StorageEnabled()) {
    return { S3Object: toRekognitionS3Object(storedPath, invalidPathKey) };
  }

  return { Bytes: readUploadImageBytes(storedPath, invalidPathKey) };
}
