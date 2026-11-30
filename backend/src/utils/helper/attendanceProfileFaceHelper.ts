import moment from "moment-timezone";
import { User } from "../../models/userModel";
import { UserType } from "../enum";
import faceRecognitionService from "../../services/faceRecognitionService";
import { resolveAttendanceZone } from "./attendanceDateHelper";
import { AttendanceVerificationError, SelfieVerificationPayload } from "./attendanceVerificationTypes";

/** Store the punch image without comparing it to the profile photo. */
export function recordAttendanceSelfieWithoutFaceMatch(
  selfieImage: string,
  latitude: number,
  longitude: number,
  companyTz: string
): SelfieVerificationPayload {
  const zone = resolveAttendanceZone(companyTz);
  const capturedAtUtc = moment.tz(moment.utc().valueOf(), zone).utc().toDate();
  return {
    imageUrl: String(selfieImage).trim(),
    latitude: Number(latitude),
    longitude: Number(longitude),
    capturedAt: capturedAtUtc,
  };
}

/** Profile image + face match against attendance selfie (check-in or check-out). */
export async function verifyAttendanceProfileFace(
  userId: string,
  selfieImage: string,
  latitude: number,
  longitude: number,
  companyTz: string,
  profileRequiredMessageKey = "attendance.Profile_image_required_before_checkin"
): Promise<{ ok: true; selfie: SelfieVerificationPayload } | AttendanceVerificationError> {
  const punchUser = await User.findOne({
    _id: userId,
    userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
    isDeleted: 0,
  })
    .select("profileImage")
    .lean();
  if (!punchUser?.profileImage || !String(punchUser.profileImage).trim()) {
    return { ok: false, messageKey: profileRequiredMessageKey };
  }

  const faceMatch = await faceRecognitionService.compareGuardFaceImages(
    String(punchUser.profileImage).trim(),
    selfieImage
  );
  if (!faceMatch.matched) {
    return { ok: false, messageKey: "attendance.Face_verification_failed" };
  }

  const zone = resolveAttendanceZone(companyTz);
  const capturedAtUtc = moment.tz(moment.utc().valueOf(), zone).utc().toDate();

  return {
    ok: true,
    selfie: {
      imageUrl: String(selfieImage).trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      capturedAt: capturedAtUtc,
    },
  };
}

/** @deprecated Use verifyAttendanceProfileFace */
export function verifyCheckInProfileFace(
  userId: string,
  checkInImage: string,
  latitude: number,
  longitude: number,
  companyTz: string
) {
  return verifyAttendanceProfileFace(userId, checkInImage, latitude, longitude, companyTz);
}
