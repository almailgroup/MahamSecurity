import {
  RekognitionClient,
  CompareFacesCommand,
  DetectFacesCommand,
} from "@aws-sdk/client-rekognition";
import { buildRekognitionImage } from "../utils/helper/rekognitionImageHelper";
import { throwError } from "../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";

let rekognitionClient: RekognitionClient | null = null;

function getRekognitionClient(): RekognitionClient {
  if (rekognitionClient) {
    return rekognitionClient;
  }

  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!region || !accessKeyId || !secretAccessKey) {
    throwError("error.Face_recognition_not_configured", StatusCodes.INTERNAL_SERVER_ERROR);
  }

  rekognitionClient = new RekognitionClient({
    region,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return rekognitionClient;
}

function getSimilarityThreshold(): number {
  const raw = process.env.AWS_REKOGNITION_SIMILARITY_THRESHOLD;
  const parsed = raw ? Number(raw) : 80;
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    return 80;
  }
  return parsed;
}

/**
 * Ensures the image contains at least one detectable face.
 */
async function assertFacePresent(
  image: ReturnType<typeof buildRekognitionImage>,
  noFaceKey = "guard.No_face_detected_in_profile_image"
): Promise<void> {
  const client = getRekognitionClient();
  const response = await client.send(
    new DetectFacesCommand({
      Image: image,
      Attributes: ["DEFAULT"],
    })
  );

  if (!response.FaceDetails?.length) {
    throwError(noFaceKey, StatusCodes.BAD_REQUEST);
  }
}

/**
 * Validates reference image path and ensures a face is present (guard registration/update).
 */
async function validateReferenceFaceImage(relativePath: string): Promise<void> {
  const image = buildRekognitionImage(relativePath, "guard.Invalid_profile_image_path");
  await assertFacePresent(image, "guard.No_face_detected_in_profile_image");
}

/**
 * Compares check-in selfie with the guard's stored profile (reference) image.
 */
async function compareGuardFaceImages(
  referenceRelativePath: string,
  probeRelativePath: string
): Promise<{ matched: boolean; similarity: number }> {
  const sourceImage = buildRekognitionImage(
    referenceRelativePath,
    "guard.Invalid_profile_image_path"
  );
  const targetImage = buildRekognitionImage(
    probeRelativePath,
    "attendance.Invalid_check_in_image_path"
  );

  await assertFacePresent(targetImage, "attendance.No_face_detected_in_check_in_image");

  const client = getRekognitionClient();
  const threshold = getSimilarityThreshold();

  const response = await client.send(
    new CompareFacesCommand({
      SourceImage: sourceImage,
      TargetImage: targetImage,
      SimilarityThreshold: threshold,
    })
  );

  const bestMatch = response.FaceMatches?.[0];
  const similarity = bestMatch?.Similarity ?? 0;
  const matched = (response.FaceMatches?.length ?? 0) > 0;

  return { matched, similarity };
}

export default {
  validateReferenceFaceImage,
  compareGuardFaceImages,
  getSimilarityThreshold,
};
