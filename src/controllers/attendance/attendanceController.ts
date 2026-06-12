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
import { verifyAttendanceSiteLocation } from "../../utils/helper/attendanceSiteLocationHelper";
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

/**
 * POST /attendance/check-in (Guard)
 *
 * Required body: schedulingId, checkInImage, latitude, longitude
 * Optional: qrKey, deviceInfo, address fields, coordinates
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
      latitude,
      longitude,
    } = req.body;
    const userId = req.user._id.toString();
    const ipAddress = req.ip.split(":").pop();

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
    const locationVerification = await verifyAttendanceSiteLocation(latitude, longitude, siteId);
    if (locationVerification.ok === false) {
      return prepareErrorResponse(req, res, locationVerification.messageKey, StatusCodes.BAD_REQUEST);
    }

    // ── Profile + face match on check-in selfie ─────────────────────────────
    const profileVerification = await verifyAttendanceProfileFace(
      userId,
      checkInImage,
      latitude,
      longitude,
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
        location: coordinates
          ? {
              type: "Point",
              coordinates,
            }
          : undefined,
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
  }
};

/**
 * POST /attendance/check-out (Guard)
 *
 * Required body: attendanceId, checkOutImage, latitude, longitude
 * Optional: qrKey, deviceInfo, address fields, coordinates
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
      latitude,
      longitude,
    } = req.body;
    const userId = req.user._id.toString();
    const ipAddress = req.ip.split(":").pop();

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
    const locationVerification = await verifyAttendanceSiteLocation(latitude, longitude, siteId);
    if (locationVerification.ok === false) {
      return prepareErrorResponse(req, res, locationVerification.messageKey, StatusCodes.BAD_REQUEST);
    }

    // ── Profile + face match on check-out selfie ────────────────────────────
    const profileVerification = await verifyAttendanceProfileFace(
      userId,
      checkOutImage,
      latitude,
      longitude,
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
      location: coordinates
        ? {
            type: "Point",
            coordinates,
          }
        : undefined,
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

// Manual attendance update (check-in/check-out)
const manualAttendance = async (req: Request, res: Response) => {
  try {
    const {
      type, // 1 for check-in, 2 for check-out
      attendanceId,
      time, // check-in or check-out time
      date, // date for check-in/check-out
    } = req.body;
    const companyId: any = await getCompanyId(req);
    const ipAddress = req.ip.split(":").pop();
    const userId: any = req.user._id.toString();

    // Find attendance record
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

    // Resolve company timezone for correct calendar-day boundaries
    const companyTz = await getCompanyAttendanceTimezone(companyId.toString());
    const zone = resolveAttendanceZone(companyTz);
    const startOfDay = moment.tz(moment(attendance.checkIn).valueOf(), zone).startOf("day").toDate();
    const endOfDay   = moment.tz(moment(attendance.checkIn).valueOf(), zone).endOf("day").toDate();

    // Verify guard belongs to company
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

    // Check if checkInDateTime is in the future
    if (moment(date).isAfter(now)) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Scheduling_not_update",
        StatusCodes.BAD_REQUEST
      );
    }

    // Helper: Parse time string into a UTC Date, interpreting date+time in the company's timezone
    const parseDateTime = (dateStr: string, timeStr: string) => {
      const [hours, minutes] = timeStr.split(":").map(Number);
      return moment.tz(dateStr, zone)
        .set({ hour: hours, minute: minutes, second: 0, millisecond: 0 })
        .toDate();
    };

    const baseDateStr = date ? moment(date).format("YYYY-MM-DD") : moment.tz(zone).format("YYYY-MM-DD");

    if (type === 1) {
      // Update check-in
      const checkInTime = time ? parseDateTime(baseDateStr, time) : moment.utc().toDate();

      // If there's a check-out time, verify check-in is before check-out
      if (attendance.checkOut && checkInTime >= attendance.checkOut) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Check_in_time_must_be_before_check_out",
          StatusCodes.BAD_REQUEST
        );
      }

      attendance.checkIn = checkInTime;
      attendance.ipAddress = ipAddress || attendance.ipAddress;
      attendance.manualCheckIn = true;
      attendance.manualCheckInBy = userId;
      attendance.autoCheckedOut = false;

      const dailyAttendance = await DailyAttendance.findOne({
        guardId: attendance.userId,
        companyId: companyId,
        date: { $gte: startOfDay, $lte: endOfDay },
        isDeleted: 0,
      });

      if (dailyAttendance) {
        if (attendance.checkOut) {
          const data = await calculateDailyAttendanceHours(
            dailyAttendance,
            attendance.checkIn,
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
      }

      await attendance.save();

      // Update daily attendance
      await updateDailyAttendanceForCheckIn(
        guard._id.toString(),
        attendance.schedulingId.toString(),
        companyId,
        attendance._id.toString(),
        startOfDay,
        endOfDay
      );

      await newPayrollController.updateSalaryForAttendance(attendance);
      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_check_in_successful",
        attendance
      );
    } else if (type === 2) {
      const checkInMoment = moment(attendance.checkIn).utc();
      let checkOutTime = time ? parseDateTime(baseDateStr, time) : moment.utc().toDate();

      // If check-out is not after check-in, push it to the next day
      if (checkOutTime <= attendance.checkIn) {
        checkOutTime = moment(checkOutTime).add(1, "day").toDate();
      }

      // Verify check-out is after check-in
      if (checkOutTime <= attendance.checkIn) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Check_out_time_must_be_after_check_in",
          StatusCodes.BAD_REQUEST
        );
      }

      attendance.checkOut = checkOutTime;
      attendance.ipAddress = ipAddress || attendance.ipAddress;
      attendance.manualCheckOut = true;
      attendance.manualCheckOutBy = userId;

      const dailyAttendance = await DailyAttendance.findOne({
        guardId: attendance.userId,
        companyId: companyId,
        date: { $gte: startOfDay, $lte: endOfDay },
        isDeleted: 0,
      });
      if (dailyAttendance) {
        if (attendance.checkOut) {
          const data = await calculateDailyAttendanceHours(
            dailyAttendance,
            attendance.checkIn,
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
      }

      await attendance.save();

      // Update daily attendance
      await updateDailyAttendanceForCheckOut(attendanceId, startOfDay, endOfDay);
      await newPayrollController.updateSalaryForAttendance(attendance);

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_check_out_successful",
        attendance
      );
    }
  } catch (error: any) {
    console.error("Manual attendance update error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Helper function to check for time conflicts in attendance records
const checkAttendanceTimeConflict = async (
  guardId: string,
  checkInTime: Date,
  checkOutTime?: Date
): Promise<{ hasConflict: boolean }> => {
  try {
    const timeConflictQuery = {
      userId: guardId,
      isDeleted: 0,
      $or: [] as any[],
    };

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
  try {
    const { guardId, schedulingId, date, checkInTime, checkOutTime } = req.body;
    const companyId: any = await getCompanyId(req);
    const ipAddress = req.ip.split(":").pop();
    const userId: any = req.user._id.toString();

    // Verify guard belongs to company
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

    // Resolve company timezone once — used for all datetime construction
    const companyTz = await getCompanyAttendanceTimezone(companyId.toString());
    const zone = resolveAttendanceZone(companyTz);

    // Create check-in datetime: interpret the provided date+time in the company's timezone
    const [checkInHours, checkInMinutes] = checkInTime.split(":").map(Number);
    const checkInDateTime = moment.tz(date, zone)
      .set({ hour: checkInHours, minute: checkInMinutes, second: 0, millisecond: 0 })
      .toDate();

    // Check if checkInDateTime is in the future
    if (moment(date).isAfter(now)) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Scheduling_not_started",
        StatusCodes.BAD_REQUEST
      );
    }

    // Create check-out datetime: interpret in company timezone
    let checkOutDateTime = null;
    if (checkOutTime) {
      const [checkOutHours, checkOutMinutes] = checkOutTime.split(":").map(Number);
      checkOutDateTime = moment.tz(date, zone)
        .set({ hour: checkOutHours, minute: checkOutMinutes, second: 0, millisecond: 0 })
        .toDate();

      // If check-out is not after check-in, push it to the next day
      if (checkOutDateTime <= checkInDateTime) {
        checkOutDateTime = moment(checkOutDateTime).add(1, "day").toDate();
      }
    }

    // Day boundaries in company timezone for the provided date
    const startOfDay = moment.tz(date, zone).startOf("day").toDate();
    const endOfDay   = moment.tz(date, zone).endOf("day").toDate();

    const dailyAttendance = await DailyAttendance.findOne({
      guardId: guardId,
      companyId: companyId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    });
    if (dailyAttendance) {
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

    const scheduling = await Scheduling.findOne({
      _id: schedulingId,
      guardId: guardId,
      // isDeleted: 0,
      // isCancel: 1,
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
    // Check for time conflicts
    const { hasConflict } = await checkAttendanceTimeConflict(
      guardId,
      checkInDateTime,
      checkOutDateTime
    );

    if (hasConflict) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Time_conflict_exists",
        StatusCodes.BAD_REQUEST
      );
    }

    // Create new attendance record
    const attendance = new Attendance({
      userId: guardId,
      schedulingId: schedulingId,
      checkIn: checkInDateTime,
      checkOut: checkOutDateTime,
      ipAddress,
      isDeleted: 0,
      manualCheckIn: true,
      manualCheckInBy: userId,
      ...(checkOutDateTime && {
        manualCheckOut: true,
        manualCheckOutBy: userId,
      }),
    });

    await attendance.save();

    // Update daily attendance
    await updateDailyAttendanceForCheckIn(
      guardId,
      schedulingId,
      companyId,
      attendance._id,
      startOfDay,
      endOfDay
    );

    await newPayrollController.updateSalaryForAttendance(attendance);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Manual_attendance_created_successfully",
      attendance
    );
  } catch (error: any) {
    console.error("Create manual attendance error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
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
