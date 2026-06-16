import { Request, Response } from "express";
import { Attendance } from "../../models/attendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { Types, PipelineStage } from "mongoose";
import mongoose from "mongoose";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  UserType,
} from "../../utils/enum";
import { User } from "../../models/userModel";
import moment from "moment-timezone";
import {
  calculateDailyAttendanceHours,
  updateDailyAttendanceForCheckIn,
  updateDailyAttendanceForCheckOut,
  updateDailyAttendanceMinutesOnDelete,
} from "../../utils/helper/dailyAttendanceHelper";
import { Country, countryModelDoc } from "../../models/countriesModel";
import { State, stateModelDoc } from "../../models/statesModel";
import { City, cityModelDoc } from "../../models/citiesModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import newPayrollController from "../../controllers/payroll/newPayrollController";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import { calculateDistanceInKm } from "../../utils/helper/distanceHelper";
import { verifyAttendanceSiteLocation, resolveAttendanceCoordinates } from "../../utils/helper/attendanceSiteLocationHelper";
import { verifyAttendanceProfileFace } from "../../utils/helper/attendanceProfileFaceHelper";
import {
  getCompanyGraceSettings,
  getCheckInWindowViolation,
  getScheduledShiftWindow,
  isEarlyCheckOut,
  isLateCheckIn,
  minutesEarlyFromShiftEnd,
  minutesLateFromShiftStart,
} from "../../utils/helper/attendanceGraceHelper";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { sendAttendanceApprovalRequestNotifications } from "../../utils/helper/notificationHelper";
import QRCodeService from "../../services/qrCodeService";
import {
  loadManualShiftContext,
  parseManualDateTimeInZone,
  resolveManualCheckOutDateTime,
  syncManualAttendanceApprovalRequests,
  validateManualCheckInAgainstShift,
} from "../../utils/helper/manualAttendanceHelper";
import { isAttendanceSessionCountable } from "../../utils/helper/attendanceApprovalStatusHelper";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import {
  buildAttendanceCheckInLockKey,
  buildAttendanceCheckOutLockKey,
  buildManualAttendanceCreateLockKey,
  buildManualAttendanceUpdateLockKey,
} from "../../utils/helper/attendanceRedisLockHelper";

/**
 * POST /attendance/check-in (Guard)
 *
 * Required body: schedulingId, checkInImage, coordinates [longitude, latitude]
 * Optional: qrKey, deviceInfo, address fields
 *
 * Verification order (all must pass before attendance is created):
 * 1. QR key — decode, verify in DB, match scheduling site (when qrKey sent)
 * 2. Active scheduling for guard on current UTC day
 * 3. Site geofence — guard coordinates within site allowedRadius
 * 4. Profile face — guard profile image exists; checkInImage matches profile (Rekognition)
 * 5. Check-in window — from (shift start − early allowance) through shift end
 * 6. Late check-in or mid-shift re-check-in → approval required
 * 7. No duplicate open check-in for same scheduling today (company timezone)
 *
 * Persists: attendance with checkIn, checkInLocation, selfieVerifications
 */
const checkIn = async (req: Request, res: Response) => {
  const userId = req.user._id.toString();
  const lock = await acquireLock(buildAttendanceCheckInLockKey(userId));
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const {
      schedulingId,
      qrKey,
      deviceInfo,
      address,
      city,
      state,
      country,
      street,
      zipcode,
      coordinates,
      checkInImage,
    } = req.body;
    const ipAddress = req.ip.split(":").pop();

    const resolvedLocation = resolveAttendanceCoordinates({ coordinates });
    if (resolvedLocation.ok === false) {
      return prepareErrorResponse(req, res, resolvedLocation.messageKey, StatusCodes.BAD_REQUEST);
    }
    const {
      latitude: guardLatitude,
      longitude: guardLongitude,
      coordinates: guardCoordinates,
    } = resolvedLocation.coords;

    // ── QR Key validation (only when qrKey is provided) ───────────────────
    let qrSiteId: string | null = null;
    if (qrKey) {
      const decodedSiteId = QRCodeService.decodeSiteIdFromQRKey(qrKey);
      if (!decodedSiteId) {
        return prepareErrorResponse(req, res, "qr.Invalid_or_tampered_qr_code", StatusCodes.BAD_REQUEST);
      }

      const verification = await QRCodeService.verifyKey(qrKey);
      if (!verification.valid) {
        return prepareErrorResponse(req, res, "qr.Invalid_or_tampered_qr_code", StatusCodes.BAD_REQUEST);
      }

      if (decodedSiteId !== verification.siteId) {
        return prepareErrorResponse(req, res, "qr.Invalid_or_tampered_qr_code", StatusCodes.BAD_REQUEST);
      }

      qrSiteId = verification.siteId!;
    }

    // ── Active scheduling for today ───────────────────────────────────────
    const nowUtc = moment.utc();
    const utcDayStart = nowUtc.clone().startOf("day").toDate();
    const utcDayEnd = nowUtc.clone().endOf("day").toDate();

    const scheduling = await Scheduling.findOne({
      _id: schedulingId,
      guardId: userId,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: utcDayEnd },
      toDate: { $gte: utcDayStart },
    });

    if (!scheduling) {
      return prepareErrorResponse(req, res, "attendance.No_active_scheduling", StatusCodes.BAD_REQUEST);
    }

    if (qrSiteId && scheduling.siteId?.toString() !== qrSiteId) {
      return prepareErrorResponse(
        req, res,
        "qr.Qr_site_does_not_match_schedule",
        StatusCodes.BAD_REQUEST
      );
    }

    const companyTz = await getCompanyAttendanceTimezone(scheduling.companyId.toString());
    const siteId = scheduling.siteId ? String(scheduling.siteId) : undefined;
    const zone = resolveAttendanceZone(companyTz);
    const startOfDay = moment.tz(nowUtc.valueOf(), zone).startOf("day").toDate();
    const endOfDay = moment.tz(nowUtc.valueOf(), zone).endOf("day").toDate();

    const shiftWindow = await getScheduledShiftWindow(String(scheduling.shiftId), companyTz, nowUtc);
    if (!shiftWindow) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Shift_times_not_configured",
        StatusCodes.BAD_REQUEST
      );
    }

    const graceSettings = await getCompanyGraceSettings(scheduling.companyId.toString());
    const checkInTime = nowUtc.toDate();
    const checkInWindowViolation = getCheckInWindowViolation(
      checkInTime,
      shiftWindow,
      graceSettings.earlyCheckInTime
    );
    if (checkInWindowViolation === "before_early_allowance") {
      return prepareErrorResponse(req, res, "attendance.Check_in_before_early_allowance", StatusCodes.BAD_REQUEST);
    }
    if (checkInWindowViolation === "after_end") {
      return prepareErrorResponse(req, res, "attendance.Check_in_after_shift_end", StatusCodes.BAD_REQUEST);
    }

    // ── Block duplicate open check-in for same scheduling today ─────────────
    const existingOpenAttendance = await Attendance.findOne({
      schedulingId,
      userId,
      checkOut: null,
      autoCheckedOut: false,
      isDeleted: 0,
    }).sort({ checkIn: -1 });

    const isOpenAttendanceForToday =
      !!existingOpenAttendance &&
      moment.tz(existingOpenAttendance.checkIn, zone).isSame(moment.tz(nowUtc.valueOf(), zone), "day");

    if (isOpenAttendanceForToday) {
      return prepareErrorResponse(req, res, "attendance.Already_checked_in", StatusCodes.BAD_REQUEST);
    }

    // ── Site geofence (before face API) ─────────────────────────────────────
    const locationVerification = await verifyAttendanceSiteLocation(
      guardLatitude,
      guardLongitude,
      siteId
    );
    if (locationVerification.ok === false) {
      return prepareErrorResponse(req, res, locationVerification.messageKey, StatusCodes.BAD_REQUEST);
    }

    // ── Profile + face match on check-in selfie ─────────────────────────────
    const profileVerification = await verifyAttendanceProfileFace(
      userId,
      checkInImage,
      guardLatitude,
      guardLongitude,
      companyTz
    );
    if (profileVerification.ok === false) {
      return prepareErrorResponse(req, res, profileVerification.messageKey, StatusCodes.BAD_REQUEST);
    }
    const { selfie: verifiedSelfie } = profileVerification;

    const findCountry = await Country.findOne({
      name: { $regex: new RegExp(`^${country}$`, "i") },
    });
    const findState = await State.findOne({
      countryId: findCountry?._id,
      name: { $regex: new RegExp(`^${state}$`, "i") },
    });
    const findCity = await City.findOne({
      stateId: findState?._id,
      name: { $regex: new RegExp(`^${city}$`, "i") },
    });

    const isLate = isLateCheckIn(checkInTime, shiftWindow.shiftStart, graceSettings.lateCheckInTime);

    const hasCompletedSessionToday = await Attendance.exists({
      schedulingId,
      userId,
      isDeleted: 0,
      checkOut: { $ne: null },
      checkIn: { $gte: startOfDay, $lte: endOfDay },
    });

    const isMidShiftReCheckIn = !!hasCompletedSessionToday;
    const requiresCheckInApproval = isLate || isMidShiftReCheckIn;

    const attendance = new Attendance({
      userId: userId,
      schedulingId: schedulingId,
      checkIn: checkInTime,
      ipAddress,
      deviceInfo,
      selfieVerifications: verifiedSelfie,
      checkInApprovalStatus: requiresCheckInApproval ? AttendanceApprovalStatus.PENDING : null,
      ...(qrSiteId && {
        checkInMethod: "qr",
        siteId: qrSiteId,
      }),
      checkInLocation: {
        address: {
          fullAddress: address,
          country,
          state,
          city,
          street,
          zipCode: zipcode,
        },
        countryId: findCountry ? findCountry?._id : null,
        stateId: findState ? findState?._id : null,
        cityId: findCity ? findCity?._id : null,
        location: {
          type: "Point",
          coordinates: guardCoordinates,
        },
      },
      isDeleted: 0,
    });

    await attendance.save();

    await updateDailyAttendanceForCheckIn(
      userId,
      schedulingId,
      String(scheduling.companyId),
      attendance._id,
      startOfDay,
      endOfDay
    );

    if (requiresCheckInApproval) {
      await AttendanceApproval.create({
        attendanceId: attendance._id,
        guardId: userId,
        companyId: scheduling.companyId,
        siteId: scheduling.siteId,
        schedulingId: scheduling._id,
        type: AttendanceApprovalType.LATE_CHECK_IN,
        status: AttendanceApprovalStatus.PENDING,
        isManualEntry: false,
        scheduledTime: shiftWindow.shiftStart,
        actualTime: checkInTime,
        graceMinutes: graceSettings.lateCheckInTime,
        minutesDeviation: minutesLateFromShiftStart(checkInTime, shiftWindow.shiftStart),
      });

      await sendAttendanceApprovalRequestNotifications({
        guardId: userId,
        siteId: String(scheduling.siteId),
        companyId: String(scheduling.companyId),
        senderId: userId,
        attendanceId: attendance._id,
        schedulingId: scheduling._id,
        approvalType: AttendanceApprovalType.LATE_CHECK_IN,
      });

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Check_in_pending_approval",
        attendance
      );
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Check_in_successful",
      attendance
    );
  } catch (error: any) {
    console.error("Check-in error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(lock);
  }
};

/**
 * POST /attendance/check-out (Guard)
 *
 * Required body: attendanceId, checkOutImage, coordinates [longitude, latitude]
 * Optional: qrKey, deviceInfo, address fields
 *
 * Verification order (all must pass before check-out is saved):
 * 1. QR key — decode, verify in DB, match scheduling site (when qrKey sent)
 * 2. Open attendance for guard (no checkOut, not auto-checked-out)
 * 3. Scheduling linked to attendance
 * 4. Shift window — check-out not before shift start; after shift end is allowed
 * 5. Site geofence — guard coordinates within site allowedRadius
 * 6. Profile face — profile image exists; checkOutImage matches profile (Rekognition)
 *
 * Persists: checkOut time, checkOutLocation, checkOutSelfieVerifications; updates daily attendance + payroll
 */
const checkOut = async (req: Request, res: Response) => {
  const userId = req.user._id.toString();
  const lock = await acquireLock(buildAttendanceCheckOutLockKey(userId));
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const {
      attendanceId,
      qrKey,
      deviceInfo,
      address,
      city,
      state,
      country,
      street,
      zipcode,
      coordinates,
      checkOutImage,
    } = req.body;
    const ipAddress = req.ip.split(":").pop();

    const resolvedLocation = resolveAttendanceCoordinates({ coordinates });
    if (resolvedLocation.ok === false) {
      return prepareErrorResponse(req, res, resolvedLocation.messageKey, StatusCodes.BAD_REQUEST);
    }
    const {
      latitude: guardLatitude,
      longitude: guardLongitude,
      coordinates: guardCoordinates,
    } = resolvedLocation.coords;

    // ── QR key validation (optional) ────────────────────────────────────────
    let qrSiteId: string | null = null;
    if (qrKey) {
      const decodedSiteId = QRCodeService.decodeSiteIdFromQRKey(qrKey);
      if (!decodedSiteId) {
        return prepareErrorResponse(req, res, "qr.Invalid_or_tampered_qr_code", StatusCodes.BAD_REQUEST);
      }

      const verification = await QRCodeService.verifyKey(qrKey);
      if (!verification.valid) {
        return prepareErrorResponse(req, res, "qr.Invalid_or_tampered_qr_code", StatusCodes.BAD_REQUEST);
      }

      if (decodedSiteId !== verification.siteId) {
        return prepareErrorResponse(req, res, "qr.Invalid_or_tampered_qr_code", StatusCodes.BAD_REQUEST);
      }

      qrSiteId = verification.siteId!;
    }

    // ── Open attendance session ─────────────────────────────────────────────
    const attendance = await Attendance.findOne({
      _id: attendanceId,
      userId: userId,
      autoCheckedOut: false,
      checkOut: null,
      isDeleted: 0,
    });

    if (!attendance) {
      return await prepareErrorResponse(
        req,
        res,
        "attendance.No_active_check_in",
        StatusCodes.NOT_FOUND
      );
    }

    const scheduling = await Scheduling.findOne({ _id: attendance.schedulingId, isDeleted: 0 });
    if (!scheduling) {
      return prepareErrorResponse(req, res, "attendance.No_active_scheduling", StatusCodes.BAD_REQUEST);
    }

    if (qrSiteId && scheduling.siteId?.toString() !== qrSiteId) {
      return prepareErrorResponse(
        req, res,
        "qr.Qr_site_does_not_match_schedule",
        StatusCodes.BAD_REQUEST
      );
    }

    const companyTz = await getCompanyAttendanceTimezone(scheduling.companyId.toString());
    const siteId = scheduling.siteId ? String(scheduling.siteId) : undefined;
    const nowUtc = moment.utc();
    const zone = resolveAttendanceZone(companyTz);
    const checkInMoment = moment.utc(attendance.checkIn);
    const startOfDay = moment.tz(checkInMoment.valueOf(), zone).startOf("day").toDate();
    const endOfDay = moment.tz(checkInMoment.valueOf(), zone).endOf("day").toDate();

    await updateDailyAttendanceForCheckIn(
      userId,
      attendance.schedulingId.toString(),
      String(scheduling.companyId),
      attendance._id,
      startOfDay,
      endOfDay
    );

    let checkOutTime = nowUtc.toDate();
    if (checkOutTime < attendance.checkIn) {
      checkOutTime = moment(checkOutTime).add(1, "day").toDate();
    }
    const shiftWindow = await getScheduledShiftWindow(
      String(scheduling.shiftId),
      companyTz,
      checkInMoment
    );
    if (!shiftWindow) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Shift_times_not_configured",
        StatusCodes.BAD_REQUEST
      );
    }

    // Allow check-out once checked in (including before shift start); early check-out approval handled below.

    // ── Site geofence (before face API) ─────────────────────────────────────
    const locationVerification = await verifyAttendanceSiteLocation(
      guardLatitude,
      guardLongitude,
      siteId
    );
     if (locationVerification.ok === false) {
      return prepareErrorResponse(req, res, locationVerification.messageKey, StatusCodes.BAD_REQUEST);
    }

    // ── Profile + face match on check-out selfie ────────────────────────────
    const profileVerification = await verifyAttendanceProfileFace(
      userId,
      checkOutImage,
      guardLatitude,
      guardLongitude,
      companyTz,
      "attendance.Profile_image_required_before_checkout"
    );
    if (profileVerification.ok === false) {
      return prepareErrorResponse(req, res, profileVerification.messageKey, StatusCodes.BAD_REQUEST);
    }
    const { selfie: verifiedCheckOutSelfie } = profileVerification;

    const graceSettings = await getCompanyGraceSettings(scheduling.companyId.toString());
    // Early check-out approval applies only when the schedule has active shift start/end times.
    const isEarly = shiftWindow
      ? isEarlyCheckOut(checkOutTime, shiftWindow.shiftEnd, graceSettings.earlyCheckOutTime)
      : false;

    const findCountry: countryModelDoc = await Country.findOne({
      name: { $regex: new RegExp(`^${country}$`, "i") },
    });
    const findState: stateModelDoc = await State.findOne({
      countryId: findCountry?._id,
      name: { $regex: new RegExp(`^${state}$`, "i") },
    });
    const findCity: cityModelDoc = await City.findOne({
      stateId: findState?._id,
      name: { $regex: new RegExp(`^${city}$`, "i") },
    });

    attendance.checkOut = checkOutTime;
    attendance.ipAddress = ipAddress || attendance.ipAddress;
    attendance.deviceInfo = deviceInfo || attendance.deviceInfo;
    attendance.checkOutSelfieVerifications = verifiedCheckOutSelfie;
    attendance.checkOutLocation = {
      address: {
        fullAddress: address,
        country,
        state,
        city,
        street,
        zipCode: zipcode,
      },
      countryId: findCountry ? findCountry._id : null,
      stateId: findState ? findState._id : null,
      cityId: findCity ? findCity._id : null,
      location: {
        type: "Point",
        coordinates: guardCoordinates,
      },
    };

    if (isEarly) {
      attendance.checkOutApprovalStatus = AttendanceApprovalStatus.PENDING;
      await attendance.save();

      await updateDailyAttendanceForCheckOut(attendanceId, startOfDay, endOfDay);

      await AttendanceApproval.create({
        attendanceId: attendance._id,
        guardId: userId,
        companyId: scheduling.companyId,
        siteId: scheduling.siteId,
        schedulingId: scheduling._id,
        type: AttendanceApprovalType.EARLY_CHECK_OUT,
        status: AttendanceApprovalStatus.PENDING,
        isManualEntry: false,
        scheduledTime: shiftWindow.shiftEnd,
        actualTime: checkOutTime,
        graceMinutes: graceSettings.earlyCheckOutTime,
        minutesDeviation: minutesEarlyFromShiftEnd(checkOutTime, shiftWindow.shiftEnd),
      });

      await sendAttendanceApprovalRequestNotifications({
        guardId: userId,
        siteId: String(scheduling.siteId),
        companyId: String(scheduling.companyId),
        senderId: userId,
        attendanceId: attendance._id,
        schedulingId: scheduling._id,
        approvalType: AttendanceApprovalType.EARLY_CHECK_OUT,
      });

      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Check_out_pending_approval",
        attendance
      );
    }

    await attendance.save();

    await updateDailyAttendanceForCheckOut(attendanceId, startOfDay, endOfDay);
    await newPayrollController.updateSalaryForAttendance(attendance);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Check_out_successful",
      attendance
    );
  } catch (error: any) {
    console.error("Check-out error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(lock);
  }
};

// Upload selfie verification for active attendance
const uploadSelfieVerification = async (req: Request, res: Response) => {
  try {
    const { attendanceId, selfieImage, latitude, longitude } = req.body;
    const userId = req.user._id.toString();

    const attendance = await Attendance.findOne({
      _id: attendanceId,
      userId,
      isDeleted: 0,
      autoCheckedOut: false,
      checkOut: null,
    });

    if (!attendance) {
      return await prepareErrorResponse(
        req,
        res,
        "attendance.No_active_check_in",
        StatusCodes.NOT_FOUND
      );
    }

    const scheduling = await Scheduling.findOne({ _id: attendance.schedulingId }).select("companyId siteId");
    const site = scheduling?.siteId
      ? await User.findOne({ _id: scheduling.siteId, isDeleted: 0 })
          .select("location allowedRadius")
          .lean()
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
      return await prepareErrorResponse(
        req,
        res,
        "attendance.Site_location_or_allowed_radius_not_configured",
        StatusCodes.BAD_REQUEST
      );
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
      return await prepareErrorResponse(
        req,
        res,
        "attendance.Not_in_site_location",
        StatusCodes.BAD_REQUEST
      );
    }

    const companyTz = scheduling
      ? await getCompanyAttendanceTimezone(scheduling.companyId.toString())
      : "UTC";
    const zone = resolveAttendanceZone(companyTz);
    const nowUtc = moment.utc();
    const capturedAtUtc = moment.tz(nowUtc.valueOf(), zone).utc().toDate();

    const imageUrl = String(selfieImage).trim();

    attendance.selfieVerifications = {
      imageUrl,
      latitude,
      longitude,
      capturedAt: capturedAtUtc,
    } as any;

    await attendance.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Selfie_verification_uploaded",
      {
        attendanceId: attendance._id,
        latestSelfie: attendance.selfieVerifications,
      }
    );
  } catch (error: any) {
    console.error("Upload selfie verification error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Manual attendance update (check-in/check-out) — shift/grace validation; skips location & profile
const manualAttendance = async (req: Request, res: Response) => {
  const { attendanceId } = req.body;
  const lock = await acquireLock(buildManualAttendanceUpdateLockKey(String(attendanceId ?? "")));
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const {
      type, // 1 for check-in, 2 for check-out
      time, // check-in or check-out time
      date, // date for check-in/check-out
    } = req.body;
    const companyId: any = await getCompanyId(req);
    const ipAddress = req.ip.split(":").pop();
    const userId: any = req.user._id.toString();
    const actorUserType = (req.user as { userType: UserType }).userType;

    const attendance = await Attendance.findOne({
      _id: attendanceId,
      isDeleted: 0,
    });

    if (!attendance) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Record_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    const now = moment.utc();
    const companyTz = await getCompanyAttendanceTimezone(companyId.toString());
    const zone = resolveAttendanceZone(companyTz);

    const guard = await User.findOne({
      _id: attendance.userId,
      companyId,
      userType: UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      return prepareErrorResponse(
        req,
        res,
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    const baseDateStr = date
      ? moment(date).format("YYYY-MM-DD")
      : moment.tz(attendance.checkIn, zone).format("YYYY-MM-DD");
    const referenceMoment = moment.tz(baseDateStr, zone);
    const startOfDay = referenceMoment.clone().startOf("day").toDate();
    const endOfDay = referenceMoment.clone().endOf("day").toDate();

    const scheduling = await Scheduling.findOne({
      _id: attendance.schedulingId,
      guardId: attendance.userId,
      fromDate: { $lte: endOfDay },
      toDate: { $gte: startOfDay },
    });

    if (!scheduling) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.No_active_scheduling",
        StatusCodes.BAD_REQUEST
      );
    }

    if (date && moment(date).isAfter(now)) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Scheduling_not_update",
        StatusCodes.BAD_REQUEST
      );
    }

    const shiftContext = await loadManualShiftContext({
      shiftId: String(scheduling.shiftId),
      companyId: String(companyId),
      companyTz,
      referenceMoment,
    });

    if (shiftContext.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        shiftContext.messageKey,
        shiftContext.statusCode
      );
    }

    const { shiftWindow, graceSettings } = shiftContext;

    if (type === 1) {
      const checkInTime = time
        ? parseManualDateTimeInZone(baseDateStr, time, zone)
        : moment.utc().toDate();

      const checkInValidation = validateManualCheckInAgainstShift({
        checkInTime,
        shiftWindow,
        graceSettings,
      });
      if (checkInValidation.ok === false) {
        return prepareErrorResponse(
          req,
          res,
          checkInValidation.messageKey,
          StatusCodes.BAD_REQUEST
        );
      }

      if (attendance.checkOut && checkInTime >= attendance.checkOut) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Check_in_time_must_be_before_check_out",
          StatusCodes.BAD_REQUEST
        );
      }

      const { hasConflict } = await checkAttendanceTimeConflict(
        attendance.userId.toString(),
        checkInTime,
        attendance.checkOut ?? undefined,
        attendance._id
      );
      if (hasConflict) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Time_conflict_exists",
          StatusCodes.BAD_REQUEST
        );
      }

      const dailyAttendance = await DailyAttendance.findOne({
        guardId: attendance.userId,
        companyId,
        date: { $gte: startOfDay, $lte: endOfDay },
        isDeleted: 0,
      });

      if (dailyAttendance && attendance.checkOut) {
        const data = await calculateDailyAttendanceHours(
          dailyAttendance,
          checkInTime,
          attendance.checkOut,
          attendance._id
        );
        if (!data) {
          return prepareErrorResponse(
            req,
            res,
            "attendance.Total_attendance_duration_cannot_exceed_24_hours",
            StatusCodes.BAD_REQUEST
          );
        }
      }

      const approvalSync = await syncManualAttendanceApprovalRequests({
        attendanceId: attendance._id,
        guardId: String(attendance.userId),
        companyId: String(companyId),
        siteId: String(scheduling.siteId),
        schedulingId: String(scheduling._id),
        actorId: userId,
        actorUserType,
        checkInTime,
        checkOutTime: attendance.checkOut,
        shiftWindow,
        graceSettings,
        queueCheckIn: true,
        queueCheckOut: false,
      });

      attendance.checkIn = checkInTime;
      attendance.ipAddress = ipAddress || attendance.ipAddress;
      attendance.manualCheckIn = true;
      attendance.manualCheckInBy = userId;
      attendance.autoCheckedOut = false;
      attendance.checkInApprovalStatus = approvalSync.checkInApprovalStatus;
      if (approvalSync.checkOutApprovalStatus != null) {
        attendance.checkOutApprovalStatus = approvalSync.checkOutApprovalStatus;
      }

      await attendance.save();

      await updateDailyAttendanceForCheckIn(
        guard._id.toString(),
        attendance.schedulingId.toString(),
        companyId,
        attendance._id.toString(),
        startOfDay,
        endOfDay
      );

      if (isAttendanceSessionCountable(attendance)) {
        await newPayrollController.updateSalaryForAttendance(attendance);
      }

      const responseData = {
        attendance,
        approvalRequests: approvalSync.approvalRequests,
        requiresApproval: approvalSync.requiresApproval,
      };

      if (approvalSync.requiresApproval) {
        return prepareSuccessResponse(
          StatusCodes.OK,
          req,
          res,
          "attendance.Manual_attendance_pending_approval",
          responseData
        );
      }

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_check_in_successful",
        responseData
      );
    }

    if (type === 2) {
      let checkOutTime = time
        ? parseManualDateTimeInZone(baseDateStr, time, zone)
        : moment.utc().toDate();

      if (checkOutTime <= attendance.checkIn) {
        checkOutTime = moment(checkOutTime).add(1, "day").toDate();
      }

      if (checkOutTime <= attendance.checkIn) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Check_out_time_must_be_after_check_in",
          StatusCodes.BAD_REQUEST
        );
      }

      const { hasConflict } = await checkAttendanceTimeConflict(
        attendance.userId.toString(),
        attendance.checkIn,
        checkOutTime,
        attendance._id
      );
      if (hasConflict) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Time_conflict_exists",
          StatusCodes.BAD_REQUEST
        );
      }

      const dailyAttendance = await DailyAttendance.findOne({
        guardId: attendance.userId,
        companyId,
        date: { $gte: startOfDay, $lte: endOfDay },
        isDeleted: 0,
      });

      if (dailyAttendance) {
        const data = await calculateDailyAttendanceHours(
          dailyAttendance,
          attendance.checkIn,
          checkOutTime,
          attendance._id
        );
        if (!data) {
          return prepareErrorResponse(
            req,
            res,
            "attendance.Total_attendance_duration_cannot_exceed_24_hours",
            StatusCodes.BAD_REQUEST
          );
        }
      }

      const approvalSync = await syncManualAttendanceApprovalRequests({
        attendanceId: attendance._id,
        guardId: String(attendance.userId),
        companyId: String(companyId),
        siteId: String(scheduling.siteId),
        schedulingId: String(scheduling._id),
        actorId: userId,
        actorUserType,
        checkInTime: attendance.checkIn,
        checkOutTime,
        shiftWindow,
        graceSettings,
        queueCheckIn: false,
        queueCheckOut: true,
      });

      attendance.checkOut = checkOutTime;
      attendance.ipAddress = ipAddress || attendance.ipAddress;
      attendance.manualCheckOut = true;
      attendance.manualCheckOutBy = userId;
      if (approvalSync.checkInApprovalStatus != null) {
        attendance.checkInApprovalStatus = approvalSync.checkInApprovalStatus;
      }
      attendance.checkOutApprovalStatus = approvalSync.checkOutApprovalStatus;

      await attendance.save();

      await updateDailyAttendanceForCheckOut(attendanceId, startOfDay, endOfDay);

      if (isAttendanceSessionCountable(attendance)) {
        await newPayrollController.updateSalaryForAttendance(attendance);
      }

      const responseData = {
        attendance,
        approvalRequests: approvalSync.approvalRequests,
        requiresApproval: approvalSync.requiresApproval,
      };

      if (approvalSync.requiresApproval) {
        return prepareSuccessResponse(
          StatusCodes.OK,
          req,
          res,
          "attendance.Manual_attendance_pending_approval",
          responseData
        );
      }

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_check_out_successful",
        responseData
      );
    }

    return prepareErrorResponse(
      req,
      res,
      "validation.type_required",
      StatusCodes.BAD_REQUEST
    );
  } catch (error: any) {
    console.error("Manual attendance update error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(lock);
  }
};

// Helper function to check for time conflicts in attendance records
const checkAttendanceTimeConflict = async (
  guardId: string,
  checkInTime: Date,
  checkOutTime?: Date,
  excludeAttendanceId?: string | mongoose.Types.ObjectId | null
): Promise<{ hasConflict: boolean }> => {
  try {
    const timeConflictQuery: Record<string, unknown> = {
      userId: guardId,
      isDeleted: 0,
      $or: [] as any[],
    };

    if (excludeAttendanceId) {
      timeConflictQuery._id = { $ne: excludeAttendanceId };
    }

    if (checkOutTime) {
      // If check-out time is provided, check for all possible conflicts
      timeConflictQuery.$or = [
        // Case 1: New check-in falls between existing check-in and check-out
        {
          $and: [
            { checkIn: { $lte: checkInTime } },
            {
              $or: [{ checkOut: { $gte: checkInTime } }, { checkOut: null }],
            },
          ],
        },
        // Case 2: New check-out falls between existing check-in and check-out
        {
          $and: [
            { checkIn: { $lte: checkOutTime } },
            {
              $or: [{ checkOut: { $gte: checkOutTime } }, { checkOut: null }],
            },
          ],
        },
        // Case 3: New attendance completely encompasses existing attendance
        {
          $and: [{ checkIn: { $gte: checkInTime } }, { checkIn: { $lte: checkOutTime } }],
        },
      ];
    } else {
      // If only check-in time is provided, only check for check-in conflicts
      timeConflictQuery.$or = [
        {
          $and: [
            { checkIn: { $lte: checkInTime } },
            {
              $or: [{ checkOut: { $gte: checkInTime } }, { checkOut: null }],
            },
          ],
        },
      ];
    }

    const existingAttendance = await Attendance.findOne(timeConflictQuery).sort({ createdAt: -1 });

    return {
      hasConflict: !!existingAttendance,
    };
  } catch (error) {
    console.error("Error checking attendance time conflict:", error);
    throw error;
  }
};

// Update createManualAttendance to use the new helper function
const createManualAttendance = async (req: Request, res: Response) => {
  const { guardId, schedulingId, date } = req.body;
  const dateKey = date ? moment(date).format("YYYY-MM-DD") : "unknown";
  const lock = await acquireLock(
    buildManualAttendanceCreateLockKey(String(guardId ?? ""), String(schedulingId ?? ""), dateKey)
  );
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const { checkInTime, checkOutTime } = req.body;
    const companyId: any = await getCompanyId(req);
    const ipAddress = req.ip.split(":").pop();
    const userId: any = req.user._id.toString();
    const actorUserType = (req.user as { userType: UserType }).userType;

    const guard = await User.findOne({
      _id: guardId,
      companyId,
      userType: UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      return prepareErrorResponse(
        req,
        res,
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    const now = moment.utc();
    const companyTz = await getCompanyAttendanceTimezone(companyId.toString());
    const zone = resolveAttendanceZone(companyTz);

    if (moment(date).isAfter(now)) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Scheduling_not_started",
        StatusCodes.BAD_REQUEST
      );
    }

    const baseDateStr = moment(date).format("YYYY-MM-DD");
    const referenceMoment = moment.tz(baseDateStr, zone);
    const startOfDay = referenceMoment.clone().startOf("day").toDate();
    const endOfDay = referenceMoment.clone().endOf("day").toDate();

    const scheduling = await Scheduling.findOne({
      _id: schedulingId,
      guardId,
      fromDate: { $lte: endOfDay },
      toDate: { $gte: startOfDay },
    });

    if (!scheduling) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.No_active_scheduling",
        StatusCodes.BAD_REQUEST
      );
    }

    const shiftContext = await loadManualShiftContext({
      shiftId: String(scheduling.shiftId),
      companyId: String(companyId),
      companyTz,
      referenceMoment,
    });

    if (shiftContext.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        shiftContext.messageKey,
        shiftContext.statusCode
      );
    }

    const { shiftWindow, graceSettings } = shiftContext;

    const hasCheckIn = Boolean(checkInTime?.trim());
    const hasCheckOut = Boolean(checkOutTime?.trim());

    let checkInDateTime: Date | null = null;
    let checkOutDateTime: Date | null = null;

    if (hasCheckIn) {
      checkInDateTime = parseManualDateTimeInZone(baseDateStr, checkInTime.trim(), zone);

      const checkInValidation = validateManualCheckInAgainstShift({
        checkInTime: checkInDateTime,
        shiftWindow,
        graceSettings,
      });
      if (checkInValidation.ok === false) {
        return prepareErrorResponse(
          req,
          res,
          checkInValidation.messageKey,
          StatusCodes.BAD_REQUEST
        );
      }
    }

    if (hasCheckOut) {
      if (!checkInDateTime) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Check_in_required_for_check_out",
          StatusCodes.BAD_REQUEST
        );
      }

      checkOutDateTime = resolveManualCheckOutDateTime(
        checkInDateTime,
        baseDateStr,
        checkOutTime.trim(),
        zone
      );

      if (checkOutDateTime <= checkInDateTime) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Check_out_time_must_be_after_check_in",
          StatusCodes.BAD_REQUEST
        );
      }
    }

    const dailyAttendance = await DailyAttendance.findOne({
      guardId,
      companyId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    });

    if (dailyAttendance && checkInDateTime && checkOutDateTime) {
      const data = await calculateDailyAttendanceHours(
        dailyAttendance,
        checkInDateTime,
        checkOutDateTime,
        null
      );
      if (!data) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Total_attendance_duration_cannot_exceed_24_hours",
          StatusCodes.BAD_REQUEST
        );
      }
    }

    const { hasConflict } = await checkAttendanceTimeConflict(
      guardId,
      checkInDateTime!,
      checkOutDateTime ?? undefined
    );

    if (hasConflict) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Time_conflict_exists",
        StatusCodes.BAD_REQUEST
      );
    }

    const attendance = new Attendance({
      userId: guardId,
      schedulingId,
      checkIn: checkInDateTime,
      checkOut: checkOutDateTime,
      ipAddress,
      isDeleted: 0,
      manualCheckIn: hasCheckIn,
      manualCheckInBy: hasCheckIn ? userId : null,
      manualCheckOut: hasCheckOut,
      manualCheckOutBy: hasCheckOut ? userId : null,
    });

    await attendance.save();

    const approvalSync = await syncManualAttendanceApprovalRequests({
      attendanceId: attendance._id,
      guardId: String(guardId),
      companyId: String(companyId),
      siteId: String(scheduling.siteId),
      schedulingId: String(scheduling._id),
      actorId: userId,
      actorUserType,
      checkInTime: checkInDateTime!,
      checkOutTime: checkOutDateTime,
      shiftWindow,
      graceSettings,
      queueCheckIn: hasCheckIn,
      queueCheckOut: hasCheckOut,
    });

    attendance.checkInApprovalStatus = approvalSync.checkInApprovalStatus;
    attendance.checkOutApprovalStatus = approvalSync.checkOutApprovalStatus;
    await attendance.save();

    if (hasCheckIn) {
      await updateDailyAttendanceForCheckIn(
        guardId,
        schedulingId,
        companyId,
        attendance._id,
        startOfDay,
        endOfDay
      );
    }

    if (hasCheckOut) {
      await updateDailyAttendanceForCheckOut(attendance._id, startOfDay, endOfDay);
    }

    if (isAttendanceSessionCountable(attendance)) {
      await newPayrollController.updateSalaryForAttendance(attendance);
    }

    const responseData = {
      attendance,
      approvalRequests: approvalSync.approvalRequests,
      requiresApproval: approvalSync.requiresApproval,
    };

    if (approvalSync.requiresApproval) {
      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_attendance_pending_approval",
        responseData
      );
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Manual_attendance_created_successfully",
      responseData
    );
  } catch (error: any) {
    console.error("Create manual attendance error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(lock);
  }
};

// Get running attendance (active check-in without check-out)
const getRunningAttendance = async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();

    const pipeline: PipelineStage[] = [
      // Match active attendance
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          checkOut: null,
          autoCheckedOut: false,
          isDeleted: 0,
        },
      },
      // Lookup scheduling details
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          as: "scheduling",
        },
      },
      { $unwind: { path: "$scheduling", preserveNullAndEmptyArrays: true } },
      // Add shift lookup
      {
        $lookup: {
          from: "shiftings",
          localField: "scheduling.shiftId",
          foreignField: "_id",
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      // Add site lookup
      {
        $lookup: {
          from: "users",
          localField: "scheduling.siteId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      // Project final output
      {
        $project: {
          _id: 1,
          checkIn: 1,
          checkInLocation: 1,
          deviceInfo: 1,
          ipAddress: 1,
          manualCheckIn: 1,
          manualCheckInBy: 1,
          scheduling: {
            _id: "$scheduling._id",
            fromDate: "$scheduling.fromDate",
            toDate: "$scheduling.toDate",
            shiftId: "$scheduling.shiftId",
            siteId: "$scheduling.siteId",
          },
          shift: {
            _id: "$shift._id",
            shiftName: "$shift.shiftName",
            startTime: "$shift.startTime",
            endTime: "$shift.endTime",
          },
          site: {
            _id: "$site._id",
            name: "$site.name",
            address: "$site.address",
          },
        },
      },
    ];

    const [result] = await Attendance.aggregate(pipeline);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Running_attendance_fetched_successfully",
      result ? result : {}
    );
  } catch (error: any) {
    console.error("Get running attendance error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get attendance list
const getAttendanceList = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const guardId = req.query.guardId as string;
    let siteId;
    siteId = req.query.siteId as string;
    if (req.user.userType == UserType.SITES) {
      siteId = req.user._id;
    }

    interface MatchStage {
      isDeleted: number;
      checkIn?: {
        $gte?: Date;
        $lte?: Date;
      };
      userId?: mongoose.Types.ObjectId;
    }

    const matchStage: MatchStage = {
      isDeleted: 0,
    };

    // Add date range filter if provided
    if (fromDate || toDate) {
      matchStage.checkIn = {};
      if (fromDate) {
        const startDate = moment(fromDate).startOf("day").utc().toDate();
        matchStage.checkIn.$gte = startDate;
      }
      if (toDate) {
        const endDate = moment(toDate).endOf("day").utc().toDate();
        matchStage.checkIn.$lte = endDate;
      }
    }

    // Add guard filter if provided
    if (guardId && Types.ObjectId.isValid(guardId)) {
      matchStage.userId = new mongoose.Types.ObjectId(guardId);
    }

    const pipeline: PipelineStage[] = [
      // First lookup to get company's guards
      {
        $lookup: {
          from: "users",
          let: { attendanceUserId: "$userId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$attendanceUserId"] },
                    {
                      $eq: ["$companyId", new mongoose.Types.ObjectId(companyId)],
                    },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
          ],
          as: "guard",
        },
      },
      // Only keep records where guard exists (belongs to company)
      { $match: { "guard.0": { $exists: true } } },
      { $unwind: "$guard" },

      // Match stage for other filters
      { $match: matchStage },

      // Lookup scheduling details
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          as: "scheduling",
        },
      },
      { $unwind: { path: "$scheduling", preserveNullAndEmptyArrays: true } },
      // Add shift lookup
      {
        $lookup: {
          from: "shiftings",
          localField: "scheduling.shiftId",
          foreignField: "_id",
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      // Add site lookup
      {
        $lookup: {
          from: "users",
          localField: "scheduling.siteId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      ...(siteId && Types.ObjectId.isValid(siteId)
        ? [
            {
              $match: {
                "scheduling.siteId": new mongoose.Types.ObjectId(siteId),
              },
            },
          ]
        : []),

      // Add search filter if search term exists
      ...(search
        ? [
            {
              $match: {
                $or: [
                  { "guard.name": { $regex: search, $options: "i" } },
                  { "guard.email": { $regex: search, $options: "i" } },
                  { "guard.mobile": { $regex: search, $options: "i" } },
                  // { "scheduling.site.name": { $regex: search, $options: "i" } },
                ],
              },
            },
          ]
        : []),
      // Group by date and user
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$checkIn" } },
            userId: "$userId",
            schedulingId: "$schedulingId",
          },
          attendances: {
            $push: {
              _id: "$_id",
              checkIn: "$checkIn",
              checkOut: "$checkOut",
              ipAddress: "$ipAddress",
              deviceInfo: "$deviceInfo",
              autoCheckedOut: "$autoCheckedOut",
              manualCheckIn: "$manualCheckIn",
              manualCheckInBy: "$manualCheckInBy",
              manualCheckOut: "$manualCheckOut",
              manualCheckOutBy: "$manualCheckOutBy",
              checkInLocation: "$checkInLocation",
              checkOutLocation: "$checkOutLocation",
              createdAt: "$createdAt",
              updatedAt: "$updatedAt",
            },
          },
          guard: { $first: "$guard" },
          scheduling: { $first: "$scheduling" },
          shift: { $first: "$shift" },
          site: { $first: "$site" },
        },
      },
      {
        $project: {
          _id: 0,
          date: "$_id.date",
          userId: "$_id.userId",
          schedulingId: "$_id.schedulingId",
          attendances: 1,
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
            profileImage: "$guard.profileImage",
          },
          scheduling: {
            _id: "$scheduling._id",
            fromDate: "$scheduling.fromDate",
            toDate: "$scheduling.toDate",
            shiftId: "$scheduling.shiftId",
            siteId: "$scheduling.siteId",
          },
          shift: {
            _id: "$shift._id",
            shiftName: "$shift.shiftName",
            startTime: "$shift.startTime",
            endTime: "$shift.endTime",
          },
          site: {
            _id: "$site._id",
            name: "$site.name",
            address: "$site.address",
          },
        },
      },
      { $sort: { date: -1 } },
      {
        $facet: {
          data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await Attendance.aggregate(pipeline);
    const groupedAttendances = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, groupedAttendances, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    console.error("Get attendance list error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get my attendance list (guard)
const getGuardAttendanceList = async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();
    const companyId: any = await getCompanyId(req);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    interface MatchStage {
      isDeleted: number;
      checkIn?: {
        $gte?: Date;
        $lte?: Date;
      };
      userId?: mongoose.Types.ObjectId;
    }

    const matchStage: MatchStage = {
      isDeleted: 0,
      userId: new mongoose.Types.ObjectId(userId),
    };

    // Add date range filter if provided
    if (fromDate || toDate) {
      matchStage.checkIn = {};
      if (fromDate) {
        const startDate = moment(fromDate).startOf("day").utc().toDate();
        matchStage.checkIn.$gte = startDate;
      }
      if (toDate) {
        const endDate = moment(toDate).endOf("day").utc().toDate();
        matchStage.checkIn.$lte = endDate;
      }
    }

    const pipeline: PipelineStage[] = [
      // First lookup to get company's guards
      {
        $lookup: {
          from: "users",
          let: { attendanceUserId: "$userId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$attendanceUserId"] },
                    {
                      $eq: ["$companyId", new mongoose.Types.ObjectId(companyId)],
                    },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
          ],
          as: "guard",
        },
      },
      // Only keep records where guard exists (belongs to company)
      { $match: { "guard.0": { $exists: true } } },
      { $unwind: "$guard" },

      // Match stage for other filters
      { $match: matchStage },

      // Lookup scheduling details
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          as: "scheduling",
        },
      },
      { $unwind: { path: "$scheduling", preserveNullAndEmptyArrays: true } },
      // Add shift lookup
      {
        $lookup: {
          from: "shiftings",
          localField: "scheduling.shiftId",
          foreignField: "_id",
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      // Add site lookup
      {
        $lookup: {
          from: "users",
          localField: "scheduling.siteId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      ...(search
        ? [
            {
              $match: {
                $or: [
                  { "guard.name": { $regex: search, $options: "i" } },
                  { "guard.email": { $regex: search, $options: "i" } },
                  { "guard.mobile": { $regex: search, $options: "i" } },
                  { "site.name": { $regex: search, $options: "i" } },
                ],
              },
            },
          ]
        : []),
      // Group by date and user
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$checkIn" } },
            userId: "$userId",
            schedulingId: "$schedulingId",
          },
          attendances: {
            $push: {
              _id: "$_id",
              checkIn: "$checkIn",
              checkOut: "$checkOut",
              ipAddress: "$ipAddress",
              deviceInfo: "$deviceInfo",
              autoCheckedOut: "$autoCheckedOut",
              manualCheckIn: "$manualCheckIn",
              manualCheckInBy: "$manualCheckInBy",
              manualCheckOut: "$manualCheckOut",
              manualCheckOutBy: "$manualCheckOutBy",
              checkInLocation: "$checkInLocation",
              checkOutLocation: "$checkOutLocation",
              createdAt: "$createdAt",
              updatedAt: "$updatedAt",
            },
          },
          guard: { $first: "$guard" },
          scheduling: { $first: "$scheduling" },
          shift: { $first: "$shift" },
          site: { $first: "$site" },
        },
      },
      {
        $project: {
          _id: 0,
          date: "$_id.date",
          userId: "$_id.userId",
          schedulingId: "$_id.schedulingId",
          attendances: 1,
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
            profileImage: "$guard.profileImage",
          },
          scheduling: {
            _id: "$scheduling._id",
            fromDate: "$scheduling.fromDate",
            toDate: "$scheduling.toDate",
            shiftId: "$scheduling.shiftId",
            siteId: "$scheduling.siteId",
          },
          shift: {
            _id: "$shift._id",
            shiftName: "$shift.shiftName",
            startTime: "$shift.startTime",
            endTime: "$shift.endTime",
          },
          site: {
            _id: "$site._id",
            name: "$site.name",
            address: "$site.address",
          },
        },
      },
      { $sort: { date: -1 } },
      {
        $facet: {
          data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await Attendance.aggregate(pipeline);
    const groupedAttendances = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, groupedAttendances, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    console.error("Get my attendance list error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get attendance summary
const getAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const guardId = req.query.guardId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    // Default to last 30 days if no date range provided
    const endDate = toDate
      ? moment(toDate).endOf("day").utc().toDate()
      : moment().endOf("day").utc().toDate();
    const startDate = fromDate
      ? moment(fromDate).startOf("day").utc().toDate()
      : moment(endDate).subtract(30, "days").startOf("day").utc().toDate();

    // Generate array of dates
    const dates = [];
    const currentDate = moment(startDate);
    while (currentDate.isBefore(endDate) || currentDate.isSame(endDate)) {
      dates.push(currentDate.toDate());
      currentDate.add(1, "day");
    }

    const pipeline: PipelineStage[] = [
      // First get all guards
      {
        $lookup: {
          from: "users",
          let: { companyId: new mongoose.Types.ObjectId(companyId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$companyId", "$$companyId"] },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                    ...(guardId && Types.ObjectId.isValid(guardId)
                      ? [
                          {
                            $eq: ["$_id", new mongoose.Types.ObjectId(guardId)],
                          },
                        ]
                      : []),
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                mobile: 1,
              },
            },
          ],
          as: "guards",
        },
      },
      { $unwind: "$guards" },

      // Get attendance records for each guard
      {
        $lookup: {
          from: "attendances",
          let: { guardId: "$guards._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$guardId"] },
                    { $eq: ["$isDeleted", 0] },
                    {
                      $and: [{ $gte: ["$checkIn", startDate] }, { $lte: ["$checkIn", endDate] }],
                    },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "schedulings",
                localField: "schedulingId",
                foreignField: "_id",
                as: "scheduling",
              },
            },
            {
              $unwind: {
                path: "$scheduling",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "shiftings",
                localField: "scheduling.shiftId",
                foreignField: "_id",
                as: "shift",
              },
            },
            { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
          ],
          as: "attendances",
        },
      },

      // Get leave records for each guard
      {
        $lookup: {
          from: "leaves",
          let: { guardId: "$guards._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$guardId"] },
                    { $eq: ["$status", 1] }, // Approved leaves
                    { $eq: ["$isDeleted", 0] },
                    {
                      $and: [{ $lte: ["$startDate", endDate] }, { $gte: ["$endDate", startDate] }],
                    },
                  ],
                },
              },
            },
          ],
          as: "leaves",
        },
      },

      // Get holiday records
      {
        $lookup: {
          from: "holidaysettings",
          let: { companyId: new mongoose.Types.ObjectId(companyId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$user", "$$companyId"] },
                    {
                      $and: [{ $gte: ["$date", startDate] }, { $lte: ["$date", endDate] }],
                    },
                  ],
                },
              },
            },
          ],
          as: "holidays",
        },
      },

      // Add dates array
      {
        $addFields: {
          dates: dates.map((date) => ({
            $dateToString: {
              format: "%Y-%m-%d",
              date: date,
            },
          })),
        },
      },

      // Unwind dates to create one record per date
      { $unwind: "$dates" },

      // Group by date and guard to get unique records
      {
        $group: {
          _id: {
            date: "$dates",
            userId: "$guards._id",
          },
          guard: { $first: "$guards" },
          attendances: {
            $push: {
              $filter: {
                input: "$attendances",
                as: "attendance",
                cond: {
                  $eq: [
                    {
                      $dateToString: {
                        format: "%Y-%m-%d",
                        date: "$$attendance.checkIn",
                      },
                    },
                    "$dates",
                  ],
                },
              },
            },
          },
          leaves: { $first: "$leaves" },
          holidays: { $first: "$holidays" },
        },
      },

      // Project final output
      {
        $project: {
          _id: 0,
          date: "$_id.date",
          userId: "$_id.userId",
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
          },
          attendances: {
            $filter: {
              input: { $arrayElemAt: ["$attendances", 0] },
              as: "attendance",
              cond: { $ne: ["$$attendance", null] },
            },
          },
          leave: {
            $cond: {
              if: {
                $anyElementTrue: {
                  $map: {
                    input: "$leaves",
                    as: "leave",
                    in: {
                      $and: [
                        {
                          $lte: [
                            {
                              $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$$leave.startDate",
                              },
                            },
                            "$_id.date",
                          ],
                        },
                        {
                          $gte: [
                            {
                              $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$$leave.endDate",
                              },
                            },
                            "$_id.date",
                          ],
                        },
                      ],
                    },
                  },
                },
              },
              then: {
                $let: {
                  vars: {
                    matchedLeave: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$leaves",
                            as: "leave",
                            cond: {
                              $and: [
                                {
                                  $lte: [
                                    {
                                      $dateToString: {
                                        format: "%Y-%m-%d",
                                        date: "$$leave.startDate",
                                      },
                                    },
                                    "$_id.date",
                                  ],
                                },
                                {
                                  $gte: [
                                    {
                                      $dateToString: {
                                        format: "%Y-%m-%d",
                                        date: "$$leave.endDate",
                                      },
                                    },
                                    "$_id.date",
                                  ],
                                },
                              ],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: {
                    leaveType: "$$matchedLeave.leaveType",
                    startDate: "$$matchedLeave.startDate",
                    endDate: "$$matchedLeave.endDate",
                    durationType: "$$matchedLeave.durationType",
                    reason: "$$matchedLeave.reason",
                  },
                },
              },
              else: null,
            },
          },
          holiday: {
            $cond: {
              if: {
                $anyElementTrue: {
                  $map: {
                    input: "$holidays",
                    as: "holiday",
                    in: {
                      $eq: [
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$$holiday.date",
                          },
                        },
                        "$_id.date",
                      ],
                    },
                  },
                },
              },
              then: {
                $let: {
                  vars: {
                    matchedHoliday: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$holidays",
                            as: "holiday",
                            cond: {
                              $eq: [
                                {
                                  $dateToString: {
                                    format: "%Y-%m-%d",
                                    date: "$$holiday.date",
                                  },
                                },
                                "$_id.date",
                              ],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: {
                    title: "$$matchedHoliday.title",
                    date: "$$matchedHoliday.date",
                  },
                },
              },
              else: null,
            },
          },
        },
      },
      { $sort: { date: -1, "guard.name": 1 } },
    ];

    const result = await Attendance.aggregate(pipeline);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Summary_fetched_successfully",
      result
    );
  } catch (error: any) {
    console.error("Get attendance summary error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const deleteAttendance = async (req: Request, res: Response) => {
  try {
    const _id = req.query._id as string;
    const companyId: any = await getCompanyId(req);

    if (!mongoose.Types.ObjectId.isValid(_id)) {
      return await prepareErrorResponse(
        req,
        res,
        "attendance.Invalid_attendance_id",
        StatusCodes.BAD_REQUEST
      );
    }

    // Find attendance and verify company access through scheduling
    const attendance = await Attendance.findOne({
      _id: _id,
      isDeleted: 0, // Only fetch if not deleted yet
    }).populate({
      path: "schedulingId",
      select: "companyId",
      match: { companyId: companyId },
    });

    if (!attendance || !attendance.schedulingId) {
      const deletedAttendance = await Attendance.findOne({
        _id: _id,
      }).populate({
        path: "schedulingId",
        select: "companyId",
        match: { companyId: companyId },
      });

      if (
        deletedAttendance &&
        deletedAttendance.isDeleted === 1 &&
        deletedAttendance.schedulingId
      ) {
        // Attendance already deleted
        return await prepareSuccessResponse(
          StatusCodes.OK,
          req,
          res,
          "attendance.attendance_already_deleted"
        );
      }

      // Otherwise return not found error
      return await prepareErrorResponse(
        req,
        res,
        "attendance.attendance_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    // Soft delete the attendance
    attendance.isDeleted = 1;
    await attendance.save();

    // Get the start of day for the attendance date
    const startOfDay = moment(attendance.checkIn).startOf("day").utc().toDate();
    const endOfDay = moment(attendance.checkIn).endOf("day").utc().toDate();

    // Update daily attendance minutes after marking attendance as deleted
    await updateDailyAttendanceMinutesOnDelete(attendance, startOfDay, endOfDay);
    await newPayrollController.updateSalaryForAttendance(attendance)
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.attendance_deleted"
    );
  } catch (error: any) {
    console.error("Delete attendance error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  checkIn,
  checkOut,
  uploadSelfieVerification,
  manualAttendance,
  createManualAttendance,
  getRunningAttendance,
  deleteAttendance,
  // getAttendanceList,
  // getGuardAttendanceList,
  // getAttendanceSummary,
};
