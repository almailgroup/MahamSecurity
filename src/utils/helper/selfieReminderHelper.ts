import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { CompnaySetting } from "../../models/SettingModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import { User } from "../../models/userModel";
import {
  NotificationType,
  SelfieReminderActionStatus,
  SelfieReminderSource,
  SelfieReminderStatus,
} from "../enum";
import { getCompanyAttendanceTimezone } from "./userHelper";
import { resolveAttendanceZone } from "./attendanceDateHelper";
import { sendNotification } from "../../controllers/notification/notificationController";

const DEFAULT_SELFIE_REMINDER_COUNT = 0;
const DEFAULT_SELFIE_ACTION_TIMEOUT_MINUTES = 15;
const EDGE_BUFFER_MINUTES = 5;
const MIN_GAP_MINUTES = 10;

export type ResolvedSelfieReminderSettings = {
  enabled: boolean;
  reminderCount: number;
  actionTimeoutMinutes: number;
};

export const resolveSelfieReminderSettings = async (
  companyId: string | mongoose.Types.ObjectId,
  siteId?: string | mongoose.Types.ObjectId | null
): Promise<ResolvedSelfieReminderSettings> => {
  const companySetting = await CompnaySetting.findOne({
    companyId,
    isDeleted: 0,
  })
    .select("selfieReminderEnabled selfieReminderCount selfieActionTimeoutMinutes")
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

  if (siteId) {
    const site = await User.findOne({ _id: siteId, isDeleted: 0 })
      .select("selfieReminderEnabled selfieReminderCount selfieActionTimeoutMinutes")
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
  }

  return {
    enabled,
    reminderCount: Math.max(0, Math.min(20, Math.floor(reminderCount) || 0)),
    actionTimeoutMinutes: Math.max(
      1,
      Math.min(120, Math.floor(actionTimeoutMinutes) || DEFAULT_SELFIE_ACTION_TIMEOUT_MINUTES)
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
    guardId,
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
      isDeleted: 0,
    }))
  );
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

export const markMissedSelfieReminders = async (): Promise<void> => {
  const now = new Date();
  await SelfieReminderRequest.updateMany(
    {
      isDeleted: 0,
      status: SelfieReminderStatus.SENT,
      deadlineAt: { $lte: now },
      $or: [
        { selfieImageUrl: { $exists: false } },
        { selfieImageUrl: null },
        { selfieImageUrl: "" },
      ],
    },
    {
      $set: {
        status: SelfieReminderStatus.MISSED,
        actionStatus: SelfieReminderActionStatus.PENDING,
      },
    }
  );
};

export const createManualSelfieReminder = async (params: {
  guardId: string;
  companyId: string;
  senderCompanyId: string;
}): Promise<{ reminderId: string }> => {
  const { guardId, companyId, senderCompanyId } = params;

  const attendance = await Attendance.findOne({
    userId: guardId,
    isDeleted: 0,
    checkIn: { $ne: null },
    checkOut: null,
  })
    .sort({ checkIn: -1 })
    .select("_id schedulingId checkIn userId");

  if (!attendance) {
    throw Object.assign(new Error("selfie_reminder.guard_not_checked_in"), {
      statusCode: 404,
    });
  }

  const scheduling = await Scheduling.findOne({
    _id: attendance.schedulingId,
    isDeleted: 0,
  })
    .select("siteManagementId shiftId companyId")
    .lean();

  if (!scheduling?.siteManagementId) {
    throw Object.assign(new Error("scheduling.not_found"), { statusCode: 404 });
  }

  const settings = await resolveSelfieReminderSettings(companyId, String(scheduling.siteManagementId));
  const zone = resolveAttendanceZone(await getCompanyAttendanceTimezone(String(companyId)));
  const checkInLocal = moment.tz(attendance.checkIn, zone);
  const dayStart = checkInLocal.clone().startOf("day");
  const dayEnd = checkInLocal.clone().endOf("day");

  const dailyAttendance = await DailyAttendance.findOne({
    guardId,
    companyId,
    date: { $gte: dayStart.toDate(), $lte: dayEnd.toDate() },
    isDeleted: 0,
  }).select("_id");

  if (!dailyAttendance) {
    throw Object.assign(new Error("attendance.daily_attendance_not_found"), {
      statusCode: 404,
    });
  }

  const cooldownMs = 5 * 60 * 1000;
  const recentSent = await SelfieReminderRequest.findOne({
    guardId,
    companyId,
    isDeleted: 0,
    sentAt: { $gte: new Date(Date.now() - cooldownMs) },
  })
    .select("_id sentAt")
    .lean();

  if (recentSent) {
    throw Object.assign(new Error("selfie_reminder.already_sent_within_cooldown"), {
      statusCode: 429,
    });
  }

  const sentAt = new Date();
  const timeoutMinutes = settings.actionTimeoutMinutes;
  const deadlineAt = new Date(sentAt.getTime() + timeoutMinutes * 60 * 1000);

  const row = await SelfieReminderRequest.create({
    dailyAttendanceId: dailyAttendance._id,
    companyId,
    siteId: scheduling.siteManagementId,
    guardId,
    schedulingId: attendance.schedulingId,
    shiftId: scheduling.shiftId,
    attendanceId: attendance._id,
    scheduledAt: sentAt,
    sentAt,
    deadlineAt,
    source: SelfieReminderSource.MANUAL,
    status: SelfieReminderStatus.SENT,
    actionTimeoutMinutes: timeoutMinutes,
    isDeleted: 0,
  });

  try {
    const notification: any = await sendNotification({
      senderId: senderCompanyId,
      recipientId: guardId,
      notificationType: NotificationType.SELFIE_REMINDER,
      message: `Please upload your selfie within ${timeoutMinutes} minutes.`,
      attendanceId: String(attendance._id),
      siteManagementId: String(scheduling.siteManagementId),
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

  return { reminderId: String(row._id) };
};
