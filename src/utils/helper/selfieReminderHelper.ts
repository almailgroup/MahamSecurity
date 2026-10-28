import moment from "moment-timezone";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Attendance } from "../../models/attendanceModel";
import { CompnaySetting } from "../../models/SettingModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import { User } from "../../models/userModel";
import { GuardGroup } from "../../models/guardGroupModel";
import { GuardGroupMember } from "../../models/guardGroupMemberModel";
import { Penalty } from "../../models/penaltyModel";
import { PenaltyOption } from "../../models/penaltyOptionModel";
import { Salary } from "../../models/salaryModel";
import {
  AttendanceApprovalStatus,
  DailyAttendanceStatus,
  DayFinalActionSource,
  NotificationType,
  PenaltySource,
  PenaltyStatus,
  SelfieReminderActionStatus,
  SelfieReminderHistoryEventType,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
  SelfieReminderSource,
  SelfieReminderStatus,
  SelfieReminderTargetType,
  UserType,
} from "../enum";
import {
  canCompanyActOnSelfieReminder,
  canSiteActOnSelfieReminder,
  hydrateSelfieReminderActorStatuses,
  isCompanySideSelfieActor,
  isSiteSupervisorSelfieActor,
} from "./selfieReminderApprovalStatusHelper";
import { getCompanyAttendanceTimezone } from "./userHelper";
import { sendNotification } from "../../controllers/notification/notificationController";
import { markDailyAttendanceAbsentForDate } from "./dailyAttendanceHelper";
import {
  applyHalfDayLeaveRejection,
  removePenaltyFromSalary,
} from "./attendanceApprovalRejectionHelper";
import { assertPenaltyAmountWithinSalaryLimit } from "./penaltySalaryLimitHelper";
import {
  getSiteSupervisorAssignedSiteIds,
  getSiteSupervisorUserIdsForSite,
} from "./siteSupervisorHelper";
import {
  companyLocalDayBoundsFromInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "./attendanceDateHelper";
import { sendNotificationToCompanyAndSupervisors } from "./notificationHelper";
import { getScheduledShiftWindow } from "./attendanceGraceHelper";
import {
  approveAttendanceAfterSelfieRevoke,
  clearSelfieSourcedDayFinalAction,
  isSelfieDayFinalAttendanceAction,
  mapSelfieActionToRejectionType,
  replaceAndStampDayFinalAction,
} from "./dayFinalActionHelper";
import { recordSelfieReminderActionHistory } from "./selfieReminderActionHistoryHelper";

const DEFAULT_SELFIE_REMINDER_COUNT = 0;
const DEFAULT_SELFIE_ACTION_TIMEOUT_MINUTES = 15;
const DEFAULT_SELFIE_WARNING_UPLOAD_MINUTES = 15;
const DEFAULT_SELFIE_RESEND_COOLDOWN_MINUTES = 30;
const EDGE_BUFFER_MINUTES = 5;
const MIN_GAP_MINUTES = 10;

export type ResolvedSelfieReminderSettings = {
  enabled: boolean;
  reminderCount: number;
  actionTimeoutMinutes: number;
  warningUploadMinutes: number;
  resendCooldownMinutes: number;
};

export const resolveSelfieReminderSettings = async (
  companyId: string | mongoose.Types.ObjectId,
  siteId?: string | mongoose.Types.ObjectId | null
): Promise<ResolvedSelfieReminderSettings> => {
  const companySetting = await CompnaySetting.findOne({
    companyId,
    isDeleted: 0,
  })
    .select(
      "selfieReminderEnabled selfieReminderCount selfieActionTimeoutMinutes selfieWarningUploadMinutes selfieReminderResendCooldownMinutes"
    )
    .lean();

  let enabled = companySetting?.selfieReminderEnabled === true;
  let reminderCount =
    companySetting?.selfieReminderCount !== undefined &&
    companySetting?.selfieReminderCount !== null
      ? Number(companySetting.selfieReminderCount)
      : DEFAULT_SELFIE_REMINDER_COUNT;
  let actionTimeoutMinutes =
    companySetting?.selfieActionTimeoutMinutes !== undefined &&
    companySetting?.selfieActionTimeoutMinutes !== null
      ? Number(companySetting.selfieActionTimeoutMinutes)
      : DEFAULT_SELFIE_ACTION_TIMEOUT_MINUTES;
  let warningUploadMinutes =
    companySetting?.selfieWarningUploadMinutes !== undefined &&
    companySetting?.selfieWarningUploadMinutes !== null
      ? Number(companySetting.selfieWarningUploadMinutes)
      : DEFAULT_SELFIE_WARNING_UPLOAD_MINUTES;
  let resendCooldownMinutes =
    companySetting?.selfieReminderResendCooldownMinutes !== undefined &&
    companySetting?.selfieReminderResendCooldownMinutes !== null
      ? Number(companySetting.selfieReminderResendCooldownMinutes)
      : DEFAULT_SELFIE_RESEND_COOLDOWN_MINUTES;

  if (siteId) {
    const site = await User.findOne({ _id: siteId, isDeleted: 0 })
      .select(
        "selfieReminderEnabled selfieReminderCount selfieActionTimeoutMinutes selfieWarningUploadMinutes selfieReminderResendCooldownMinutes"
      )
      .lean();
    if (site?.selfieReminderEnabled !== undefined && site?.selfieReminderEnabled !== null) {
      enabled = site.selfieReminderEnabled === true;
    }
    if (site?.selfieReminderCount !== undefined && site?.selfieReminderCount !== null) {
      reminderCount = Number(site.selfieReminderCount);
    }
    if (
      site?.selfieActionTimeoutMinutes !== undefined &&
      site?.selfieActionTimeoutMinutes !== null
    ) {
      actionTimeoutMinutes = Number(site.selfieActionTimeoutMinutes);
    }
    if (
      site?.selfieWarningUploadMinutes !== undefined &&
      site?.selfieWarningUploadMinutes !== null
    ) {
      warningUploadMinutes = Number(site.selfieWarningUploadMinutes);
    }
    if (
      site?.selfieReminderResendCooldownMinutes !== undefined &&
      site?.selfieReminderResendCooldownMinutes !== null
    ) {
      resendCooldownMinutes = Number(site.selfieReminderResendCooldownMinutes);
    }
  }

  return {
    enabled,
    reminderCount: Math.max(0, Math.min(20, Math.floor(reminderCount) || 0)),
    actionTimeoutMinutes: Math.max(
      1,
      Math.min(120, Math.floor(actionTimeoutMinutes) || DEFAULT_SELFIE_ACTION_TIMEOUT_MINUTES)
    ),
    warningUploadMinutes: Math.max(
      1,
      Math.min(120, Math.floor(warningUploadMinutes) || DEFAULT_SELFIE_WARNING_UPLOAD_MINUTES)
    ),
    resendCooldownMinutes: Math.max(
      1,
      Math.min(
        1440,
        Math.floor(resendCooldownMinutes) || DEFAULT_SELFIE_RESEND_COOLDOWN_MINUTES
      )
    ),
  };
};

/** Same-day shifts only; overnight (end <= start) is not supported. */
export const parseSameDayShiftWindow = (
  dateMoment: moment.Moment,
  startTime: string,
  endTime: string
): { shiftStart: moment.Moment; shiftEnd: moment.Moment } | null => {
  const [sh, sm] = String(startTime || "")
    .split(":")
    .map((v) => Number(v));
  const [eh, em] = String(endTime || "")
    .split(":")
    .map((v) => Number(v));
  if (
    [sh, sm, eh, em].some((n) => Number.isNaN(n)) ||
    sh < 0 ||
    eh < 0
  ) {
    return null;
  }

  const shiftStart = dateMoment.clone().hour(sh).minute(sm || 0).second(0).millisecond(0);
  const shiftEnd = dateMoment.clone().hour(eh).minute(em || 0).second(0).millisecond(0);

  // Overnight not supported
  if (!shiftEnd.isAfter(shiftStart)) {
    return null;
  }

  return { shiftStart, shiftEnd };
};

/**
 * Spread reminders across the full eligible window.
 * Window is split into N equal segments; one random minute is picked in each.
 * That keeps coverage over the whole shift (no early clustering) while staying random.
 * Consecutive picks also keep at least MIN_GAP_MINUTES apart.
 */
const pickRandomTimesInWindow = (
  windowStart: moment.Moment,
  windowEnd: moment.Moment,
  count: number
): Date[] => {
  const startMs = windowStart.valueOf();
  const endMs = windowEnd.valueOf();
  if (endMs <= startMs || count <= 0) return [];

  const spanMinutes = Math.floor((endMs - startMs) / 60000);
  if (spanMinutes < 1) return [];

  // Max reminders that can fit with the minimum gap (first at minute 0).
  const maxByGap = Math.floor(spanMinutes / Math.max(1, MIN_GAP_MINUTES)) + 1;
  const slotsNeeded = Math.min(count, maxByGap);

  if (slotsNeeded === 1) {
    const offsetMin = Math.floor(Math.random() * (spanMinutes + 1));
    return [new Date(startMs + offsetMin * 60000)];
  }

  const times: number[] = [];

  for (let i = 0; i < slotsNeeded; i++) {
    const segStartMin = Math.floor((i * spanMinutes) / slotsNeeded);
    const segEndMinExclusive = Math.floor(((i + 1) * spanMinutes) / slotsNeeded);
    let lo = segStartMin;
    let hi = i === slotsNeeded - 1 ? spanMinutes : Math.max(segStartMin, segEndMinExclusive - 1);

    if (times.length > 0) {
      const prevOffsetMin = Math.round((times[times.length - 1] - startMs) / 60000);
      lo = Math.max(lo, prevOffsetMin + MIN_GAP_MINUTES);
    }

    if (lo > hi) {
      // Segment collapsed after gap enforcement — place at next valid minute if still in window.
      if (lo <= spanMinutes) {
        times.push(startMs + lo * 60000);
      }
      continue;
    }

    const offsetMin = lo + Math.floor(Math.random() * (hi - lo + 1));
    times.push(startMs + offsetMin * 60000);
  }

  return times.sort((a, b) => a - b).map((ms) => new Date(ms));
};

export const ensureSelfieReminderSlotsForCheckIn = async (params: {
  attendanceId: string | mongoose.Types.ObjectId;
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  schedulingId: string | mongoose.Types.ObjectId;
  checkInAt: Date;
}): Promise<void> => {
  const { attendanceId, guardId, companyId, schedulingId, checkInAt } = params;

  const scheduling = await Scheduling.findOne({
    _id: schedulingId,
    isDeleted: 0,
  })
    .select("siteManagementId shiftId fromDate toDate isCancel")
    .lean();

  if (!scheduling?.siteManagementId || !scheduling?.shiftId || scheduling.isCancel === 2) {
    return;
  }

  const settings = await resolveSelfieReminderSettings(companyId, String(scheduling.siteManagementId));
  if (!settings.enabled || settings.reminderCount <= 0) {
    return;
  }

  const shift = await Shifting.findOne({
    _id: scheduling.shiftId,
    isDeleted: 0,
  })
    .select("startTime endTime")
    .lean();
  if (!shift?.startTime || !shift?.endTime) {
    return;
  }

  const zone = resolveAttendanceZone(await getCompanyAttendanceTimezone(String(companyId)));
  const checkInLocal = moment.tz(checkInAt, zone);
  const dayStart = checkInLocal.clone().startOf("day");
  const dayEnd = checkInLocal.clone().endOf("day");

  const window = parseSameDayShiftWindow(dayStart, shift.startTime, shift.endTime);
  if (!window) {
    return;
  }

  const { shiftStart, shiftEnd } = window;
  if (checkInLocal.isAfter(shiftEnd)) {
    return;
  }

  let dailyAttendance = await DailyAttendance.findOne({
    assigneeId: guardId,
    companyId,
    date: { $gte: dayStart.toDate(), $lte: dayEnd.toDate() },
    isDeleted: 0,
  }).select("_id");

  if (!dailyAttendance) {
    return;
  }

  const existingScheduled = await SelfieReminderRequest.countDocuments({
    dailyAttendanceId: dailyAttendance._id,
    attendanceId,
    source: SelfieReminderSource.SCHEDULED,
    isDeleted: 0,
  });
  if (existingScheduled > 0) {
    return;
  }

  const windowStart = moment.max(
    checkInLocal.clone().add(EDGE_BUFFER_MINUTES, "minutes"),
    shiftStart.clone().add(EDGE_BUFFER_MINUTES, "minutes")
  );
  const windowEnd = shiftEnd.clone().subtract(EDGE_BUFFER_MINUTES, "minutes");
  if (!windowEnd.isAfter(windowStart)) {
    return;
  }

  const times = pickRandomTimesInWindow(
    windowStart,
    windowEnd,
    settings.reminderCount
  );
  if (!times.length) {
    return;
  }

  await SelfieReminderRequest.insertMany(
    times.map((scheduledAt) => ({
      dailyAttendanceId: dailyAttendance!._id,
      companyId,
      siteId: scheduling.siteManagementId,
      guardId,
      schedulingId,
      shiftId: scheduling.shiftId,
      attendanceId,
      scheduledAt,
      source: SelfieReminderSource.SCHEDULED,
      status: SelfieReminderStatus.PENDING,
      actionTimeoutMinutes: settings.actionTimeoutMinutes,
      warningGraceMinutes: settings.warningUploadMinutes,
      actionStatus: SelfieReminderActionStatus.PENDING,
      siteStatus: AttendanceApprovalStatus.PENDING,
      companyStatus: AttendanceApprovalStatus.PENDING,
      isDeleted: 0,
    }))
  );
};

/** True when scheduled shift end has passed (guard may still be checked in). */
export const isSelfieShiftCompleted = async (params: {
  companyId: string | mongoose.Types.ObjectId;
  shiftId?: string | mongoose.Types.ObjectId | null;
  checkIn?: Date | null;
}): Promise<boolean> => {
  if (!params.shiftId || !params.checkIn) return false;
  const companyTz = await getCompanyAttendanceTimezone(String(params.companyId));
  const shiftWindow = await getScheduledShiftWindow(
    params.shiftId,
    companyTz,
    moment.utc(params.checkIn)
  );
  if (!shiftWindow?.shiftEnd) return false;
  return moment.utc().isAfter(shiftWindow.shiftEnd);
};

export const sendDueSelfieReminders = async (): Promise<void> => {
  const now = new Date();
  const due = await SelfieReminderRequest.find({
    isDeleted: 0,
    status: SelfieReminderStatus.PENDING,
    scheduledAt: { $lte: now },
  })
    .limit(100)
    .lean();

  for (const row of due) {
    const attendance = await Attendance.findOne({
      _id: row.attendanceId,
      isDeleted: 0,
    })
      .select("checkIn checkOut")
      .lean();

    if (!attendance?.checkIn || attendance.checkOut) {
      await SelfieReminderRequest.updateOne(
        { _id: row._id, status: SelfieReminderStatus.PENDING },
        { $set: { isDeleted: 1 } }
      );
      continue;
    }

    // Shift ended but still checked in — do not send; drop the pending slot.
    if (
      await isSelfieShiftCompleted({
        companyId: row.companyId,
        shiftId: row.shiftId,
        checkIn: attendance.checkIn,
      })
    ) {
      await SelfieReminderRequest.updateOne(
        { _id: row._id, status: SelfieReminderStatus.PENDING },
        { $set: { isDeleted: 1 } }
      );
      continue;
    }

    const timeoutMinutes =
      row.actionTimeoutMinutes && row.actionTimeoutMinutes > 0
        ? row.actionTimeoutMinutes
        : DEFAULT_SELFIE_ACTION_TIMEOUT_MINUTES;
    const sentAt = new Date();
    const deadlineAt = new Date(sentAt.getTime() + timeoutMinutes * 60 * 1000);

    const claimed = await SelfieReminderRequest.findOneAndUpdate(
      {
        _id: row._id,
        status: SelfieReminderStatus.PENDING,
        isDeleted: 0,
      },
      {
        $set: {
          status: SelfieReminderStatus.SENT,
          sentAt,
          deadlineAt,
        },
      },
      { new: true }
    );

    if (!claimed) continue;

    try {
      const notification: any = await sendNotification({
        senderId: String(row.companyId),
        recipientId: String(row.guardId),
        notificationType: NotificationType.SELFIE_REMINDER,
        message: `Please upload your selfie within ${timeoutMinutes} minutes.`,
        attendanceId: row.attendanceId ? String(row.attendanceId) : undefined,
        siteManagementId: String(row.siteId),
        selfieReminderId: String(claimed._id),
      });

      if (notification?._id) {
        await SelfieReminderRequest.updateOne(
          { _id: claimed._id },
          { $set: { notificationId: notification._id } }
        );
      }
    } catch (error) {
      await SelfieReminderRequest.updateOne(
        { _id: claimed._id, status: SelfieReminderStatus.SENT },
        {
          $set: {
            status: SelfieReminderStatus.PENDING,
            sentAt: null,
            deadlineAt: null,
          },
        }
      );
      console.error(`Failed to send selfie reminder ${claimed._id}:`, error);
    }
  }
};

const resolveTimeoutMinutes = (row: { actionTimeoutMinutes?: number | null }) =>
  row.actionTimeoutMinutes && row.actionTimeoutMinutes > 0
    ? row.actionTimeoutMinutes
    : DEFAULT_SELFIE_ACTION_TIMEOUT_MINUTES;

/** Upload window after warning. Falls back to first-window timeout for older rows. */
export const resolveWarningGraceMinutes = (row: {
  warningGraceMinutes?: number | null;
  actionTimeoutMinutes?: number | null;
}) =>
  row.warningGraceMinutes && row.warningGraceMinutes > 0
    ? row.warningGraceMinutes
    : resolveTimeoutMinutes(row);

const fail = (message: string, statusCode: number) =>
  Object.assign(new Error(message), { statusCode });

const resolvePenaltySalaryMonthYear = (penaltyDate: Date, timezone: string) => {
  const local = moment.tz(penaltyDate, timezone);
  return { month: local.month() + 1, year: local.year() };
};

const noSelfieUploadedFilter = {
  $or: [
    { selfieImageUrl: { $exists: false } },
    { selfieImageUrl: null },
    { selfieImageUrl: "" },
  ],
};

/** Prefer the user who sent the reminder; fall back to company id. */
const resolveSelfieReminderSenderId = (row: {
  requestedBy?: mongoose.Types.ObjectId | string | null;
  companyId: mongoose.Types.ObjectId | string;
}) => String(row.requestedBy || row.companyId);

const resolveGuardName = async (
  guardId: mongoose.Types.ObjectId | string
): Promise<string> => {
  const guard = await User.findById(guardId).select("name").lean();
  return guard?.name || "Employee";
};

const buildSelfieReviewNotificationBase = async (row: {
  _id: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  siteId: mongoose.Types.ObjectId | string;
  attendanceId?: mongoose.Types.ObjectId | string | null;
  requestedBy?: mongoose.Types.ObjectId | string | null;
}, message: string, notificationType: NotificationType) => ({
  senderId: resolveSelfieReminderSenderId(row),
  notificationType,
  message,
  attendanceId: row.attendanceId ? String(row.attendanceId) : undefined,
  siteManagementId: String(row.siteId),
  selfieReminderId: String(row._id),
});

/** Notify site supervisors only (company waits for SS act or timeout). */
export const notifySelfieReminderToSiteSupervisors = async (row: {
  _id: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  siteId: mongoose.Types.ObjectId | string;
  attendanceId?: mongoose.Types.ObjectId | string | null;
  requestedBy?: mongoose.Types.ObjectId | string | null;
}): Promise<void> => {
  const guardName = await resolveGuardName(row.guardId);
  const base = await buildSelfieReviewNotificationBase(
    row,
    `Selfie reminder for ${guardName} missed the deadline and needs supervisor review.`,
    NotificationType.SELFIE_REMINDER_NEEDS_REVIEW
  );
  const siteSupervisorIds = await getSiteSupervisorUserIdsForSite(
    row.siteId,
    row.companyId
  );
  for (const supervisorId of siteSupervisorIds) {
    if (String(supervisorId) === String(base.senderId)) continue;
    await sendNotification({
      ...base,
      recipientId: supervisorId,
      siteSupervisorId: supervisorId,
    });
  }
};

/** Notify company (and company-role supervisors) that a case needs final decision. */
export const notifySelfieReminderToCompany = async (
  row: {
    _id: mongoose.Types.ObjectId | string;
    guardId: mongoose.Types.ObjectId | string;
    companyId: mongoose.Types.ObjectId | string;
    siteId: mongoose.Types.ObjectId | string;
    attendanceId?: mongoose.Types.ObjectId | string | null;
    requestedBy?: mongoose.Types.ObjectId | string | null;
  },
  options?: { escalated?: boolean; message?: string }
): Promise<void> => {
  const guardName = await resolveGuardName(row.guardId);
  const escalated = options?.escalated === true;
  const message =
    options?.message ||
    (escalated
      ? `Selfie reminder for ${guardName} was escalated to the company (no site supervisor response in time, or none assigned).`
      : `Selfie reminder for ${guardName} was reviewed by site supervisor and needs company decision.`);
  const base = await buildSelfieReviewNotificationBase(
    row,
    message,
    escalated
      ? NotificationType.SELFIE_REMINDER_ESCALATED
      : NotificationType.SELFIE_REMINDER_NEEDS_REVIEW
  );
  await sendNotificationToCompanyAndSupervisors(
    String(row.companyId),
    base,
    "attendance"
  );
};

const recordSelfieEscalationHistory = async (row: {
  _id: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  siteId: mongoose.Types.ObjectId | string;
  schedulingId?: mongoose.Types.ObjectId | string | null;
  sentAt?: Date | null;
  scheduledAt?: Date | null;
  escalatedAt: Date;
  remark: string;
}) => {
  try {
    const zone = resolveAttendanceZone(
      await getCompanyAttendanceTimezone(String(row.companyId))
    );
    const dayRef = moment.tz(row.sentAt || row.scheduledAt || row.escalatedAt, zone);
    await recordSelfieReminderActionHistory({
      companyId: row.companyId,
      guardId: row.guardId,
      siteManagementId: row.siteId,
      schedulingId: row.schedulingId ?? null,
      shiftDate: dayRef.clone().startOf("day").toDate(),
      selfieReminderId: row._id,
      eventType: SelfieReminderHistoryEventType.ESCALATED,
      remark: row.remark,
      performedBy: row.companyId,
      performedAt: row.escalatedAt,
    });
  } catch (historyError) {
    console.error("Failed to record selfie escalation history:", historyError);
  }
};

/** After MISSED / REASON_SUBMITTED: route to SS with timer, or escalate immediately if no SS. */
export const finalizeMissedSelfieRouting = async (
  claimed: InstanceType<typeof SelfieReminderRequest>
): Promise<void> => {
  const settings = await resolveSelfieReminderSettings(
    claimed.companyId,
    claimed.siteId
  );
  const reviewMinutes = settings.warningUploadMinutes;
  const now = new Date();
  const supervisors = await getSiteSupervisorUserIdsForSite(
    claimed.siteId,
    claimed.companyId
  );

  if (!supervisors.length) {
    claimed.siteStatus = AttendanceApprovalStatus.ESCALATED;
    claimed.companyStatus = AttendanceApprovalStatus.PENDING;
    claimed.escalatedAt = now;
    claimed.supervisorReviewDeadlineAt = null;
    claimed.warningGraceMinutes = reviewMinutes;
    await claimed.save();
    await recordSelfieEscalationHistory({
      _id: claimed._id,
      companyId: claimed.companyId,
      guardId: claimed.guardId,
      siteId: claimed.siteId,
      schedulingId: claimed.schedulingId,
      sentAt: claimed.sentAt,
      scheduledAt: claimed.scheduledAt,
      escalatedAt: now,
      remark: "Escalated to company: no active site supervisor assigned.",
    });
    await notifySelfieReminderToCompany(claimed, {
      escalated: true,
      message: `Selfie reminder for ${(await resolveGuardName(claimed.guardId))} was escalated to the company (no site supervisor assigned).`,
    });
    return;
  }

  const deadline = new Date(now.getTime() + reviewMinutes * 60 * 1000);
  claimed.siteStatus = AttendanceApprovalStatus.PENDING;
  claimed.companyStatus = AttendanceApprovalStatus.PENDING;
  claimed.supervisorReviewDeadlineAt = deadline;
  claimed.escalatedAt = null;
  claimed.warningGraceMinutes = reviewMinutes;
  await claimed.save();
  await notifySelfieReminderToSiteSupervisors(claimed);
};

/** SENT past deadline (or shift end) → MISSED; forward to SS or escalate. */
export const markMissedSelfieReminders = async (): Promise<void> => {
  const now = new Date();

  const dueForMiss = await SelfieReminderRequest.find({
    isDeleted: 0,
    status: {
      $in: [SelfieReminderStatus.SENT, SelfieReminderStatus.WARNING],
    },
    deadlineAt: { $lte: now },
    ...noSelfieUploadedFilter,
  })
    .limit(200)
    .select(
      "_id guardId companyId siteId attendanceId schedulingId deadlineAt requestedBy status sentAt scheduledAt"
    );

  for (const row of dueForMiss) {
    const claimed = await SelfieReminderRequest.findOneAndUpdate(
      {
        _id: row._id,
        isDeleted: 0,
        status: {
          $in: [SelfieReminderStatus.SENT, SelfieReminderStatus.WARNING],
        },
      },
      {
        $set: {
          status: SelfieReminderStatus.MISSED,
          actionStatus: SelfieReminderActionStatus.PENDING,
          siteStatus: AttendanceApprovalStatus.PENDING,
          companyStatus: AttendanceApprovalStatus.PENDING,
          // Clear legacy warning-grace fields (no longer used).
          warningAt: null,
          graceDeadlineAt: null,
        },
      },
      { new: true }
    );

    if (!claimed) continue;

    try {
      await finalizeMissedSelfieRouting(claimed);
    } catch (error) {
      console.error(
        `Failed to route missed selfie reminder ${claimed._id}:`,
        error
      );
    }
  }

  // Still checked in after shift end with an open reminder → mark missed.
  const openAfterShift = await SelfieReminderRequest.find({
    isDeleted: 0,
    status: {
      $in: [SelfieReminderStatus.SENT, SelfieReminderStatus.WARNING],
    },
    ...noSelfieUploadedFilter,
  })
    .limit(200)
    .select(
      "_id companyId siteId guardId attendanceId schedulingId shiftId requestedBy sentAt scheduledAt"
    );

  for (const openRow of openAfterShift) {
    const attendance = await Attendance.findOne({
      _id: openRow.attendanceId,
      isDeleted: 0,
    })
      .select("checkIn checkOut")
      .lean();
    if (!attendance?.checkIn || attendance.checkOut) continue;
    const shiftDone = await isSelfieShiftCompleted({
      companyId: openRow.companyId,
      shiftId: openRow.shiftId,
      checkIn: attendance.checkIn,
    });
    if (!shiftDone) continue;
    const claimed = await SelfieReminderRequest.findOneAndUpdate(
      {
        _id: openRow._id,
        status: {
          $in: [SelfieReminderStatus.SENT, SelfieReminderStatus.WARNING],
        },
        isDeleted: 0,
      },
      {
        $set: {
          status: SelfieReminderStatus.MISSED,
          actionStatus: SelfieReminderActionStatus.PENDING,
          siteStatus: AttendanceApprovalStatus.PENDING,
          companyStatus: AttendanceApprovalStatus.PENDING,
        },
      },
      { new: true }
    );
    if (!claimed) continue;
    try {
      await finalizeMissedSelfieRouting(claimed);
    } catch (error) {
      console.error(
        `Failed to route missed selfie after shift end ${claimed._id}:`,
        error
      );
    }
  }

  await escalateTimedOutSelfieSupervisorReviews();
};

const escalateSelfieRowToCompany = async (
  row: {
    _id: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    guardId: mongoose.Types.ObjectId;
    siteId: mongoose.Types.ObjectId;
    schedulingId?: mongoose.Types.ObjectId | null;
    sentAt?: Date | null;
    scheduledAt?: Date | null;
  },
  now: Date,
  remark: string
): Promise<void> => {
  const claimed = await SelfieReminderRequest.findOneAndUpdate(
    {
      _id: row._id,
      isDeleted: 0,
      siteStatus: AttendanceApprovalStatus.PENDING,
      companyStatus: AttendanceApprovalStatus.PENDING,
    },
    {
      $set: {
        siteStatus: AttendanceApprovalStatus.ESCALATED,
        escalatedAt: now,
        supervisorReviewDeadlineAt: null,
      },
    },
    { new: true }
  );
  if (!claimed) return;

  await recordSelfieEscalationHistory({
    _id: claimed._id,
    companyId: claimed.companyId,
    guardId: claimed.guardId,
    siteId: claimed.siteId,
    schedulingId: claimed.schedulingId,
    sentAt: claimed.sentAt,
    scheduledAt: claimed.scheduledAt,
    escalatedAt: now,
    remark,
  });

  try {
    await notifySelfieReminderToCompany(claimed, {
      escalated: true,
      message: `Selfie reminder for ${(await resolveGuardName(claimed.guardId))} was escalated to the company because the site supervisor did not respond within the allotted time.`,
    });
  } catch (error) {
    console.error(
      `Failed to notify company after selfie SS timeout ${claimed._id}:`,
      error
    );
  }
};

/**
 * Site-pending past supervisorReviewDeadlineAt → escalate to company.
 * Also repairs legacy MISSED rows that never got an SS review deadline.
 */
export const escalateTimedOutSelfieSupervisorReviews = async (): Promise<void> => {
  const now = new Date();
  const due = await SelfieReminderRequest.find({
    isDeleted: 0,
    status: {
      $in: [SelfieReminderStatus.MISSED, SelfieReminderStatus.REASON_SUBMITTED],
    },
    siteStatus: AttendanceApprovalStatus.PENDING,
    companyStatus: AttendanceApprovalStatus.PENDING,
    supervisorReviewDeadlineAt: { $type: "date", $lte: now },
  })
    .limit(200)
    .select(
      "_id guardId companyId siteId attendanceId schedulingId requestedBy sentAt scheduledAt"
    );

  for (const row of due) {
    await escalateSelfieRowToCompany(
      row,
      now,
      "Escalated to company: site supervisor did not respond within the allotted time."
    );
  }

  // Stuck rows: marked missed / reason but never given an SS review deadline.
  const orphans = await SelfieReminderRequest.find({
    isDeleted: 0,
    status: {
      $in: [SelfieReminderStatus.MISSED, SelfieReminderStatus.REASON_SUBMITTED],
    },
    siteStatus: AttendanceApprovalStatus.PENDING,
    companyStatus: AttendanceApprovalStatus.PENDING,
    $or: [
      { supervisorReviewDeadlineAt: null },
      { supervisorReviewDeadlineAt: { $exists: false } },
    ],
  })
    .limit(200)
    .select(
      "_id guardId companyId siteId attendanceId schedulingId requestedBy sentAt scheduledAt deadlineAt updatedAt"
    );

  for (const row of orphans) {
    const settings = await resolveSelfieReminderSettings(row.companyId, row.siteId);
    const baseAt = row.deadlineAt || row.sentAt || row.updatedAt || now;
    const ssWindowEnd = new Date(
      new Date(baseAt).getTime() + settings.warningUploadMinutes * 60 * 1000
    );

    if (ssWindowEnd <= now) {
      // Guard deadline + SS window already over — escalate now.
      await escalateSelfieRowToCompany(
        row,
        now,
        "Escalated to company: site supervisor review window elapsed (repaired missing SS deadline)."
      );
      continue;
    }

    // Still within SS window — set deadline and notify supervisors.
    try {
      await finalizeMissedSelfieRouting(row as InstanceType<typeof SelfieReminderRequest>);
    } catch (error) {
      console.error(
        `Failed to backfill selfie SS routing for ${row._id}:`,
        error
      );
    }
  }
};

type CheckedInGuardContext = {
  guardId: string;
  attendanceId: mongoose.Types.ObjectId;
  schedulingId: mongoose.Types.ObjectId;
  siteId: mongoose.Types.ObjectId;
  shiftId?: mongoose.Types.ObjectId | null;
  checkIn: Date;
  dailyAttendanceId: mongoose.Types.ObjectId;
  actionTimeoutMinutes: number;
  warningGraceMinutes: number;
  resendCooldownMinutes: number;
};

const loadCheckedInGuardContext = async (
  guardId: string,
  companyId: string
): Promise<CheckedInGuardContext> => {
  const attendance = await Attendance.findOne({
    userId: guardId,
    isDeleted: 0,
    checkIn: { $ne: null },
    checkOut: null,
  })
    .sort({ checkIn: -1 })
    .select("_id schedulingId checkIn userId");

  if (!attendance?.checkIn) {
    throw fail("selfie_reminder.guard_not_checked_in", StatusCodes.NOT_FOUND);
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

  if (String(scheduling.companyId) !== String(companyId)) {
    throw fail("selfie_reminder.guard_not_checked_in", StatusCodes.NOT_FOUND);
  }

  if (
    await isSelfieShiftCompleted({
      companyId,
      shiftId: scheduling.shiftId ? String(scheduling.shiftId) : null,
      checkIn: attendance.checkIn as Date,
    })
  ) {
    throw fail("selfie_reminder.shift_already_completed", StatusCodes.BAD_REQUEST);
  }

  const settings = await resolveSelfieReminderSettings(
    companyId,
    String(scheduling.siteManagementId)
  );
  const zone = resolveAttendanceZone(await getCompanyAttendanceTimezone(String(companyId)));
  const checkInLocal = moment.tz(attendance.checkIn, zone);
  const dayStart = checkInLocal.clone().startOf("day");
  const dayEnd = checkInLocal.clone().endOf("day");

  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: guardId,
    companyId,
    date: { $gte: dayStart.toDate(), $lte: dayEnd.toDate() },
    isDeleted: 0,
  }).select("_id");

  if (!dailyAttendance) {
    throw fail("attendance.daily_attendance_not_found", StatusCodes.NOT_FOUND);
  }

  return {
    guardId: String(guardId),
    attendanceId: attendance._id as mongoose.Types.ObjectId,
    schedulingId: new mongoose.Types.ObjectId(String(attendance.schedulingId)),
    siteId: new mongoose.Types.ObjectId(String(scheduling.siteManagementId)),
    shiftId: scheduling.shiftId
      ? new mongoose.Types.ObjectId(String(scheduling.shiftId))
      : null,
    checkIn: attendance.checkIn as Date,
    dailyAttendanceId: dailyAttendance._id as mongoose.Types.ObjectId,
    actionTimeoutMinutes: settings.actionTimeoutMinutes,
    warningGraceMinutes: settings.warningUploadMinutes,
    resendCooldownMinutes: settings.resendCooldownMinutes,
  };
};

const assertNoRecentReminder = async (
  guardId: string,
  companyId: string,
  cooldownMinutes: number
) => {
  const minutes =
    cooldownMinutes > 0 ? cooldownMinutes : DEFAULT_SELFIE_RESEND_COOLDOWN_MINUTES;
  const cooldownMs = minutes * 60 * 1000;
  const recentSent = await SelfieReminderRequest.findOne({
    guardId,
    companyId,
    isDeleted: 0,
    status: {
      $in: [
        SelfieReminderStatus.SENT,
        SelfieReminderStatus.REASON_SUBMITTED,
      ],
    },
    sentAt: { $gte: new Date(Date.now() - cooldownMs) },
  })
    .select("_id")
    .lean();

  if (recentSent) {
    throw fail("selfie_reminder.already_sent_within_cooldown", StatusCodes.TOO_MANY_REQUESTS);
  }
};

const createAndNotifySelfieReminder = async (params: {
  context: CheckedInGuardContext;
  companyId: string;
  senderId: string;
  senderUserType: number;
  targetType: SelfieReminderTargetType;
  targetId?: string | null;
  targetIds?: string[] | null;
}): Promise<string> => {
  const { context, companyId, senderId, senderUserType, targetType, targetId, targetIds } =
    params;
  await assertNoRecentReminder(
    context.guardId,
    companyId,
    context.resendCooldownMinutes
  );

  const sentAt = new Date();
  const timeoutMinutes = context.actionTimeoutMinutes;
  const deadlineAt = new Date(sentAt.getTime() + timeoutMinutes * 60 * 1000);

  const row = await SelfieReminderRequest.create({
    dailyAttendanceId: context.dailyAttendanceId,
    companyId,
    siteId: context.siteId,
    guardId: context.guardId,
    schedulingId: context.schedulingId,
    shiftId: context.shiftId,
    attendanceId: context.attendanceId,
    scheduledAt: sentAt,
    sentAt,
    deadlineAt,
    source: SelfieReminderSource.MANUAL,
    status: SelfieReminderStatus.SENT,
    actionTimeoutMinutes: timeoutMinutes,
    warningGraceMinutes: context.warningGraceMinutes,
    actionStatus: SelfieReminderActionStatus.PENDING,
    siteStatus: AttendanceApprovalStatus.PENDING,
    companyStatus: AttendanceApprovalStatus.PENDING,
    requestedBy: senderId,
    requestedByUserType: senderUserType,
    targetType,
    targetId: targetId || null,
    targetIds: targetIds?.length ? targetIds : null,
    isDeleted: 0,
  });

  try {
    const notification: any = await sendNotification({
      senderId,
      recipientId: context.guardId,
      notificationType: NotificationType.SELFIE_REMINDER,
      message: `Please upload your selfie within ${timeoutMinutes} minutes.`,
      attendanceId: String(context.attendanceId),
      siteManagementId: String(context.siteId),
      selfieReminderId: String(row._id),
    });
    if (notification?._id) {
      row.notificationId = notification._id as any;
      await row.save();
    }
  } catch (error) {
    await SelfieReminderRequest.deleteOne({ _id: row._id });
    throw error;
  }

  return String(row._id);
};

const resolveAllowedSiteIds = async (params: {
  companyId: string;
  actorUserType: number;
  actorId: string;
}): Promise<string[] | null> => {
  if (
    params.actorUserType === UserType.SITE_MANAGEMENT ||
    params.actorUserType === UserType.SITE_SUPERVISOR
  ) {
    if (params.actorUserType === UserType.SITE_MANAGEMENT) {
      return [String(params.actorId)];
    }
    const ids = await getSiteSupervisorAssignedSiteIds(params.actorId, params.companyId);
    return ids.map(String);
  }
  return null;
};

const listCheckedInGuardIdsAtSites = async (
  companyId: string,
  siteIds: string[]
): Promise<string[]> => {
  if (!siteIds.length) return [];

  const schedules = await Scheduling.find({
    companyId,
    siteManagementId: { $in: siteIds },
    isDeleted: 0,
    isCancel: { $ne: 2 },
  })
    .select("_id")
    .lean();

  const scheduleIds = schedules.map((s) => s._id);
  if (!scheduleIds.length) return [];

  const attendances = await Attendance.find({
    isDeleted: 0,
    checkIn: { $ne: null },
    checkOut: null,
    schedulingId: { $in: scheduleIds },
  })
    .select("userId")
    .lean();

  return Array.from(new Set(attendances.map((a) => String(a.userId)).filter(Boolean)));
};

/** Currently checked-in guards in actor scope (for One guard / Guard group pickers). */
export const listCheckedInGuardsForSelfieReminder = async (params: {
  companyId: string;
  actorUserType: number;
  actorId: string;
}): Promise<{ _id: string; name: string }[]> => {
  const allowedSites = await resolveAllowedSiteIds(params);

  let guardIds: string[] = [];
  if (allowedSites) {
    guardIds = await listCheckedInGuardIdsAtSites(params.companyId, allowedSites);
  } else {
    const schedules = await Scheduling.find({
      companyId: params.companyId,
      isDeleted: 0,
      isCancel: { $ne: 2 },
    })
      .select("_id")
      .lean();
    const scheduleIds = schedules.map((s) => s._id);
    if (scheduleIds.length) {
      const openAttendances = await Attendance.find({
        isDeleted: 0,
        checkIn: { $ne: null },
        checkOut: null,
        schedulingId: { $in: scheduleIds },
      })
        .select("userId")
        .lean();
      guardIds = Array.from(
        new Set(openAttendances.map((a) => String(a.userId)).filter(Boolean))
      );
    }
  }

  if (!guardIds.length) return [];

  // Exclude guards whose shift already ended (even if still checked in).
  const eligibleGuardIds: string[] = [];
  for (const guardId of guardIds) {
    try {
      await loadCheckedInGuardContext(guardId, params.companyId);
      eligibleGuardIds.push(guardId);
    } catch {
      // not checked in / shift completed / no daily attendance
    }
  }
  if (!eligibleGuardIds.length) return [];

  const guards = await User.find({
    _id: { $in: eligibleGuardIds },
    companyId: params.companyId,
    userType: UserType.GUARD,
    isDeleted: 0,
    isActive: 1,
  })
    .select("_id name")
    .sort({ name: 1 })
    .lean();

  return guards.map((guard) => ({
    _id: String(guard._id),
    name: String(guard.name || ""),
  }));
};

export const sendSelfieRemindersByTarget = async (params: {
  companyId: string;
  senderId: string;
  actorUserType: number;
  actorId: string;
  targetType: SelfieReminderTargetType;
  targetId?: string | null;
  siteIds?: string[] | null;
  guardIds?: string[] | null;
  groupIds?: string[] | null;
}): Promise<{ reminderIds: string[]; sentCount: number; skippedCount: number }> => {
  const allowedSites = await resolveAllowedSiteIds(params);
  let guardIds: string[] = [];
  let targetId: string | null = params.targetId || null;
  let targetIds: string[] | null = null;

  if (params.targetType === SelfieReminderTargetType.GUARD) {
    const requestedIds = Array.from(
      new Set(
        [...(params.guardIds || []), params.targetId || ""]
          .map(String)
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      )
    );
    if (!requestedIds.length) {
      throw fail("selfie_reminder.guards_required", StatusCodes.BAD_REQUEST);
    }
    const guards = await User.find({
      _id: { $in: requestedIds },
      userType: UserType.GUARD,
      companyId: params.companyId,
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    if (!guards.length) throw fail("guard.guard_not_found", StatusCodes.NOT_FOUND);
    guardIds = guards.map((guard) => String(guard._id));
    targetId = guardIds.length === 1 ? guardIds[0] : null;
    targetIds = guardIds.length > 1 ? guardIds : null;
  } else if (params.targetType === SelfieReminderTargetType.GUARD_GROUP) {
    const requestedGroupIds = Array.from(
      new Set(
        [...(params.groupIds || []), params.targetId || ""]
          .map(String)
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      )
    );
    if (!requestedGroupIds.length) {
      throw fail("selfie_reminder.group_ids_required", StatusCodes.BAD_REQUEST);
    }

    const groups = await GuardGroup.find({
      _id: { $in: requestedGroupIds },
      companyId: params.companyId,
      isDeleted: false,
    })
      .select("_id")
      .lean();
    if (!groups.length) throw fail("guard_group.not_found", StatusCodes.NOT_FOUND);

    const resolvedGroupIds = groups.map((group) => String(group._id));
    targetId = resolvedGroupIds.length === 1 ? resolvedGroupIds[0] : null;
    targetIds = resolvedGroupIds.length > 1 ? resolvedGroupIds : null;

    const memberships = await GuardGroupMember.find({
      guardGroupId: { $in: resolvedGroupIds },
      companyId: params.companyId,
      isDeleted: false,
    })
      .select("guardIds")
      .lean();
    const memberIds = Array.from(
      new Set(memberships.flatMap((membership) => (membership.guardIds || []).map(String)))
    );
    // Resolve open check-ins for group members (any site), then scope by actor sites below.
    const openAttendances = memberIds.length
      ? await Attendance.find({
          userId: { $in: memberIds },
          isDeleted: 0,
          checkIn: { $ne: null },
          checkOut: null,
        })
          .select("userId")
          .lean()
      : [];
    guardIds = Array.from(new Set(openAttendances.map((a) => String(a.userId))));
  } else if (params.targetType === SelfieReminderTargetType.SITE) {
    if (!params.targetId || !mongoose.Types.ObjectId.isValid(params.targetId)) {
      throw fail("validation.invalid_id", StatusCodes.BAD_REQUEST);
    }
    if (allowedSites && !allowedSites.includes(String(params.targetId))) {
      throw fail("auth.guard_not_assigned_to_site", StatusCodes.FORBIDDEN);
    }
    const site = await User.findOne({
      _id: params.targetId,
      companyId: params.companyId,
      userType: UserType.SITE_MANAGEMENT,
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    if (!site) throw fail("site.Site_not_found", StatusCodes.NOT_FOUND);
    guardIds = await listCheckedInGuardIdsAtSites(params.companyId, [String(params.targetId)]);
  } else if (params.targetType === SelfieReminderTargetType.SITES) {
    const rawSiteIds = Array.from(
      new Set((params.siteIds || []).map(String).filter((id) => mongoose.Types.ObjectId.isValid(id)))
    );
    if (!rawSiteIds.length) {
      throw fail("selfie_reminder.site_ids_required", StatusCodes.BAD_REQUEST);
    }
    const scoped = allowedSites
      ? rawSiteIds.filter((id) => allowedSites.includes(id))
      : rawSiteIds;
    if (!scoped.length) {
      throw fail("auth.guard_not_assigned_to_site", StatusCodes.FORBIDDEN);
    }
    const sites = await User.find({
      _id: { $in: scoped },
      companyId: params.companyId,
      userType: UserType.SITE_MANAGEMENT,
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    targetIds = sites.map((s) => String(s._id));
    if (!targetIds.length) throw fail("site.Site_not_found", StatusCodes.NOT_FOUND);
    targetId = null;
    guardIds = await listCheckedInGuardIdsAtSites(params.companyId, targetIds);
  } else {
    throw fail("selfie_reminder.invalid_target_type", StatusCodes.BAD_REQUEST);
  }

  if (!guardIds.length) {
    throw fail("selfie_reminder.no_checked_in_guards", StatusCodes.BAD_REQUEST);
  }

  const reminderIds: string[] = [];
  let skippedCount = 0;
  let cooldownSkipCount = 0;

  for (const guardId of guardIds) {
    try {
      const context = await loadCheckedInGuardContext(guardId, params.companyId);
      if (allowedSites && !allowedSites.includes(String(context.siteId))) {
        skippedCount += 1;
        continue;
      }
      if (
        params.targetType === SelfieReminderTargetType.SITE &&
        String(context.siteId) !== String(params.targetId)
      ) {
        skippedCount += 1;
        continue;
      }
      if (
        params.targetType === SelfieReminderTargetType.SITES &&
        targetIds &&
        !targetIds.includes(String(context.siteId))
      ) {
        skippedCount += 1;
        continue;
      }

      const reminderId = await createAndNotifySelfieReminder({
        context,
        companyId: params.companyId,
        senderId: params.senderId,
        senderUserType: params.actorUserType,
        targetType: params.targetType,
        targetId,
        targetIds,
      });
      reminderIds.push(reminderId);
    } catch (error: any) {
      if (error?.message === "selfie_reminder.already_sent_within_cooldown") {
        cooldownSkipCount += 1;
        skippedCount += 1;
        // Single-guard send: surface cooldown immediately (do not mask as "no checked-in").
        if (
          params.targetType === SelfieReminderTargetType.GUARD &&
          guardIds.length === 1
        ) {
          throw error;
        }
        continue;
      }
      if (
        error?.message === "selfie_reminder.guard_not_checked_in" ||
        error?.message === "selfie_reminder.shift_already_completed"
      ) {
        skippedCount += 1;
        continue;
      }
      throw error;
    }
  }

  if (!reminderIds.length) {
    if (cooldownSkipCount > 0) {
      throw fail(
        "selfie_reminder.already_sent_within_cooldown",
        StatusCodes.TOO_MANY_REQUESTS
      );
    }
    throw fail("selfie_reminder.no_checked_in_guards", StatusCodes.BAD_REQUEST);
  }

  return { reminderIds, sentCount: reminderIds.length, skippedCount };
};

const ensureDailyPresent = async (
  guardId: string,
  companyId: string,
  startOfDay: Date,
  endOfDay: Date
) => {
  const daily = await DailyAttendance.findOne({
    assigneeId: guardId,
    companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  });
  if (daily) {
    daily.status = DailyAttendanceStatus.PRESENT;
    daily.notes = daily.notes || "Selfie presence confirmed";
    await daily.save();
  }
};

export const reviewSelfieReminder = async (params: {
  reminderId: string;
  companyId: string;
  actorId: string;
  actorUserType: number;
  decision: SelfieReminderReviewDecision;
  reviewAction?: SelfieReminderReviewAction | null;
  reviewNotes?: string | null;
  penaltyOptionId?: string | null;
  penaltyAmount?: number | null;
}): Promise<{ reminderId: string; penaltyId?: string | null }> => {
  let row = await SelfieReminderRequest.findOne({
    _id: params.reminderId,
    companyId: params.companyId,
    isDeleted: 0,
  });

  if (!row) throw fail("selfie_reminder.not_found", StatusCodes.NOT_FOUND);

  // Legacy WARNING (old grace flow): treat as missed and route to SS / company if needed.
  if (row.status === SelfieReminderStatus.WARNING) {
    row.status = SelfieReminderStatus.MISSED;
    row.actionStatus = SelfieReminderActionStatus.PENDING;
    row.siteStatus = AttendanceApprovalStatus.PENDING;
    row.companyStatus = AttendanceApprovalStatus.PENDING;
    row.warningAt = null;
    row.graceDeadlineAt = null;
    await row.save();
    if (!row.supervisorReviewDeadlineAt && !row.escalatedAt) {
      await finalizeMissedSelfieRouting(row);
    }
    const refreshed = await SelfieReminderRequest.findOne({
      _id: params.reminderId,
      companyId: params.companyId,
      isDeleted: 0,
    });
    if (!refreshed) throw fail("selfie_reminder.not_found", StatusCodes.NOT_FOUND);
    row = refreshed;
  }

  if (
    ![SelfieReminderStatus.REASON_SUBMITTED, SelfieReminderStatus.MISSED].includes(row.status)
  ) {
    throw fail("selfie_reminder.not_ready_for_review", StatusCodes.BAD_REQUEST);
  }

  const actorMeta = hydrateSelfieReminderActorStatuses(row);

  if (params.actorUserType === UserType.SITE_MANAGEMENT) {
    throw fail("selfie_reminder.only_sender_can_review", StatusCodes.FORBIDDEN);
  }

  if (isSiteSupervisorSelfieActor(params.actorUserType)) {
    if (actorMeta.siteStatus === AttendanceApprovalStatus.ESCALATED) {
      throw fail("selfie_reminder.Approval_escalated_to_company", StatusCodes.BAD_REQUEST);
    }
    const allowed = await getSiteSupervisorAssignedSiteIds(params.actorId, params.companyId);
    if (!allowed.some((id) => String(id) === String(row.siteId))) {
      throw fail("auth.guard_not_assigned_to_site", StatusCodes.FORBIDDEN);
    }
    if (
      !canSiteActOnSelfieReminder({
        siteStatus: actorMeta.siteStatus,
        companyStatus: actorMeta.companyStatus,
      })
    ) {
      if (actorMeta.companyStatus !== AttendanceApprovalStatus.PENDING) {
        throw fail("selfie_reminder.already_resolved", StatusCodes.FORBIDDEN);
      }
      throw fail("selfie_reminder.site_already_acted", StatusCodes.FORBIDDEN);
    }
  } else if (isCompanySideSelfieActor(params.actorUserType)) {
    if (
      !canCompanyActOnSelfieReminder({
        siteStatus: actorMeta.siteStatus,
        companyStatus: actorMeta.companyStatus,
        reminderStatus: row.status,
      })
    ) {
      if (actorMeta.companyStatus !== AttendanceApprovalStatus.PENDING) {
        throw fail("selfie_reminder.already_resolved", StatusCodes.BAD_REQUEST);
      }
      throw fail("selfie_reminder.Site_approval_required", StatusCodes.BAD_REQUEST);
    }
  } else {
    throw fail("selfie_reminder.only_sender_can_review", StatusCodes.FORBIDDEN);
  }

  const zone = resolveAttendanceZone(await getCompanyAttendanceTimezone(params.companyId));
  const dayRef = moment.tz(row.sentAt || row.scheduledAt || new Date(), zone);
  const startOfDay = dayRef.clone().startOf("day").toDate();
  const endOfDay = dayRef.clone().endOf("day").toDate();
  const reviewedAt = new Date();
  const notes = String(params.reviewNotes || "").trim() || null;

  if (params.decision === SelfieReminderReviewDecision.ACCEPTED) {
    if (!notes || notes.length < 5) {
      throw fail("selfie_reminder.approve_reason_required", StatusCodes.BAD_REQUEST);
    }
  } else if (params.decision === SelfieReminderReviewDecision.REJECTED) {
    if (!notes || notes.length < 5) {
      throw fail("selfie_reminder.approve_reason_required", StatusCodes.BAD_REQUEST);
    }
    if (
      !params.reviewAction ||
      ![
        SelfieReminderReviewAction.ABSENT,
        SelfieReminderReviewAction.HALF_DAY,
        SelfieReminderReviewAction.PENALTY,
      ].includes(params.reviewAction)
    ) {
      throw fail("selfie_reminder.review_action_required", StatusCodes.BAD_REQUEST);
    }
  } else {
    throw fail("selfie_reminder.invalid_review_decision", StatusCodes.BAD_REQUEST);
  }

  // Site supervisor: recommend only — no day/salary effects until company finalizes.
  if (isSiteSupervisorSelfieActor(params.actorUserType)) {
    row.siteStatus =
      params.decision === SelfieReminderReviewDecision.ACCEPTED
        ? AttendanceApprovalStatus.APPROVED
        : AttendanceApprovalStatus.REJECTED;
    row.siteReviewedBy = params.actorId as any;
    row.siteReviewedAt = reviewedAt;
    row.siteReviewDecision = params.decision;
    row.siteReviewAction =
      params.decision === SelfieReminderReviewDecision.REJECTED
        ? params.reviewAction ?? null
        : null;
    row.siteReviewNotes = notes;
    row.actionStatus = SelfieReminderActionStatus.PENDING;
    await row.save();

    try {
      await recordSelfieReminderActionHistory({
        companyId: params.companyId,
        guardId: row.guardId,
        siteManagementId: row.siteId,
        schedulingId: row.schedulingId ?? null,
        shiftDate: startOfDay,
        selfieReminderId: row._id,
        eventType:
          params.decision === SelfieReminderReviewDecision.ACCEPTED
            ? SelfieReminderHistoryEventType.APPROVED
            : SelfieReminderHistoryEventType.REJECTED,
        previousDecision: null,
        newDecision: params.decision,
        previousReviewAction: null,
        newReviewAction:
          params.decision === SelfieReminderReviewDecision.REJECTED
            ? params.reviewAction ?? null
            : null,
        previousPenaltyAmount: null,
        newPenaltyAmount: null,
        remark: notes,
        performedBy: params.actorId,
        performedAt: reviewedAt,
      });
    } catch (historyError) {
      console.error("Failed to record selfie reminder site action history:", historyError);
    }

    try {
      await notifySelfieReminderToCompany(row, { escalated: false });
    } catch (notifyError) {
      console.error("Failed to notify company after site selfie review:", notifyError);
    }

    return { reminderId: String(row._id), penaltyId: null };
  }

  // Company / company role: final day action (may override prior site recommendation).
  let penaltyId: string | null = null;
  let historyPenaltyAmount: number | null = null;
  const previousDecision = row.reviewDecision ?? row.siteReviewDecision ?? null;
  const previousReviewAction = row.reviewAction ?? row.siteReviewAction ?? null;

  if (params.decision === SelfieReminderReviewDecision.ACCEPTED) {
    await clearSelfieSourcedDayFinalAction({
      guardId: row.guardId,
      companyId: params.companyId,
      startOfDay,
      endOfDay,
    });
    await ensureDailyPresent(String(row.guardId), params.companyId, startOfDay, endOfDay);
    row.reviewDecision = SelfieReminderReviewDecision.ACCEPTED;
    row.reviewAction = null;
    row.reviewNotes = notes;
    row.companyStatus = AttendanceApprovalStatus.APPROVED;
  } else {
    row.reviewDecision = SelfieReminderReviewDecision.REJECTED;
    row.reviewAction = params.reviewAction!;
    row.reviewNotes = notes;
    row.companyStatus = AttendanceApprovalStatus.REJECTED;

    const rejectionType = mapSelfieActionToRejectionType(params.reviewAction!);

    const dayFinalResult = await replaceAndStampDayFinalAction({
      guardId: row.guardId,
      companyId: params.companyId,
      startOfDay,
      endOfDay,
      source: DayFinalActionSource.SELFIE_REVIEW,
      actionType: rejectionType,
      at: reviewedAt,
      penaltyAmount:
        params.reviewAction === SelfieReminderReviewAction.PENALTY
          ? Number(params.penaltyAmount ?? 0)
          : null,
      refs: { selfieReminderId: row._id },
      performedBy: params.actorId,
      applyFn: async () => {
        if (params.reviewAction === SelfieReminderReviewAction.ABSENT) {
          await markDailyAttendanceAbsentForDate(
            row.guardId,
            params.companyId,
            startOfDay,
            endOfDay,
            row.schedulingId
          );
          return { penaltyId: null as string | null, amount: 0 };
        }

        if (params.reviewAction === SelfieReminderReviewAction.HALF_DAY) {
          await applyHalfDayLeaveRejection(
            row.guardId,
            params.companyId,
            startOfDay,
            endOfDay,
            row.schedulingId,
            row.attendanceId
          );
          return { penaltyId: null as string | null, amount: 0 };
        }

        if (!params.penaltyOptionId || !mongoose.Types.ObjectId.isValid(params.penaltyOptionId)) {
          throw fail("penalty.penalty_option_not_found", StatusCodes.BAD_REQUEST);
        }
        const amount = Number(params.penaltyAmount ?? 0);
        if (!amount || amount <= 0) {
          throw fail("penalty.amount_must_be_positive", StatusCodes.BAD_REQUEST);
        }

        const penaltyOption = await PenaltyOption.findOne({
          _id: params.penaltyOptionId,
          isActive: 1,
        });
        if (!penaltyOption) {
          throw fail("penalty.penalty_option_not_found", StatusCodes.BAD_REQUEST);
        }

        const companyTimezone = await getCompanyAttendanceTimezone(params.companyId);
        const penaltyDateYmd = dayRef.format("YYYY-MM-DD");
        const penaltyDate = normalizeJoinDateToStoredInstant(penaltyDateYmd, companyTimezone);

        await assertPenaltyAmountWithinSalaryLimit(
          String(row.guardId),
          params.companyId,
          penaltyDate,
          amount
        );

        const { month, year } = resolvePenaltySalaryMonthYear(penaltyDate, companyTimezone);
        let salary = await Salary.findOne({
          assigneeId: row.guardId,
          company: params.companyId,
          month,
          year,
          isDeleted: 0,
        });
        if (salary?.isSalaryGiven) {
          throw fail("penalty.cannot_review_released_salary", StatusCodes.BAD_REQUEST);
        }
        if (!salary) {
          salary = await Salary.create({
            assigneeId: row.guardId,
            company: params.companyId,
            month,
            year,
            penaltyDeductions: amount,
            isPenaltyUpdate: true,
            isSalaryGiven: false,
          });
        } else {
          salary.penaltyDeductions = Number(
            ((salary.penaltyDeductions ?? 0) + amount).toFixed(2)
          );
          salary.isPenaltyUpdate = true;
          await salary.save();
        }

        const penalty = await Penalty.create({
          guardId: row.guardId,
          companyId: params.companyId,
          siteManagementId: row.siteId,
          source: PenaltySource.SELFIE_REMINDER,
          selfieReminderId: row._id,
          comments: notes || "Missed selfie presence confirmation penalty",
          penaltyOptionId: penaltyOption._id,
          sitePenaltyAmount: amount,
          companyPenaltyAmount: amount,
          status: PenaltyStatus.APPROVED,
          actionBy: params.actorId,
          actionAt: new Date(),
          createdBy: params.actorId,
          date: penaltyDate,
        });

        return { penaltyId: String(penalty._id), amount };
      },
    });

    if (dayFinalResult.skipped) {
      throw fail("selfie_reminder.newer_day_final_action_exists", StatusCodes.CONFLICT);
    }

    penaltyId = dayFinalResult.result?.penaltyId ?? null;
    const appliedPenaltyAmount = Number(dayFinalResult.result?.amount ?? 0);
    historyPenaltyAmount = appliedPenaltyAmount > 0 ? appliedPenaltyAmount : null;

    if (penaltyId) {
      row.penaltyId = penaltyId as any;
      if (dayFinalResult.dailyAttendance) {
        dayFinalResult.dailyAttendance.dayFinalActionPenaltyId =
          new mongoose.Types.ObjectId(penaltyId);
        dayFinalResult.dailyAttendance.dayFinalActionSelfieReminderId = row._id as any;
        await dayFinalResult.dailyAttendance.save();
      }
    }
  }

  row.reviewedAt = reviewedAt;
  row.reviewedBy = params.actorId as any;
  row.companyReviewedBy = params.actorId as any;
  row.companyReviewedAt = reviewedAt;
  row.status = SelfieReminderStatus.RESOLVED;
  row.actionStatus = SelfieReminderActionStatus.RESOLVED;
  await row.save();

  try {
    await recordSelfieReminderActionHistory({
      companyId: params.companyId,
      guardId: row.guardId,
      siteManagementId: row.siteId,
      schedulingId: row.schedulingId ?? null,
      shiftDate: startOfDay,
      selfieReminderId: row._id,
      eventType:
        params.decision === SelfieReminderReviewDecision.ACCEPTED
          ? SelfieReminderHistoryEventType.APPROVED
          : SelfieReminderHistoryEventType.REJECTED,
      previousDecision,
      newDecision: params.decision,
      previousReviewAction,
      newReviewAction:
        params.decision === SelfieReminderReviewDecision.REJECTED
          ? params.reviewAction ?? null
          : null,
      previousPenaltyAmount: null,
      newPenaltyAmount: historyPenaltyAmount,
      remark: notes,
      performedBy: params.actorId,
      performedAt: reviewedAt,
    });
  } catch (historyError) {
    console.error("Failed to record selfie reminder action history:", historyError);
  }

  return { reminderId: String(row._id), penaltyId };
};

/** Mark responded selfie as present clearance (no penalty). */
export const clearSelfieReminderOnRespond = async (
  row: InstanceType<typeof SelfieReminderRequest>
): Promise<void> => {
  row.status = SelfieReminderStatus.RESPONDED;
  row.actionStatus = SelfieReminderActionStatus.RESOLVED;
  row.siteStatus = AttendanceApprovalStatus.APPROVED;
  row.companyStatus = AttendanceApprovalStatus.APPROVED;
  const zone = resolveAttendanceZone(
    await getCompanyAttendanceTimezone(String(row.companyId))
  );
  const dayRef = moment.tz(row.sentAt || row.scheduledAt || new Date(), zone);
  await ensureDailyPresent(
    String(row.guardId),
    String(row.companyId),
    dayRef.clone().startOf("day").toDate(),
    dayRef.clone().endOf("day").toDate()
  );
};

const REVOCABLE_SELFIE_DAY_FINAL_ACTIONS = [
  SelfieReminderReviewAction.ABSENT,
  SelfieReminderReviewAction.HALF_DAY,
  SelfieReminderReviewAction.PENALTY,
];

/**
 * Company revoke of an active selfie day-final rejection (half day / absent / penalty).
 * keep_previous restores prior Approval / Manual / Selfie day-final when present.
 */
export async function revokeSelfieDayFinalAttendanceAction(params: {
  selfieReminderId: string | mongoose.Types.ObjectId;
  companyId: string;
  revokedBy: string | mongoose.Types.ObjectId;
  revokedByUserType: UserType;
  revokeReason?: string | null;
  attendanceAction?: "approve" | "keep_previous" | null;
}): Promise<{ reminder: any; isDayFinalAttendanceAction: boolean }> {
  const row = await SelfieReminderRequest.findOne({
    _id: params.selfieReminderId,
    companyId: params.companyId,
    isDeleted: 0,
  });
  if (!row) {
    throw fail("selfie_reminder.not_found", StatusCodes.NOT_FOUND);
  }

  if (row.dayFinalRevoked) {
    throw fail("penalty.already_revoked", StatusCodes.BAD_REQUEST);
  }

  if (
    Number(row.reviewDecision) !== SelfieReminderReviewDecision.REJECTED ||
    !REVOCABLE_SELFIE_DAY_FINAL_ACTIONS.includes(Number(row.reviewAction))
  ) {
    throw fail("penalty.only_penalty_rejection_can_revoke", StatusCodes.BAD_REQUEST);
  }

  const ownsStamp = await isSelfieDayFinalAttendanceAction(row._id);
  if (!ownsStamp) {
    throw fail("penalty.only_active_day_final_can_revoke", StatusCodes.BAD_REQUEST);
  }

  if (!params.attendanceAction) {
    throw fail("penalty.attendance_action_required", StatusCodes.BAD_REQUEST);
  }

  const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
    row.companyId,
    row.reviewedAt || row.scheduledAt || new Date()
  );

  // Remove linked selfie penalty from salary when present.
  if (
    Number(row.reviewAction) === SelfieReminderReviewAction.PENALTY &&
    row.penaltyId
  ) {
    const penalty = await Penalty.findById(row.penaltyId);
    if (penalty && penalty.status === PenaltyStatus.APPROVED) {
      const amount = Number(
        penalty.companyPenaltyAmount ?? penalty.sitePenaltyAmount ?? 0
      );
      if (amount > 0) {
        await removePenaltyFromSalary(
          row.guardId,
          params.companyId,
          startOfDay,
          amount
        );
      }
      penalty.status = PenaltyStatus.REVOKED;
      penalty.revokeReason = params.revokeReason?.trim() || null;
      penalty.actionBy = new mongoose.Types.ObjectId(String(params.revokedBy)) as any;
      penalty.actionAt = new Date();
      await penalty.save();
    }
  }

  await approveAttendanceAfterSelfieRevoke({
    selfieReminderId: row._id,
    performedBy: params.revokedBy,
  });

  row.dayFinalRevoked = true;
  row.dayFinalRevokedBy = new mongoose.Types.ObjectId(String(params.revokedBy)) as any;
  row.dayFinalRevokedAt = new Date();
  row.dayFinalRevokeReason = params.revokeReason?.trim() || null;
  row.revokeAttendanceAction = params.attendanceAction;
  await row.save();

  const followUp =
    params.attendanceAction === "keep_previous"
      ? "Previous day action restored"
      : "Attendance approved after revoke";
  const remark = [params.revokeReason?.trim() || null, followUp].filter(Boolean).join(" · ");

  try {
    await recordSelfieReminderActionHistory({
      companyId: params.companyId,
      guardId: row.guardId,
      siteManagementId: row.siteId,
      schedulingId: row.schedulingId ?? null,
      shiftDate: startOfDay,
      selfieReminderId: row._id,
      eventType: SelfieReminderHistoryEventType.REVOKED,
      previousDecision: SelfieReminderReviewDecision.REJECTED,
      newDecision: SelfieReminderReviewDecision.REJECTED,
      previousReviewAction: row.reviewAction ?? null,
      newReviewAction: row.reviewAction ?? null,
      previousPenaltyAmount: null,
      newPenaltyAmount: null,
      remark,
      performedBy: params.revokedBy,
      performedAt: row.dayFinalRevokedAt,
    });
  } catch (historyError) {
    console.error("Failed to record selfie revoke history:", historyError);
  }

  if (params.attendanceAction === "keep_previous") {
    const { restorePreviousDayFinalAfterRevoke } = await import("./dayFinalRestoreHelper");
    await restorePreviousDayFinalAfterRevoke({
      guardId: row.guardId,
      companyId: params.companyId,
      startOfDay,
      endOfDay,
      exclude: {
        selfieReminderId: row._id,
        penaltyId: row.penaltyId ?? null,
      },
      actorId: params.revokedBy,
      actorUserType: params.revokedByUserType,
    });
  }

  return { reminder: row, isDayFinalAttendanceAction: false };
}
