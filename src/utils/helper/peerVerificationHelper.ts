import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import moment from "moment-timezone";
import { Request } from "express";
import { StatusCodes } from "http-status-codes";
import { Attendance } from "../../models/attendanceModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Guard } from "../../models/guardModel";
import { Leave } from "../../models/leaveModel";
import { PeerVerification } from "../../models/peerVerificationModel";
import { Scheduling } from "../../models/schedulingModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { User } from "../../models/userModel";
import { sendNotification } from "../../controllers/notification/notificationController";
import { Role } from "../../models/roleModel";
import {
  LeaveApprovalStatus,
  LeaveStatus,
  NotificationType,
  PeerVerificationFailureReason,
  PeerVerificationStatus,
  UserType,
} from "../enum";
import { calculateDistanceInKm } from "./distanceHelper";
import { resolveAttendanceZone } from "./attendanceDateHelper";
import { isWeekOffOnDate } from "./weekoffPlanHelper";
import { getCompanyAttendanceTimezone } from "./userHelper";
import faceRecognitionService from "../../services/faceRecognitionService";

const DEFAULT_DEADLINE_MINUTES = 30;
const NOTICE_LANGS = ["en", "ar", "hi", "ur", "ta", "ne"] as const;

type NoticeContents = Record<string, { title: string; description: string }>;

const peerCopyCache = new Map<string, Record<string, string>>();

const peerCopy = (lng: string) => {
  const cached = peerCopyCache.get(lng);
  if (cached) return cached;
  const file = path.join(process.cwd(), "src", "i18n", "locales", lng, "translation.json");
  const json = JSON.parse(fs.readFileSync(file, "utf8")) as {
    peer_verification?: Record<string, string>;
  };
  const copy = json.peer_verification || {};
  peerCopyCache.set(lng, copy);
  return copy;
};

const fillTemplate = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(vars[key] ?? ""));

const buildNotice = (
  titleKey: string,
  bodyKey: string,
  vars: Record<string, string | number>
): NoticeContents => {
  const contents: NoticeContents = {};
  for (const lng of NOTICE_LANGS) {
    const copy = peerCopy(lng);
    contents[lng] = {
      title: String(copy[titleKey] || peerCopy("en")[titleKey] || ""),
      description: fillTemplate(
        String(copy[bodyKey] || peerCopy("en")[bodyKey] || ""),
        vars
      ),
    };
  }
  return contents;
};

const fail = (message: string, statusCode: number) =>
  Object.assign(new Error(message), { statusCode });

export const isDuplicateKeyError = (error: unknown) => {
  const candidate = error as { code?: number; cause?: { code?: number } };
  return candidate?.code === 11000 || candidate?.cause?.code === 11000;
};

const toObjectId = (id: string) => new mongoose.Types.ObjectId(id);

/** User ids with an open check-in on a schedule that is active right now at this site. */
const findCheckedInUserIdsAtSite = async (params: {
  companyId: string;
  siteId: string;
  excludeUserId?: string;
}) => {
  const now = new Date();
  const schedules = await Scheduling.find({
    companyId: params.companyId,
    siteManagementId: params.siteId,
    isDeleted: 0,
    isCancel: { $ne: 2 },
    fromDate: { $lte: now },
    toDate: { $gte: now },
  })
    .select("_id")
    .lean();
  if (!schedules.length) return [] as string[];

  const match: Record<string, unknown> = {
    isDeleted: 0,
    checkIn: { $ne: null },
    checkOut: null,
    schedulingId: { $in: schedules.map((row) => row._id) },
  };
  if (params.excludeUserId) {
    match.userId = { $ne: params.excludeUserId };
  }

  const attendances = await Attendance.find(match).select("userId").lean();
  return Array.from(
    new Set(attendances.map((row) => String(row.userId)).filter(Boolean))
  );
};

export const resolvePeerVerificationSiteScope = async (
  req: Request
): Promise<mongoose.Types.ObjectId[] | null> => {
  if (req.user.userType === UserType.SITE_MANAGEMENT) {
    return [toObjectId(String(req.user._id))];
  }
  if (req.user.userType === UserType.SITE_SUPERVISOR) {
    const profile = await SiteSupervisor.findOne({ user: req.user._id })
      .select("siteManagementIds")
      .lean();
    return (profile?.siteManagementIds || []).map((id) => new mongoose.Types.ObjectId(String(id)));
  }
  return null;
};

const assertSiteInScope = (
  siteId: string,
  siteScope: mongoose.Types.ObjectId[] | null
) => {
  if (!siteScope) return;
  const allowed = siteScope.some((id) => String(id) === String(siteId));
  if (!allowed) {
    throw fail("peer_verification.site_not_allowed", StatusCodes.FORBIDDEN);
  }
};

export const notifyPeerVerificationColleagues = async (params: {
  senderId: string;
  colleagueIds: string[];
  guardName: string;
  siteId: string;
  attendanceId?: string | null;
  peerVerificationId: string;
  deadlineMinutes: number;
}) => {
  const contents = buildNotice("notice_assigned_title", "notice_assigned_body", {
    guardName: params.guardName,
    minutes: params.deadlineMinutes,
  });
  for (const colleagueId of params.colleagueIds) {
    await sendNotification({
      senderId: params.senderId,
      recipientId: colleagueId,
      notificationType: NotificationType.PEER_VERIFICATION_ASSIGNED,
      message: contents.en.description,
      contents,
      guardId: undefined,
      attendanceId: params.attendanceId || undefined,
      siteManagementId: params.siteId,
      peerVerificationId: params.peerVerificationId,
    });
  }
};

export const notifyPeerVerificationReviewers = async (params: {
  senderId: string;
  companyId: string;
  siteId: string;
  guardId: string;
  attendanceId?: string | null;
  peerVerificationId: string;
  notificationType: NotificationType;
  contents: NoticeContents;
  alwaysNotifyIds?: string[];
}) => {
  const payload = {
    senderId: params.senderId,
    notificationType: params.notificationType,
    message: params.contents.en?.description || "",
    contents: params.contents,
    guardId: params.guardId,
    attendanceId: params.attendanceId || undefined,
    siteManagementId: params.siteId,
    peerVerificationId: params.peerVerificationId,
  };

  const recipientIds = new Set<string>();
  recipientIds.add(String(params.companyId));

  const supervisors = await User.find({
    companyId: params.companyId,
    userType: UserType.COMPANY_ROLE,
    isDeleted: 0,
    isActive: 1,
  }).select("_id");

  for (const supervisor of supervisors) {
    const supervisorUser = await User.findById(supervisor._id).select("roleId");
    if (!supervisorUser?.roleId) continue;
    const role = await Role.findById(supervisorUser.roleId)
      .populate("permissionIds", "permissionName")
      .lean();
    const names = ((role?.permissionIds as { permissionName?: string }[]) || [])
      .map((permission) => permission.permissionName)
      .filter(Boolean);
    if (names.includes("peer_verification_list")) {
      recipientIds.add(String(supervisor._id));
    }
  }

  const siteSupervisors = await SiteSupervisor.find({
    companyId: params.companyId,
    siteManagementIds: params.siteId,
  }).select("user");
  for (const profile of siteSupervisors) {
    if (profile.user) recipientIds.add(String(profile.user));
  }

  const siteUser = await User.findOne({
    _id: params.siteId,
    isDeleted: 0,
    isActive: 1,
  }).select("_id");
  if (siteUser) recipientIds.add(String(siteUser._id));

  for (const id of params.alwaysNotifyIds || []) {
    if (id) recipientIds.add(String(id));
  }
  recipientIds.delete(String(params.guardId));

  const forcedIds = new Set(
    (params.alwaysNotifyIds || []).map(String).filter((id) => id && id !== String(params.guardId))
  );

  for (const recipientId of recipientIds) {
    if (recipientId === String(params.senderId) && !forcedIds.has(recipientId)) continue;
    await sendNotification({ ...payload, recipientId });
  }
};

const loadCheckedInGuard = async (guardId: string, companyId: string) => {
  const guardUser = await User.findOne({
    _id: guardId,
    userType: UserType.GUARD,
    companyId,
    isDeleted: 0,
    isActive: 1,
  }).select("_id name");

  if (!guardUser) {
    throw fail("guard.guard_not_found", StatusCodes.NOT_FOUND);
  }

  const attendance = await Attendance.findOne({
    userId: guardId,
    isDeleted: 0,
    checkIn: { $ne: null },
    checkOut: null,
  })
    .sort({ checkIn: -1 })
    .select("_id schedulingId checkIn userId");

  if (!attendance) {
    throw fail("peer_verification.guard_not_checked_in", StatusCodes.BAD_REQUEST);
  }

  const scheduling = await Scheduling.findOne({
    _id: attendance.schedulingId,
    isDeleted: 0,
  })
    .select("siteManagementId shiftId companyId")
    .lean();

  if (!scheduling?.siteManagementId) {
    throw fail("scheduling.not_found", StatusCodes.NOT_FOUND);
  }

  const zone = resolveAttendanceZone(await getCompanyAttendanceTimezone(companyId));
  const checkInLocal = moment.tz(attendance.checkIn, zone);
  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: guardId,
    companyId,
    date: {
      $gte: checkInLocal.clone().startOf("day").toDate(),
      $lte: checkInLocal.clone().endOf("day").toDate(),
    },
    isDeleted: 0,
  }).select("_id");

  if (!dailyAttendance) {
    throw fail("attendance.daily_attendance_not_found", StatusCodes.NOT_FOUND);
  }

  return {
    guardUser,
    attendance,
    scheduling,
    dailyAttendance,
    siteId: String(scheduling.siteManagementId),
  };
};

export const listColleaguesAtSite = async (params: {
  guardId: string;
  companyId: string;
  siteId: string;
  siteScope: mongoose.Types.ObjectId[] | null;
  /** When already loaded for this site, skips a second check-in query. */
  checkedInUserIds?: string[];
}) => {
  assertSiteInScope(params.siteId, params.siteScope);

  const checkedInUserIds =
    params.checkedInUserIds ||
    (await findCheckedInUserIdsAtSite({
      companyId: params.companyId,
      siteId: params.siteId,
    }));
  const candidateIds = checkedInUserIds.filter((id) => id && id !== String(params.guardId));
  if (!candidateIds.length) {
    return { siteId: params.siteId, colleagues: [] as { _id: string; name: string }[] };
  }

  const colleagues = await User.find({
    _id: { $in: candidateIds },
    userType: UserType.GUARD,
    companyId: params.companyId,
    isDeleted: 0,
    isActive: 1,
  })
    .select("_id name")
    .sort({ name: 1 })
    .lean();

  const { onLeave, onWeekOff } = await findLeaveAndWeekOffUserIds(
    colleagues.map((user) => String(user._id)),
    params.companyId
  );

  return {
    siteId: params.siteId,
    colleagues: colleagues
      .filter((user) => {
        const id = String(user._id);
        return !onLeave.has(id) && !onWeekOff.has(id);
      })
      .map((user) => ({ _id: String(user._id), name: String(user.name || "") })),
  };
};

const findLeaveAndWeekOffUserIds = async (userIds: string[], companyId: string) => {
  const onLeave = new Set<string>();
  const onWeekOff = new Set<string>();
  const uniqueIds = Array.from(new Set(userIds.map(String).filter(Boolean)));
  if (!uniqueIds.length) return { onLeave, onWeekOff };

  const zone = resolveAttendanceZone(await getCompanyAttendanceTimezone(companyId));
  const startOfDay = moment.tz(zone).startOf("day").toDate();
  const endOfDay = moment.tz(zone).endOf("day").toDate();
  const objectIds = uniqueIds.map((id) => new mongoose.Types.ObjectId(id));

  const [leaves, profiles] = await Promise.all([
    Leave.find({
      userId: { $in: objectIds },
      leaveDate: {
        $elemMatch: {
          date: { $gte: startOfDay, $lte: endOfDay },
        },
      },
      isDeleted: 0,
      isCancelled: { $ne: true },
      $or: [
        { companyStatus: LeaveApprovalStatus.APPROVED },
        {
          companyStatus: { $exists: false },
          status: LeaveStatus.APPROVED,
        },
      ],
    })
      .select("userId")
      .lean(),
    Guard.find({ user: { $in: objectIds } })
      .select("user weekOffDays")
      .lean(),
  ]);

  for (const leave of leaves) {
    onLeave.add(String(leave.userId));
  }
  for (const profile of profiles) {
    if (isWeekOffOnDate(profile.weekOffDays, startOfDay, zone)) {
      onWeekOff.add(String(profile.user));
    }
  }
  return { onLeave, onWeekOff };
};

export const assertPeerAssignmentAvailability = async (params: {
  guardId: string;
  colleagueIds: string[];
  companyId: string;
  siteId: string;
}) => {
  const { onLeave, onWeekOff } = await findLeaveAndWeekOffUserIds(
    [params.guardId, ...params.colleagueIds],
    params.companyId
  );

  if (onLeave.has(String(params.guardId))) {
    throw fail("peer_verification.guard_on_leave", StatusCodes.BAD_REQUEST);
  }
  if (onWeekOff.has(String(params.guardId))) {
    throw fail("peer_verification.guard_on_weekoff", StatusCodes.BAD_REQUEST);
  }
  if (params.colleagueIds.some((id) => onLeave.has(String(id)))) {
    throw fail("peer_verification.colleague_on_leave", StatusCodes.BAD_REQUEST);
  }
  if (params.colleagueIds.some((id) => onWeekOff.has(String(id)))) {
    throw fail("peer_verification.colleague_on_weekoff", StatusCodes.BAD_REQUEST);
  }

  const checkedInColleagueIds = new Set(
    await findCheckedInUserIdsAtSite({
      companyId: params.companyId,
      siteId: params.siteId,
      excludeUserId: params.guardId,
    })
  );
  if (params.colleagueIds.some((id) => !checkedInColleagueIds.has(String(id)))) {
    throw fail("peer_verification.colleague_not_checked_in", StatusCodes.BAD_REQUEST);
  }
};

export const listEligibleColleagueUsers = async (params: {
  guardId: string;
  companyId: string;
  siteScope: mongoose.Types.ObjectId[] | null;
  siteId?: string;
}) => {
  // Site already chosen in the assign form: one check-in query, no full guard attendance load.
  if (params.siteId) {
    assertSiteInScope(params.siteId, params.siteScope);
    const checkedInUserIds = await findCheckedInUserIdsAtSite({
      companyId: params.companyId,
      siteId: params.siteId,
    });
    if (!checkedInUserIds.includes(String(params.guardId))) {
      throw fail("peer_verification.guard_not_checked_in", StatusCodes.BAD_REQUEST);
    }
    return listColleaguesAtSite({
      guardId: params.guardId,
      companyId: params.companyId,
      siteId: params.siteId,
      siteScope: params.siteScope,
      checkedInUserIds,
    });
  }

  const context = await loadCheckedInGuard(params.guardId, params.companyId);
  return listColleaguesAtSite({
    guardId: params.guardId,
    companyId: params.companyId,
    siteId: context.siteId,
    siteScope: params.siteScope,
  });
};

export const listPeerVerificationSites = async (params: {
  companyId: string;
  siteScope: mongoose.Types.ObjectId[] | null;
}) => {
  const match: Record<string, unknown> = {
    userType: UserType.SITE_MANAGEMENT,
    companyId: params.companyId,
    isDeleted: 0,
    isActive: 1,
  };
  if (params.siteScope) {
    match._id = { $in: params.siteScope };
  }
  const sites = await User.find(match).select("_id name").sort({ name: 1 }).lean();
  return sites.map((site) => ({ _id: String(site._id), name: String(site.name || "") }));
};

export const listCheckedInGuardsAtSite = async (params: {
  companyId: string;
  siteId: string;
  siteScope: mongoose.Types.ObjectId[] | null;
}) => {
  assertSiteInScope(params.siteId, params.siteScope);
  const site = await User.findOne({
    _id: params.siteId,
    companyId: params.companyId,
    userType: UserType.SITE_MANAGEMENT,
    isDeleted: 0,
    isActive: 1,
  })
    .select("_id")
    .lean();
  if (!site) {
    throw fail("site.Site_not_found", StatusCodes.NOT_FOUND);
  }

  const userIds = await findCheckedInUserIdsAtSite({
    companyId: params.companyId,
    siteId: params.siteId,
  });
  if (!userIds.length) return [];

  const guards = await User.find({
    _id: { $in: userIds },
    userType: UserType.GUARD,
    companyId: params.companyId,
    isDeleted: 0,
    isActive: 1,
  })
    .select("_id name")
    .sort({ name: 1 })
    .lean();
  const { onLeave, onWeekOff } = await findLeaveAndWeekOffUserIds(
    guards.map((guard) => String(guard._id)),
    params.companyId
  );
  return guards
    .filter((guard) => {
      const id = String(guard._id);
      return !onLeave.has(id) && !onWeekOff.has(id);
    })
    .map((guard) => ({ _id: String(guard._id), name: String(guard.name || "") }));
};

export const createPeerVerificationRequest = async (params: {
  guardId: string;
  colleagueIds: string[];
  companyId: string;
  assignedBy: string;
  deadlineMinutes?: number;
  siteScope: mongoose.Types.ObjectId[] | null;
  siteId: string;
}) => {
  const uniqueColleagueIds = Array.from(new Set(params.colleagueIds.map(String)));
  if (uniqueColleagueIds.includes(String(params.guardId))) {
    throw fail("peer_verification.colleague_cannot_be_guard", StatusCodes.BAD_REQUEST);
  }

  const context = await loadCheckedInGuard(params.guardId, params.companyId);
  if (String(context.siteId) !== String(params.siteId)) {
    throw fail("peer_verification.guard_not_at_site", StatusCodes.BAD_REQUEST);
  }
  assertSiteInScope(context.siteId, params.siteScope);
  await assertPeerAssignmentAvailability({
    guardId: params.guardId,
    colleagueIds: uniqueColleagueIds,
    companyId: params.companyId,
    siteId: params.siteId,
  });

  const existing = await PeerVerification.findOne({
    guardId: params.guardId,
    attendanceId: context.attendance._id,
    status: PeerVerificationStatus.PENDING,
    isDeleted: 0,
  }).select("_id");
  if (existing) {
    throw fail("peer_verification.already_pending", StatusCodes.CONFLICT);
  }

  const eligible = await listEligibleColleagueUsers({
    guardId: params.guardId,
    companyId: params.companyId,
    siteScope: params.siteScope,
    siteId: params.siteId,
  });
  const eligibleIds = new Set(eligible.colleagues.map((user) => String(user._id)));
  const invalid = uniqueColleagueIds.filter((id) => !eligibleIds.has(id));
  if (invalid.length) {
    throw fail("peer_verification.invalid_colleagues", StatusCodes.BAD_REQUEST);
  }

  const deadlineMinutes =
    params.deadlineMinutes && params.deadlineMinutes > 0
      ? params.deadlineMinutes
      : DEFAULT_DEADLINE_MINUTES;
  const deadlineAt = new Date(Date.now() + deadlineMinutes * 60 * 1000);

  let row;
  try {
    row = await PeerVerification.create({
      companyId: params.companyId,
      siteId: context.siteId,
      guardId: params.guardId,
      assignedColleagueIds: uniqueColleagueIds,
      schedulingId: context.attendance.schedulingId,
      shiftId: context.scheduling.shiftId,
      attendanceId: context.attendance._id,
      dailyAttendanceId: context.dailyAttendance._id,
      assignedBy: params.assignedBy,
      deadlineAt,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw fail("peer_verification.already_pending", StatusCodes.CONFLICT);
    }
    throw error;
  }

  try {
    await notifyPeerVerificationColleagues({
      senderId: params.assignedBy,
      colleagueIds: uniqueColleagueIds,
      guardName: context.guardUser.name || "the employee",
      siteId: context.siteId,
      attendanceId: String(context.attendance._id),
      peerVerificationId: String(row._id),
      deadlineMinutes,
    });
  } catch (error) {
    await PeerVerification.deleteOne({ _id: row._id });
    throw error;
  }

  return row;
};

const toLocationPoint = (latitude?: number | null, longitude?: number | null) => {
  if (latitude == null || longitude == null) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { type: "Point" as const, coordinates: [lng, lat] as [number, number] };
};

const markFailed = async (params: {
  rowId: string;
  reason: PeerVerificationFailureReason;
  photoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  colleagueId?: string | null;
}) => {
  const capturedAt = params.photoUrl ? new Date() : null;
  return PeerVerification.findOneAndUpdate(
    {
      _id: params.rowId,
      status: PeerVerificationStatus.PENDING,
      isDeleted: 0,
    },
    {
      $set: {
        status: PeerVerificationStatus.FAILED,
        failureReason: params.reason,
        photoUrl: params.photoUrl || null,
        location: toLocationPoint(params.latitude, params.longitude),
        capturedAt,
        colleagueId: params.colleagueId || null,
      },
    },
    { new: true }
  );
};

export const submitPeerVerificationPhoto = async (params: {
  peerVerificationId: string;
  colleagueId: string;
  photoUrl?: string | null;
  submitNote?: string | null;
  latitude: number;
  longitude: number;
}) => {
  const photoUrl = String(params.photoUrl || "").trim();
  const submitNote = String(params.submitNote || "").trim();
  if (!photoUrl && !submitNote) {
    throw fail("peer_verification.photo_or_note_required", StatusCodes.BAD_REQUEST);
  }

  const row = await PeerVerification.findOne({
    _id: params.peerVerificationId,
    assignedColleagueIds: params.colleagueId,
    isDeleted: 0,
  });

  if (!row) {
    throw fail("peer_verification.not_found", StatusCodes.NOT_FOUND);
  }
  if (row.status === PeerVerificationStatus.VERIFIED) {
    throw fail("peer_verification.already_verified", StatusCodes.BAD_REQUEST);
  }
  if (row.status !== PeerVerificationStatus.PENDING) {
    if (row.failureReason === PeerVerificationFailureReason.DEADLINE) {
      throw fail("peer_verification.deadline_passed", StatusCodes.BAD_REQUEST);
    }
    if (row.failureReason === PeerVerificationFailureReason.OUTSIDE_SITE) {
      throw fail("peer_verification.outside_site", StatusCodes.BAD_REQUEST);
    }
    if (row.failureReason === PeerVerificationFailureReason.CHECKED_OUT) {
      throw fail("peer_verification.guard_checked_out", StatusCodes.BAD_REQUEST);
    }
    throw fail("peer_verification.not_pending", StatusCodes.BAD_REQUEST);
  }
 /*  if (photoUrl) {
    await assertHumanPeerPhoto(photoUrl);
  } */
  const submitParams = {
    colleagueId: params.colleagueId,
    photoUrl: photoUrl || null,
    latitude: params.latitude,
    longitude: params.longitude,
  };
  if (row.deadlineAt && new Date() > new Date(row.deadlineAt)) {
    await rejectSubmittedPhoto(row, submitParams, PeerVerificationFailureReason.DEADLINE, "peer_verification.deadline_passed");
  }

  await rejectIfGuardCheckedOut(row, submitParams);

  const site = await User.findOne({ _id: row.siteId, isDeleted: 0 })
    .select("location allowedRadius name")
    .lean();
  const siteCoordinates = site?.location?.coordinates;
  const siteAllowedRadius = site?.allowedRadius;
  if (
    !siteCoordinates ||
    !Array.isArray(siteCoordinates) ||
    siteCoordinates.length !== 2 ||
    siteAllowedRadius === null ||
    siteAllowedRadius === undefined
  ) {
    throw fail("attendance.Site_location_or_allowed_radius_not_configured", StatusCodes.BAD_REQUEST);
  }

  const distanceInKm = calculateDistanceInKm(
    params.latitude,
    params.longitude,
    Number(siteCoordinates[1]),
    Number(siteCoordinates[0])
  );

  if (distanceInKm > Number(siteAllowedRadius)) {
    await rejectSubmittedPhoto(
      row,
      submitParams,
      PeerVerificationFailureReason.OUTSIDE_SITE,
      "peer_verification.outside_site"
    );
  }

  await rejectIfGuardCheckedOut(row, submitParams);

  const verified = await PeerVerification.findOneAndUpdate(
    { _id: row._id, status: PeerVerificationStatus.PENDING, isDeleted: 0 },
    {
      $set: {
        status: PeerVerificationStatus.VERIFIED,
        failureReason: null,
        colleagueId: params.colleagueId,
        photoUrl: photoUrl || null,
        submitNote: submitNote || null,
        location: toLocationPoint(params.latitude, params.longitude),
        capturedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!verified) {
    throw fail("peer_verification.not_pending", StatusCodes.CONFLICT);
  }

  const [guardUser, colleagueUser] = await Promise.all([
    User.findById(verified.guardId).select("name").lean(),
    User.findById(params.colleagueId).select("name").lean(),
  ]);

  await notifyPeerVerificationReviewers({
    senderId: params.colleagueId,
    companyId: String(verified.companyId),
    siteId: String(verified.siteId),
    guardId: String(verified.guardId),
    attendanceId: verified.attendanceId ? String(verified.attendanceId) : null,
    peerVerificationId: String(verified._id),
    notificationType: NotificationType.PEER_VERIFICATION_VERIFIED,
    contents: buildNotice("notice_verified_title", "notice_verified_body", {
      guardName: guardUser?.name || "Employee",
      colleagueName: colleagueUser?.name || "a colleague",
    }),
  });

  return verified;
};

const notifyFailure = async (
  row: {
    _id: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    siteId: mongoose.Types.ObjectId;
    guardId: mongoose.Types.ObjectId;
    attendanceId?: mongoose.Types.ObjectId | null;
    assignedBy?: mongoose.Types.ObjectId | null;
  },
  senderId: string,
  alwaysNotifyIds: string[] = [],
  reason?: PeerVerificationFailureReason
) => {
  const guardUser = await User.findById(row.guardId).select("name").lean();
  const bodyKey =
    reason === PeerVerificationFailureReason.DEADLINE
      ? "notice_deadline_body"
      : "notice_failed_body";
  await notifyPeerVerificationReviewers({
    senderId,
    companyId: String(row.companyId),
    siteId: String(row.siteId),
    guardId: String(row.guardId),
    attendanceId: row.attendanceId ? String(row.attendanceId) : null,
    peerVerificationId: String(row._id),
    notificationType: NotificationType.PEER_VERIFICATION_FAILED,
    contents: buildNotice("notice_failed_title", bodyKey, {
      guardName: guardUser?.name || "an employee",
    }),
    alwaysNotifyIds,
  });
};

const rejectSubmittedPhoto = async (
  row: { _id: mongoose.Types.ObjectId },
  params: {
    colleagueId: string;
    photoUrl?: string | null;
    latitude: number;
    longitude: number;
  },
  reason: PeerVerificationFailureReason,
  messageKey: string
): Promise<never> => {
  const failed = await markFailed({
    rowId: String(row._id),
    reason,
    photoUrl: params.photoUrl || null,
    latitude: params.latitude,
    longitude: params.longitude,
    colleagueId: params.colleagueId,
  });
  if (failed) {
    await notifyFailure(failed, params.colleagueId, [], reason);
  }
  throw fail(messageKey, StatusCodes.BAD_REQUEST);
};

const rejectIfGuardCheckedOut = async (
  row: {
    _id: mongoose.Types.ObjectId;
    attendanceId?: mongoose.Types.ObjectId | null;
    guardId: mongoose.Types.ObjectId;
  },
  params: {
    colleagueId: string;
    photoUrl?: string | null;
    latitude: number;
    longitude: number;
  }
) => {
  const attendance = row.attendanceId
    ? await Attendance.findOne({
        _id: row.attendanceId,
        userId: row.guardId,
        isDeleted: 0,
        checkIn: { $ne: null },
        checkOut: null,
      }).select("_id")
    : null;
  if (attendance) return;
  await rejectSubmittedPhoto(
    row,
    params,
    PeerVerificationFailureReason.CHECKED_OUT,
    "peer_verification.guard_checked_out"
  );
};

const assertHumanPeerPhoto = async (photoUrl: string) => {
  const normalized = String(photoUrl || "").trim().replace(/\\/g, "/");
  if (!normalized || normalized.includes("..") || !/\.(jpe?g|png|webp)$/i.test(normalized)) {
    throw fail("peer_verification.invalid_photo_path", StatusCodes.BAD_REQUEST);
  }
  await faceRecognitionService.validatePeerVerificationHumanImage(normalized);
};

export const markExpiredPeerVerifications = async () => {
  const now = new Date();
  for (let batch = 0; batch < 10; batch += 1) {
  const due = await PeerVerification.find({
    isDeleted: 0,
    status: PeerVerificationStatus.PENDING,
    deadlineAt: { $lte: now },
  })
    .select("_id")
    .limit(100)
    .lean();
  if (!due.length) break;

  for (const item of due) {
    const claimed = await PeerVerification.findOneAndUpdate(
      {
        _id: item._id,
        status: PeerVerificationStatus.PENDING,
        isDeleted: 0,
      },
      {
        $set: {
          status: PeerVerificationStatus.FAILED,
          failureReason: PeerVerificationFailureReason.DEADLINE,
        },
      },
      { new: true }
    );
    if (!claimed) continue;
    try {
      await notifyFailure(
        claimed,
        String(claimed.companyId),
        [String(claimed.companyId), String(claimed.assignedBy)],
        PeerVerificationFailureReason.DEADLINE
      );
    } catch (error) {
      console.error(`Failed to notify expired peer verification ${claimed._id}:`, error);
    }
  }
  }
};

const COMPANY_SIDE = [UserType.COMPANY, UserType.COMPANY_ROLE];

export const canActorClosePeerVerification = (actorType: number, creatorType: number) => {
  if (COMPANY_SIDE.includes(creatorType)) return COMPANY_SIDE.includes(actorType);
  if (creatorType === UserType.SITE_SUPERVISOR) return actorType === UserType.SITE_SUPERVISOR;
  if (creatorType === UserType.SITE_MANAGEMENT) return actorType === UserType.SITE_MANAGEMENT;
  return false;
};

export const mapPeerVerificationRow = (row: any) => ({
  _id: row._id,
  status: row.status,
  failureReason: row.failureReason ?? null,
  photoUrl: row.photoUrl ?? null,
  submitNote: row.submitNote ?? null,
  location: row.location?.coordinates?.length === 2 ? row.location : null,
  capturedAt: row.capturedAt ?? null,
  deadlineAt: row.deadlineAt,
  reviewNote: row.reviewNote ?? null,
  reviewedAt: row.reviewedAt ?? null,
  createdAt: row.createdAt,
  guard: row.guardId?._id ? { _id: row.guardId._id, name: row.guardId.name } : row.guardId,
  colleague: row.colleagueId?._id
    ? { _id: row.colleagueId._id, name: row.colleagueId.name }
    : null,
  assignedColleagues: Array.isArray(row.assignedColleagueIds)
    ? row.assignedColleagueIds
        .filter((user: any) => user?._id || user?.name)
        .map((user: any) => ({ _id: user._id, name: user.name }))
    : [],
  site: row.siteId?._id ? { _id: row.siteId._id, name: row.siteId.name } : row.siteId,
  shift: row.shiftId?._id
    ? {
        _id: row.shiftId._id,
        shiftName: row.shiftId.shiftName,
        startTime: row.shiftId.startTime,
        endTime: row.shiftId.endTime,
      }
    : null,
  assignedBy: row.assignedBy?._id
    ? { _id: row.assignedBy._id, name: row.assignedBy.name, userType: row.assignedBy.userType }
    : null,
});

export const peerVerificationPopulate = [
  { path: "guardId", select: "name" },
  { path: "colleagueId", select: "name" },
  { path: "assignedColleagueIds", select: "name" },
  { path: "siteId", select: "name" },
  { path: "shiftId", select: "shiftName startTime endTime" },
  { path: "assignedBy", select: "name userType" },
];
