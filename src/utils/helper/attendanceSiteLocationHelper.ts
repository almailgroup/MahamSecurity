import { User } from "../../models/userModel";
import { calculateDistanceInKm } from "./distanceHelper";
import { AttendanceVerificationError } from "./attendanceVerificationTypes";

/** Guard must be within the scheduled company site geofence. */
export async function verifyAttendanceSiteLocation(
  latitude: number,
  longitude: number,
  siteId: string | undefined
): Promise<{ ok: true } | AttendanceVerificationError> {
  const site = siteId
    ? await User.findOne({ _id: siteId, isDeleted: 0 }).select("location allowedRadius").lean()
    : null;

  const siteCoordinates = site?.location?.coordinates;
  const siteAllowedRadius = site?.allowedRadius;
  if (
    !siteCoordinates ||
    !Array.isArray(siteCoordinates) ||
    siteCoordinates.length !== 2 ||
    siteAllowedRadius === null ||
    siteAllowedRadius === undefined
  ) {
    return { ok: false, messageKey: "attendance.Site_location_or_allowed_radius_not_configured" };
  }

  const siteLongitude = Number(siteCoordinates[0]);
  const siteLatitude = Number(siteCoordinates[1]);
  const distanceInKm = calculateDistanceInKm(
    Number(latitude),
    Number(longitude),
    siteLatitude,
    siteLongitude
  );
  if (distanceInKm > Number(siteAllowedRadius)) {
    return { ok: false, messageKey: "attendance.Not_in_site_location" };
  }

  return { ok: true };
}

/** @deprecated Use verifyAttendanceSiteLocation */
export const verifyCheckInSiteLocation = verifyAttendanceSiteLocation;
