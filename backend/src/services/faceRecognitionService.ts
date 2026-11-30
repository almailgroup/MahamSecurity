import {
  RekognitionClient,
  CompareFacesCommand,
  DetectFacesCommand,
} from "@aws-sdk/client-rekognition";
import { buildRekognitionImage } from "../utils/helper/rekognitionImageHelper";
import { throwError } from "../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { ENV } from "../utils/config/envConfig";

let rekognitionClient: RekognitionClient | null = null;

function getRekognitionClient(): RekognitionClient {
  if (rekognitionClient) {
    return rekognitionClient;
  }

  const region = ENV.AWS_REGION;
  const accessKeyId = ENV.AWS_ACCESS_KEY_ID;
  const secretAccessKey = ENV.AWS_SECRET_ACCESS_KEY;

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
  try {
    const raw = ENV.AWS_REKOGNITION_SIMILARITY_THRESHOLD;
    const parsed = raw ? Number(raw) : 80;
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      return 80;
    }
    return parsed;
  } catch (error) {
    console.error("AWS Rekognition Similarity Threshold Error:", error);
    throwError("error.Failed_to_process_image_for_face_detection", StatusCodes.INTERNAL_SERVER_ERROR);
  }

}

/**
 * Ensures the image contains at least one detectable face.
 */
async function assertFacePresent(
  image: ReturnType<typeof buildRekognitionImage>,
  noFaceKey = "guard.No_face_detected_in_profile_image",
  multipleFacesKey = "guard.Multiple_faces_detected_in_profile_image"
): Promise<void> {
  const client = getRekognitionClient();
  let response;
  try {
    response = await client.send(
      new DetectFacesCommand({
        Image: image,
        Attributes: ["DEFAULT"],
      })
    );
  } catch (error: any) {
    console.error("AWS Rekognition DetectFaces Error:", error);
    throwError("error.Failed_to_process_image_for_face_detection", StatusCodes.INTERNAL_SERVER_ERROR);
  }

  if (!response.FaceDetails || response.FaceDetails.length === 0) {
    throwError(noFaceKey, StatusCodes.BAD_REQUEST);
  }

  if (response.FaceDetails.length > 1) {
    throwError(multipleFacesKey, StatusCodes.BAD_REQUEST);
  }
}

/**
 * Validates reference image path and ensures a face is present (guard registration/update).
 */
async function validateReferenceFaceImage(relativePath: string): Promise<void> {
  const image = buildRekognitionImage(relativePath, "guard.Invalid_profile_image_path");
  await assertFacePresent(image, "guard.No_face_detected_in_profile_image", "guard.Multiple_faces_detected_in_profile_image");
}

/**
 * Peer verification submit: image must contain at least one human face.
 */
async function validatePeerVerificationHumanImage(relativePath: string): Promise<void> {
  const image = buildRekognitionImage(relativePath, "peer_verification.invalid_photo_path");
  const client = getRekognitionClient();
  let response;
  try {
    response = await client.send(
      new DetectFacesCommand({
        Image: image,
        Attributes: ["DEFAULT"],
      })
    );
  } catch (error: any) {
    console.error("AWS Rekognition DetectFaces Error:", error);
    throwError("error.Failed_to_process_image_for_face_detection", StatusCodes.INTERNAL_SERVER_ERROR);
  }

  if (!response.FaceDetails || response.FaceDetails.length === 0) {
    throwError("peer_verification.no_face_detected", StatusCodes.BAD_REQUEST);
  }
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
  await assertFacePresent(
    targetImage,
    "attendance.No_face_detected_in_check_in_image",
    "attendance.Multiple_faces_detected_in_check_in_image"
  );

  const client = getRekognitionClient();
  const threshold = getSimilarityThreshold();

  let response;
  try {
    response = await client.send(
      new CompareFacesCommand({
        SourceImage: sourceImage,
        TargetImage: targetImage,
        SimilarityThreshold: threshold,
      })
    );
  } catch (error: any) {
    console.error("AWS Rekognition CompareFaces Error:", error);
    throwError("error.Failed_to_compare_faces", StatusCodes.INTERNAL_SERVER_ERROR);
  }

  const bestMatch = response.FaceMatches?.[0];
  const similarity = bestMatch?.Similarity ?? 0;
  const matched = (response.FaceMatches?.length ?? 0) > 0;

  return { matched, similarity };
}

export default {
  validateReferenceFaceImage,
  validatePeerVerificationHumanImage,
  compareGuardFaceImages,
  getSimilarityThreshold,
};
