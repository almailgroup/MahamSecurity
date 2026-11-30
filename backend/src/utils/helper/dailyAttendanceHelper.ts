import { DailyAttendance } from "../../models/dailyAttendanceModel";
import {
    DailyAttendanceStatus,
    DailyAttendanceType,
    LeaveApprovalStatus,
    LeaveDurationType,
    LeaveStatus,
    LeaveType,
    ManualEntryActionType,
    UserType,
} from "../../utils/enum";
import moment from "moment-timezone";
import { Scheduling } from "../../models/schedulingModel";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { Leave } from "../../models/leaveModel";
import { determineAttendanceStatus } from "../../cronjobs/dailyAttendanceCronService";
import { isGuardUserWeekoffOnDate } from "./weekoffPlanHelper";
import { getCompanyAttendanceTimezone } from "./userHelper";
import {
    attendanceDayFromAnyInstant,
    calendarDateKeyInZone,
    companyLocalDayBoundsFromInstant,
    resolveAttendanceZone,
} from "./attendanceDateHelper";
import {
    getCompanyGraceSettings,
    resolveScheduleDayContextForCheckIn,
} from "./attendanceGraceHelper";
import { Guard } from "../../models/guardModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { User } from "../../models/userModel";

export const approvedLeaveMatchQuery = (
    guardId: mongoose.Types.ObjectId | string,
    startOfDay: Date,
    endOfDay: Date
) => ({
    userId: guardId,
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
});

export const getLeaveDayEntryForDate = (
    leave: { leaveDate?: Array<{ date: Date; durationType: number }> },
    date: Date,
    zone: string
) => {
    const targetDate = moment.tz(moment(date).valueOf(), zone).format("YYYY-MM-DD");
    return (leave.leaveDate ?? []).find(
        (entry) => moment.tz(moment(entry.date).valueOf(), zone).format("YYYY-MM-DD") === targetDate
    );
};

export const buildDailyAttendanceLeaveFields = (
    leave: { _id: mongoose.Types.ObjectId; leaveType?: LeaveType | number | null },
    leaveDayEntry?: { durationType: number } | null
) => {
    const durationType = leaveDayEntry?.durationType as LeaveDurationType | undefined;
    return {
        hasLeaveApplied: true,
        leaveDurationType: durationType ?? null,
        leaveType: (leave.leaveType as LeaveType) ?? null,
        leaveId: leave._id,
        notes:
            durationType === LeaveDurationType.FIRST_HALF
                ? "First Half Leave"
                : durationType === LeaveDurationType.SECOND_HALF
                  ? "Second Half Leave"
                  : durationType === LeaveDurationType.FULL_DAY
                    ? "Full Day Leave"
                    : "Full Day Leave",
    };
};

export const findApprovedLeaveForGuardDate = async (
    guardId: mongoose.Types.ObjectId | string,
    startOfDay: Date,
    endOfDay: Date
) =>
    Leave.findOne(approvedLeaveMatchQuery(guardId, startOfDay, endOfDay)).lean();

/** Sync leave fields on existing daily attendance rows when company-approved leave exists. */
export const syncApprovedLeaveOnDailyAttendance = async (
    companyUserId: mongoose.Types.ObjectId | string,
    zone: string,
    fromDate: Date,
    toDate: Date
) => {
    const employees = await User.find({
        companyId: companyUserId,
        userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
        isDeleted: 0,
    }).select("_id");

    for (const employee of employees) {
        const attendanceRows = await DailyAttendance.find({
            assigneeId: employee._id,
            companyId: companyUserId,
            date: { $gte: fromDate, $lte: toDate },
            isDeleted: 0,
        }).select("date hasLeaveApplied status");

        for (const row of attendanceRows) {
            const startOfDay = moment.tz(moment(row.date).valueOf(), zone).startOf("day").toDate();
            const endOfDay = moment.tz(moment(row.date).valueOf(), zone).endOf("day").toDate();
            const leave = await findApprovedLeaveForGuardDate(employee._id, startOfDay, endOfDay);
            if (!leave) continue;

            const leaveDayEntry = getLeaveDayEntryForDate(leave, row.date, zone);
            const leaveFields = buildDailyAttendanceLeaveFields(leave, leaveDayEntry);

            if (row.hasLeaveApplied && row.status === DailyAttendanceStatus.LEAVE) {
                continue;
            }

            await DailyAttendance.updateOne(
                { _id: row._id },
                {
                    $set: {
                        status: DailyAttendanceStatus.LEAVE,
                        autoAttendanceStatus: DailyAttendanceStatus.LEAVE,
                        ...leaveFields,
                    },
                }
            );
        }
    }
};

/** `guardId` is the employee User id (`Guard.user` or `SiteSupervisor.user`). */
async function isDailyDateAllowedForJoin(
    guardUserId: string | mongoose.Types.ObjectId,
    companyId: string | mongoose.Types.ObjectId,
    dateUtcStart: Date,
    session?: mongoose.ClientSession
): Promise<boolean> {
    const user = await User.findById(guardUserId)
        .session(session || null)
        .select("userType")
        .lean<{ userType?: number }>();

    let joinDate: Date | undefined;
    if (user?.userType === UserType.SITE_SUPERVISOR) {
        const ssRow = await SiteSupervisor.findOne({ user: guardUserId })
            .session(session || null)
            .select("joinDate")
            .lean<{ joinDate?: Date }>();
        joinDate = ssRow?.joinDate;
    } else {
        const guardRow = await Guard.findOne({ user: guardUserId })
            .session(session || null)
            .select("joinDate")
            .lean<{ joinDate?: Date }>();
        joinDate = guardRow?.joinDate;
        // Fallback when userType missing/legacy but profile is Site Supervisor
        if (!joinDate && user?.userType !== UserType.GUARD) {
            const ssRow = await SiteSupervisor.findOne({ user: guardUserId })
                .session(session || null)
                .select("joinDate")
                .lean<{ joinDate?: Date }>();
            joinDate = ssRow?.joinDate;
        }
    }

    if (!joinDate) return true;
    const tz = await getCompanyAttendanceTimezone(companyId);
    const zone = resolveAttendanceZone(tz);
    const joinYmd = calendarDateKeyInZone(joinDate, zone);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joinYmd)) return true;
    const joinUtcFloor = moment.tz(joinYmd, "YYYY-MM-DD", zone).startOf("day").toDate();
    return dateUtcStart.getTime() >= joinUtcFloor.getTime();
}

export const getAutoAttendanceStatus = async (
    guardId: mongoose.Types.ObjectId | string,
    companyId: mongoose.Types.ObjectId | string,
    date: Date,
    session?: mongoose.ClientSession
) => {
    const tz = await getCompanyAttendanceTimezone(companyId);
    const startOfDay = moment.tz(moment(date).valueOf(), tz).startOf("day").toDate();
    const endOfDay = moment.tz(moment(date).valueOf(), tz).endOf("day").toDate();

    const [holiday, /*availabilitySetting,*/ leave, schedule] = await Promise.all([
        HolidaySetting.findOne({
            user: companyId,
            date: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: 0,
        }),
        // AvailabilitySetting.findOne({ user: companyId }),
        Leave.findOne(approvedLeaveMatchQuery(guardId, startOfDay, endOfDay)),
        Scheduling.findOne({
            assigneeId: guardId,
            fromDate: { $lte: startOfDay },
            toDate: { $gte: startOfDay },
            isCancel: 1,
            isDeleted: 0,
        }),
    ]);
    console.log("schedule in getAutoAttendanceStatus:", schedule, startOfDay);
    console.log("leave in getAutoAttendanceStatus:", leave);
    console.log("holiday in getAutoAttendanceStatus:", holiday);

    // const isCompanyAvailable = availabilitySetting?.days.includes(moment(startOfDay).day()) || false;
    const onWeekoff = await isGuardUserWeekoffOnDate(guardId, startOfDay, tz);
    // const onWeekoff = await isGuardUserWeekoffOnDate(guardId, startOfDay, tz, session);
    const isCompanyAvailable = !onWeekoff;
    console.log("isCompanyAvailable in getAutoAttendanceStatus:", isCompanyAvailable);

    const autoAttendanceStatus = determineAttendanceStatus(
        leave,
        holiday,
        isCompanyAvailable,
        schedule
    );

    return {
        autoAttendanceStatus,
        leave,
        holiday,
        schedule,
    };
};

export async function createDailyAttendanceRecord(
    guardId: string,
    companyId: string,
    date: Date = new Date(),
    session?: mongoose.ClientSession
) {
    const tz = await getCompanyAttendanceTimezone(companyId);
    const { dateUtcStart } = attendanceDayFromAnyInstant(date, tz);
    const endOfDay = moment.tz(moment(date).valueOf(), tz).endOf("day").toDate();

    if (!(await isDailyDateAllowedForJoin(guardId, companyId, dateUtcStart, session))) return;

    const existing = await DailyAttendance.findOne({
        assigneeId: guardId,
        companyId,
        date: { $gte: dateUtcStart, $lte: endOfDay },
        isDeleted: 0,
    }).session(session || null);
    if (existing) return;

    const { autoAttendanceStatus, leave, holiday, schedule } = await getAutoAttendanceStatus(
        guardId,
        companyId,
        dateUtcStart,
        session
    );

    const attendance = new DailyAttendance({
        assigneeId: guardId,
        companyId,
        date: dateUtcStart,
        status: autoAttendanceStatus,
        autoAttendanceStatus: autoAttendanceStatus,
        type: DailyAttendanceType.AUTO,
        scheduleId: schedule?._id || null,
        leaveId: leave?._id || null,
        holidayId: holiday?._id || null,
    });

    await attendance.save({ session });
}

interface CreateDailyAttendanceOptions {
    guardId: string;
    companyId: string | mongoose.Types.ObjectId;
    date: Date;
    status: DailyAttendanceStatus;
    scheduleId?: string | null;
    attendanceId?: string;
}

export const createDailyAttendanceIfNotExists = async ({
    guardId,
    companyId,
    date,
    status,
    scheduleId = null,
    attendanceId,
}: CreateDailyAttendanceOptions) => {
    const tz = await getCompanyAttendanceTimezone(companyId);
    const { dateUtcStart } = attendanceDayFromAnyInstant(moment(date).toDate(), tz);
    const startOfDay = dateUtcStart;
    const endOfDay = moment.tz(moment(date).valueOf(), tz).endOf("day").toDate();

    if (!(await isDailyDateAllowedForJoin(guardId, companyId, dateUtcStart))) {
        return null;
    }

    let dailyAttendance = await DailyAttendance.findOne({
        assigneeId: guardId,
        companyId,
        date: { $gte: startOfDay, $lte: endOfDay },
        isDeleted: 0,
    });

    if (dailyAttendance) {
        return dailyAttendance;
    }

    const { autoAttendanceStatus, leave, holiday } = await getAutoAttendanceStatus(
        guardId,
        companyId,
        dateUtcStart
    );

    const attendance = new DailyAttendance({
        assigneeId: guardId,
        companyId,
        date: startOfDay,
        status,
        autoAttendanceStatus,
        type: DailyAttendanceType.AUTO,
        scheduleId,
        attendanceIds: attendanceId ? [attendanceId] : [],
        leaveId: leave?._id,
        holidayId: holiday?._id,
    });
    await attendance.save();
    return attendance;
};

export const updateDailyAttendanceForLeave = async (
    guardId: string | mongoose.Types.ObjectId,
    leaveId: string | mongoose.Types.ObjectId,
    startDate: Date,
    endDate: Date,
    isApproved: boolean,
    durationType: LeaveDurationType,
    options?: {
        hasLeaveApplied?: boolean;
        leaveType?: LeaveType | null;
    }
) => {
    const guardUser = await User.findOne({ _id: new mongoose.Types.ObjectId(String(guardId)) })
        .select("companyId")
        .lean<{ companyId?: mongoose.Types.ObjectId }>();
    const tz = guardUser?.companyId
        ? await getCompanyAttendanceTimezone(String(guardUser.companyId))
        : "UTC";
    const zone = resolveAttendanceZone(tz);
    const start = moment.tz(moment(startDate).valueOf(), zone).startOf("day").toDate();
    const end = moment.tz(moment(endDate).valueOf(), zone).endOf("day").toDate();

    // Check if guard has scheduling for this date range
    const scheduling = await Scheduling.findOne({
        assigneeId: guardId,
        fromDate: { $lte: start },
        toDate: { $gte: end },
        isCancel: 1,
        isDeleted: 0,
    });

    const matchFilter = {
        assigneeId: guardId,
        date: { $gte: start, $lte: end },
        isDeleted: 0,
        status: { $ne: DailyAttendanceStatus.PRESENT },
    };

    const updatePayload: any = {
        status: isApproved ? DailyAttendanceStatus.LEAVE : DailyAttendanceStatus.ABSENT,
        type: DailyAttendanceType.MANUAL,
        leaveId: isApproved ? leaveId : null,
        scheduleId: scheduling?._id ?? null,
        hasLeaveApplied: isApproved ? (options?.hasLeaveApplied ?? true) : false,
        leaveDurationType: isApproved ? durationType : null,
        leaveType: isApproved ? (options?.leaveType ?? null) : null,
        notes:
            durationType === LeaveDurationType.FIRST_HALF
                ? "First Half Leave"
                : durationType === LeaveDurationType.SECOND_HALF
                    ? "Second Half Leave"
                    : "Full Day Leave",
        ...(scheduling ? {} : { grossMinutes: 0 }), // Clear grossMinutes if no schedule
    };

    // Update attendance records
    await DailyAttendance.updateMany(matchFilter, { $set: updatePayload });

    // If a schedule is applied, calculate grossMinutes for those days
    if (scheduling) {
        const affectedDocs = await DailyAttendance.find({
            ...matchFilter,
            scheduleId: scheduling._id,
        });

        for (const doc of affectedDocs) {
            await doc.calculateAndUpdateHours();
            await doc.save();
        }
    }
};

export const updateDailyAttendanceForSchedule = async (
    companyId: string,
    guardId: string,
    schedulingId: string,
    startDate: Date,
    endDate: Date,
    isCancelled: boolean = false
) => {
    const { startOfDay: todayStart, endOfDay: todayEnd } = await companyLocalDayBoundsFromInstant(
        companyId,
        new Date()
    );
    const scheduleStart = moment(startDate).startOf("day").utc().toDate();
    const scheduleEnd = moment(endDate).endOf("day").utc().toDate();

    // If today is not within scheduling range, skip update
    const isTodayWithinSchedule =
        moment(todayStart).isSameOrAfter(scheduleStart) &&
        moment(todayStart).isSameOrBefore(scheduleEnd);
    if (!isTodayWithinSchedule) {
        console.log("Today is outside the scheduling period. Skipping update.");
        return;
    }

    const statusToSet = isCancelled ? DailyAttendanceStatus.ABSENT : DailyAttendanceStatus.SCHEDULED;

    const matchFilter = {
        assigneeId: guardId,
        date: { $gte: todayStart, $lte: todayEnd },
        isDeleted: 0,
        $or: [{ status: { $ne: DailyAttendanceStatus.PRESENT } }, { leaveId: { $exists: false } }],
    };

    // Update autoAttendanceStatus only if originally ABSENT
    await DailyAttendance.findOneAndUpdate(
        {
            ...matchFilter,
            status: DailyAttendanceStatus.ABSENT,
            autoAttendanceStatus: DailyAttendanceStatus.ABSENT,
        },
        {
            $set: { autoAttendanceStatus: statusToSet },
        }
    );

    // Update today's record
    await DailyAttendance.findOneAndUpdate(matchFilter, {
        $set: {
            status: statusToSet,
            type: DailyAttendanceType.MANUAL,
            scheduleId: isCancelled ? null : schedulingId,
            ...(isCancelled ? { grossMinutes: 0 } : {}),
        },
    });

    // Recalculate hours if not cancelled
    if (!isCancelled) {
        const updatedDoc = await DailyAttendance.findOne({
            assigneeId: guardId,
            date: { $gte: todayStart, $lte: todayEnd },
            scheduleId: schedulingId,
            isDeleted: 0,
        });

        if (updatedDoc) {
            await updatedDoc.calculateAndUpdateHours();
            await updatedDoc.save();
        }
    }

    // If no attendance exists for today, create it
    const existingToday = await DailyAttendance.findOne({
        assigneeId: guardId,
        date: { $gte: todayStart, $lte: todayEnd },
        isDeleted: 0,
    });

    if (!existingToday) {
        await createDailyAttendanceIfNotExists({
            guardId,
            companyId,
            date: todayStart,
            status: statusToSet,
            scheduleId: isCancelled ? null : schedulingId,
        });
    }
};

/**
 * Recalculate today's gross minutes from the current shift when the shift has not started yet
 * and the employee has not checked in. Used after schedule/shift updates so attendance
 * hours reflect the new shift timing immediately.
 */
export const recalculateGrossMinutesIfShiftNotStarted = async (params: {
    companyId: string | mongoose.Types.ObjectId;
    timezone: string;
    shiftId?: string | mongoose.Types.ObjectId;
    schedulingId?: string | mongoose.Types.ObjectId;
}): Promise<number> => {
    const { companyId, timezone, shiftId, schedulingId } = params;
    const now = moment.tz(timezone);
    const todayStart = now.clone().startOf("day");
    const todayStartUtc = todayStart.clone().utc().toDate();
    const todayEndUtc = now.clone().endOf("day").utc().toDate();

    const scheduleQuery: any = {
        companyId: new mongoose.Types.ObjectId(String(companyId)),
        isDeleted: 0,
        isCancel: 1,
        fromDate: { $lte: todayEndUtc },
        toDate: { $gte: todayStartUtc },
    };
    if (shiftId) scheduleQuery.shiftId = new mongoose.Types.ObjectId(String(shiftId));
    if (schedulingId) scheduleQuery._id = new mongoose.Types.ObjectId(String(schedulingId));

    const schedules = await Scheduling.find(scheduleQuery).populate("shiftId");
    let updatedCount = 0;

    for (const schedule of schedules) {
        const shift: any = schedule.shiftId;
        if (!shift?.startTime) continue;

        const shiftStart = moment.tz(
            `${todayStart.format("YYYY-MM-DD")} ${shift.startTime}`,
            "YYYY-MM-DD HH:mm",
            timezone
        );

        // Only update gross hours when today's shift has not started yet
        if (now.isSameOrAfter(shiftStart)) continue;

        const hasCheckIn = await Attendance.exists({
            schedulingId: schedule._id,
            checkIn: { $gte: todayStartUtc, $lte: todayEndUtc },
            isDeleted: 0,
        });
        if (hasCheckIn) continue;

        const dailyDocs = await DailyAttendance.find({
            scheduleId: schedule._id,
            date: { $gte: todayStartUtc, $lte: todayEndUtc },
            isDeleted: 0,
            status: { $ne: DailyAttendanceStatus.PRESENT },
        });

        for (const doc of dailyDocs) {
            await doc.calculateAndUpdateHours();
            await doc.save();
            updatedCount += 1;
        }
    }

    return updatedCount;
};

export const updateDailyAttendanceForGuardStatus = async (guardId: string, isActive: boolean) => {
    const today = moment().startOf("day").utc().toDate();

    await DailyAttendance.updateMany(
        {
            assigneeId: guardId,
            date: { $gte: today },
            isDeleted: 0,
            // Don't update if already marked as PRESENT
            status: { $ne: DailyAttendanceStatus.PRESENT },
        },
        {
            $set: {
                status: isActive ? DailyAttendanceStatus.ABSENT : DailyAttendanceStatus.ABSENT,
                type: DailyAttendanceType.MANUAL,
            },
        }
    );
};

const removeAttendanceFromOtherDailyRows = async (
    guardId: string,
    companyId: string | mongoose.Types.ObjectId,
    attendanceId: string | mongoose.Types.ObjectId | any,
    keepDailyAttendanceId: mongoose.Types.ObjectId | string
) => {
    await DailyAttendance.updateMany(
        {
            assigneeId: guardId,
            companyId,
            isDeleted: 0,
            _id: { $ne: keepDailyAttendanceId },
            attendanceIds: attendanceId,
        },
        { $pull: { attendanceIds: attendanceId } }
    );
};

export const updateDailyAttendanceForCheckIn = async (
    guardId: string,
    schedulingId: string,
    companyId: string | mongoose.Types.ObjectId,
    attendanceId: string | mongoose.Types.ObjectId | any,
    startOfDay: Date,
    endOfDay: Date
) => {
    try {
        let dailyAttendance = await DailyAttendance.findOne({
            assigneeId: guardId,
            companyId,
            date: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: 0,
        });

        // Create if not exists
        if (!dailyAttendance) {
            const created = await createDailyAttendanceIfNotExists({
                guardId,
                companyId,
                date: startOfDay,
                status: DailyAttendanceStatus.PRESENT,
                scheduleId: schedulingId,
                attendanceId,
            });
            if (created) {
                await removeAttendanceFromOtherDailyRows(
                    guardId,
                    companyId,
                    attendanceId,
                    created.id
                );
            }
            return created;
        }

        // Ensure attendanceId is added
        if (!dailyAttendance.attendanceIds.includes(attendanceId)) {
            dailyAttendance.attendanceIds.push(attendanceId);
        }

        // Always set PRESENT if called from check-in
        dailyAttendance.status = DailyAttendanceStatus.PRESENT;

        if (
            dailyAttendance.autoAttendanceStatus === DailyAttendanceStatus.SCHEDULED ||
            dailyAttendance.autoAttendanceStatus === DailyAttendanceStatus.ABSENT
        ) {
            dailyAttendance.autoAttendanceStatus = DailyAttendanceStatus.PRESENT;
        }

        await dailyAttendance.save();
        await removeAttendanceFromOtherDailyRows(
            guardId,
            companyId,
            attendanceId,
            dailyAttendance.id
        );
        return dailyAttendance;
    } catch (error) {
        console.error("Error updating daily attendance for check-in:", error);
        throw error;
    }
};

async function resolveShiftIdForDailyRow(
    row: {
        scheduleId?: mongoose.Types.ObjectId | string | null;
        schedule?: { shiftId?: mongoose.Types.ObjectId | string | null } | null;
    }
): Promise<string | null> {
    if (row.schedule?.shiftId) {
        return String(row.schedule.shiftId);
    }

    if (!row.scheduleId) {
        return null;
    }

    const schedule = await Scheduling.findOne({ _id: row.scheduleId, isDeleted: 0 })
        .select("shiftId")
        .lean();

    return schedule?.shiftId ? String(schedule.shiftId) : null;
}

function scheduleDayKeysMatch(dayA: Date, dayB: Date, zone: string): boolean {
    const keyA = moment.tz(moment(dayA).valueOf(), zone).format("YYYY-MM-DD");
    const keyB = moment.tz(moment(dayB).valueOf(), zone).format("YYYY-MM-DD");
    return keyA === keyB;
}

async function filterSessionsForDailyRow<
    T extends { checkIn: Date | string; _id?: mongoose.Types.ObjectId | string }
>(
    sessions: T[],
    row: { date: Date; scheduleId?: mongoose.Types.ObjectId | string | null; schedule?: { shiftId?: mongoose.Types.ObjectId | string | null } | null },
    zone: string,
    earlyCheckInMinutes: number
): Promise<T[]> {
    const shiftId = await resolveShiftIdForDailyRow(row);
    if (!shiftId) {
        return [];
    }

    const filtered: T[] = [];
    for (const session of sessions) {
        const context = await resolveScheduleDayContextForCheckIn({
            shiftId,
            companyTz: zone,
            checkInUtc: moment.utc(moment(session.checkIn).valueOf()),
            earlyCheckInMinutes,
        });
        if (!context) {
            continue;
        }
        if (scheduleDayKeysMatch(context.startOfDay, row.date, zone)) {
            filtered.push(session);
        }
    }
    return filtered;
}

/** Keep only sessions that belong to this row's schedule day; heal stale overnight links. */
export async function alignDailyAttendanceListRow(
    row: {
        _id: mongoose.Types.ObjectId | string;
        date: Date;
        scheduleId?: mongoose.Types.ObjectId | string | null;
        schedule?: { shiftId?: mongoose.Types.ObjectId | string | null } | null;
        attendances?: Array<{ _id: mongoose.Types.ObjectId | string; checkIn: Date | string }>;
        shifting?: { startTime?: string | null; endTime?: string | null } | null;
        effectiveMinutes?: number;
        grossMinutes?: number;
    },
    zone: string,
    options?: { companyId?: string | mongoose.Types.ObjectId; earlyCheckInMinutes?: number }
): Promise<void> {
    const sessions = row.attendances ?? [];
    if (!sessions.length) {
        return;
    }

    let earlyCheckInMinutes = options?.earlyCheckInMinutes;
    if (earlyCheckInMinutes == null && options?.companyId) {
        const grace = await getCompanyGraceSettings(options.companyId);
        earlyCheckInMinutes = grace.earlyCheckInTime;
    }
    earlyCheckInMinutes ??= 30;

    const filtered = await filterSessionsForDailyRow(sessions, row, zone, earlyCheckInMinutes);

    row.attendances = filtered;

    if (filtered.length === sessions.length) {
        return;
    }

    const validIds = filtered.map((session) => session._id);
    await DailyAttendance.updateOne({ _id: row._id }, { $set: { attendanceIds: validIds } });

    const dailyAttendance = await DailyAttendance.findById(row._id);
    if (dailyAttendance && typeof dailyAttendance.calculateAndUpdateHours === "function") {
        await dailyAttendance.calculateAndUpdateHours();
        row.effectiveMinutes = dailyAttendance.effectiveMinutes;
        row.grossMinutes = dailyAttendance.grossMinutes;
    }
}

/** Mark guard absent for the day when a late/early approval request is rejected. */
export const markDailyAttendanceAbsentForDate = async (
    guardId: string | mongoose.Types.ObjectId,
    companyId: string | mongoose.Types.ObjectId,
    startOfDay: Date,
    endOfDay: Date,
    schedulingId?: string | mongoose.Types.ObjectId | null
) => {
    const dailyAttendance = await DailyAttendance.findOne({
        assigneeId: guardId,
        companyId,
        date: { $gte: startOfDay, $lte: endOfDay },
        isDeleted: 0,
    });

    if (dailyAttendance) {
        dailyAttendance.status = DailyAttendanceStatus.ABSENT;
        await dailyAttendance.save();
        return dailyAttendance;
    }

    return createDailyAttendanceIfNotExists({
        guardId: String(guardId),
        companyId,
        date: startOfDay,
        status: DailyAttendanceStatus.ABSENT,
        scheduleId: schedulingId ? String(schedulingId) : null,
    });
};

export const updateDailyAttendanceForCheckOut = async (
    attendanceId: string | mongoose.Types.ObjectId | any,
    startOfDay: Date,
    endOfDay: Date
) => {
    try {
        // First find the daily attendance
        const dailyAttendance = await DailyAttendance.findOne({
            attendanceIds: { $in: [attendanceId] },
            date: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: 0,
        });

        if (!dailyAttendance) {
            return null;
        }

        // Update the status and type
        dailyAttendance.status = DailyAttendanceStatus.PRESENT;
        dailyAttendance.type = DailyAttendanceType.AUTO;

        // Save the document to trigger pre-save middleware
        await dailyAttendance.save();

        return dailyAttendance;
    } catch (error) {
        console.error("Error updating daily attendance for check-out:", error);
        throw error;
    }
};

// Calculate minutes between two dates
export const calculateMinutes = (startDate: Date, endDate: Date): number => {
    if (!startDate || !endDate) return 0;
    const diffInMs = endDate.getTime() - startDate.getTime();
    return Math.round(diffInMs / (1000 * 60)); // Convert to minutes
};

export const calculateDailyAttendanceHours = async (
    dailyAttendance: any,
    checkInDateTime: Date,
    checkOutDateTime: Date,
    attendanceId: string | mongoose.ObjectId | any
) => {
    try {
        // Calculate effective minutes from attendances
        if (dailyAttendance.attendanceIds && dailyAttendance.attendanceIds.length > 0) {
            const attendances = await Attendance.find({
                _id: {
                    $in: dailyAttendance.attendanceIds,
                    $ne: attendanceId,
                },
                isDeleted: 0,
            });
            const existingMinutes = calculateMinutes(checkInDateTime, checkOutDateTime);
            console.log("existingMinutes", existingMinutes);
            let totalEffectiveMinutes = existingMinutes || 0;
            for (const attendance of attendances) {
                if (attendance.checkIn && attendance.checkOut) {
                    const minutes = calculateMinutes(attendance.checkIn, attendance.checkOut);
                    totalEffectiveMinutes += minutes;
                    console.log("Minutes for attendance:", minutes);
                }
            }
            console.log("totalEffectiveMinutes", totalEffectiveMinutes);
            // Check if total minutes exceed 24 hours (1440 minutes)
            if (totalEffectiveMinutes > 1440) {
                return false;
            }

            const effectiveMinutes = Math.max(0, totalEffectiveMinutes);
            console.log("Total effective minutes:", effectiveMinutes);
            return true;
        } else {
            const existingMinutes = calculateMinutes(checkInDateTime, checkOutDateTime);
            if (existingMinutes > 1440) {
                return false;
            }
            return true;
        }
    } catch (error) {
        console.error("Error calculating minutes:", error);
    }
};

async function sumActiveSessionEffectiveMinutes(
    attendanceIds: mongoose.Types.ObjectId[] | undefined
): Promise<number> {
    if (!attendanceIds?.length) {
        return 0;
    }

    const attendances = await Attendance.find({
        _id: { $in: attendanceIds },
        isDeleted: 0,
    });

    let totalEffectiveMinutes = 0;
    for (const session of attendances) {
        if (session.checkIn && session.checkOut) {
            totalEffectiveMinutes += calculateMinutes(session.checkIn, session.checkOut);
        }
    }

    return Math.max(0, totalEffectiveMinutes);
}

async function countActiveAttendanceSessionsForGuardDay(
    guardId: mongoose.Types.ObjectId | string,
    companyId: mongoose.Types.ObjectId | string,
    startOfDay: Date,
    endOfDay: Date
): Promise<number> {
    const sessions = await Attendance.find({
        userId: guardId,
        isDeleted: 0,
        checkIn: { $gte: startOfDay, $lte: endOfDay },
    })
        .select("schedulingId")
        .lean();

    if (!sessions.length) {
        return 0;
    }

    const schedulingIds = [
        ...new Set(
            sessions
                .map((session) => session.schedulingId)
                .filter(Boolean)
                .map((id) => String(id))
        ),
    ];

    if (!schedulingIds.length) {
        return 0;
    }

    const companySchedulings = await Scheduling.find({
        _id: { $in: schedulingIds },
        companyId,
        isDeleted: 0,
    })
        .select("_id")
        .lean();

    const companySchedulingIds = new Set(companySchedulings.map((row) => String(row._id)));

    return sessions.filter((session) =>
        companySchedulingIds.has(String(session.schedulingId))
    ).length;
}

async function resolveCompanyIdFromAttendance(attendance: {
    schedulingId?: unknown;
}): Promise<string | null> {
    const schedulingRef = attendance.schedulingId;

    if (
        schedulingRef &&
        typeof schedulingRef === "object" &&
        schedulingRef !== null &&
        "companyId" in schedulingRef &&
        (schedulingRef as { companyId?: unknown }).companyId
    ) {
        return String((schedulingRef as { companyId: unknown }).companyId);
    }

    if (!schedulingRef) {
        return null;
    }

    const scheduling = await Scheduling.findById(schedulingRef).select("companyId").lean();
    return scheduling?.companyId ? String(scheduling.companyId) : null;
}

function resolveSchedulingIdFromAttendance(attendance: { schedulingId?: unknown }): string | null {
    const schedulingRef = attendance.schedulingId;

    if (!schedulingRef) {
        return null;
    }

    if (typeof schedulingRef === "object" && schedulingRef !== null && "_id" in schedulingRef) {
        return String((schedulingRef as { _id: unknown })._id);
    }

    return String(schedulingRef);
}

// Helper function to update daily attendance minutes when an attendance is deleted
export const updateDailyAttendanceMinutesOnDelete = async (
    attendance: any,
    startOfDay: Date,
    endOfDay: Date,
    companyIdOverride?: string
): Promise<void> => {
    try {
        const companyId = companyIdOverride ?? (await resolveCompanyIdFromAttendance(attendance));

        if (!companyId) {
            throw new Error("attendance.attendance_not_found");
        }

        const dailyAttendance = await DailyAttendance.findOne({
            assigneeId: attendance.userId,
            companyId,
            date: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: 0,
        });

        if (dailyAttendance) {
            await DailyAttendance.updateOne(
                { _id: dailyAttendance._id },
                { $pull: { attendanceIds: attendance._id } }
            );
        }

        const activeSessionCount = await countActiveAttendanceSessionsForGuardDay(
            attendance.userId,
            companyId,
            startOfDay,
            endOfDay
        );

        if (activeSessionCount === 0) {
            const schedulingId = resolveSchedulingIdFromAttendance(attendance);

            if (!dailyAttendance) {
                await markDailyAttendanceAbsentForDate(
                    attendance.userId,
                    companyId,
                    startOfDay,
                    endOfDay,
                    schedulingId
                );
                return;
            }

            if (
                dailyAttendance.hasManualEntryAction &&
                dailyAttendance.manualEntryActionType === ManualEntryActionType.ABSENT
            ) {
                await DailyAttendance.updateOne(
                    { _id: dailyAttendance._id },
                    {
                        $set: {
                            effectiveMinutes: 0,
                            grossMinutes: 0,
                        },
                    }
                );
                return;
            }

            await DailyAttendance.updateOne(
                { _id: dailyAttendance._id },
                {
                    $set: {
                        status: DailyAttendanceStatus.ABSENT,
                        autoAttendanceStatus: DailyAttendanceStatus.ABSENT,
                        effectiveMinutes: 0,
                        grossMinutes: 0,
                        type: DailyAttendanceType.AUTO,
                    },
                }
            );
            return;
        }

        if (!dailyAttendance) {
            return;
        }

        const refreshedDailyAttendance = await DailyAttendance.findById(dailyAttendance._id);
        if (!refreshedDailyAttendance) {
            return;
        }

        const updatePayload: Record<string, unknown> = {};

        if (refreshedDailyAttendance.hasManualEntryAction) {
            const manualActionType = refreshedDailyAttendance.manualEntryActionType;

            if (manualActionType === ManualEntryActionType.ABSENT) {
                return;
            }

            if (manualActionType === ManualEntryActionType.HALF_DAY) {
                updatePayload.effectiveMinutes =
                    refreshedDailyAttendance.grossMinutes > 0
                        ? Math.round(refreshedDailyAttendance.grossMinutes / 2)
                        : refreshedDailyAttendance.effectiveMinutes;
            } else {
                updatePayload.effectiveMinutes = await sumActiveSessionEffectiveMinutes(
                    refreshedDailyAttendance.attendanceIds
                );
            }
        } else {
            updatePayload.effectiveMinutes = await sumActiveSessionEffectiveMinutes(
                refreshedDailyAttendance.attendanceIds
            );

            if (refreshedDailyAttendance.scheduleId) {
                const scheduling = await mongoose
                    .model("Scheduling")
                    .findById(refreshedDailyAttendance.scheduleId)
                    .populate("shiftId");
                if (scheduling?.shiftId) {
                    const shift = scheduling.shiftId;
                    const [startHour, startMinute] = shift.startTime.split(":").map(Number);
                    const [endHour, endMinute] = shift.endTime.split(":").map(Number);

                    const startTime = moment(startOfDay)
                        .set({ hour: startHour, minute: startMinute, second: 0, millisecond: 0 })
                        .utc()
                        .toDate();
                    const endTime = moment(startOfDay)
                        .set({ hour: endHour, minute: endMinute, second: 0, millisecond: 0 })
                        .utc()
                        .toDate();

                    if (endTime < startTime) {
                        endTime.setDate(endTime.getDate() + 1);
                    }

                    const diffInMs = endTime.getTime() - startTime.getTime();
                    updatePayload.grossMinutes = Math.max(0, Math.round(diffInMs / (1000 * 60)));
                }
            }

            if (updatePayload.effectiveMinutes === 0) {
                const { autoAttendanceStatus } = await getAutoAttendanceStatus(
                    refreshedDailyAttendance.assigneeId,
                    refreshedDailyAttendance.companyId,
                    refreshedDailyAttendance.date
                );
                updatePayload.status = autoAttendanceStatus;
                updatePayload.autoAttendanceStatus = autoAttendanceStatus;
            }
        }

        if (Object.keys(updatePayload).length > 0) {
            await DailyAttendance.updateOne(
                { _id: refreshedDailyAttendance._id },
                { $set: updatePayload }
            );
        }
    } catch (error) {
        console.error("Error updating daily attendance minutes:", error);
        throw error;
    }
};

// export const updateDailyAttendanceForHoliday = async (
//     companyId: string,
//     holidayId: string,
//     date: Date,
//     isRemoved: boolean = false
// ) => {
//     const targetDate = moment(date).startOf('day').toDate();

//     if (isRemoved) {
//         // Recalculate status for the date
//         const attendance = await DailyAttendance.findOne({
//             companyId,
//             date: targetDate,
//             holidayId,
//             isDeleted: 0
//         });

//         if (attendance) {
//             // Check for other conditions (leave/schedule)
//             const newStatus = await recalculateAttendanceStatus(attendance.guardId, targetDate);
//             await DailyAttendance.updateOne(
//                 { _id: attendance._id },
//                 {
//                     $set: {
//                         status: newStatus,
//                         holidayId: null
//                     }
//                 }
//             );
//         }
//     } else {
//         // Set holiday status
//         await DailyAttendance.updateMany(
//             {
//                 companyId,
//                 date: targetDate,
//                 isDeleted: 0,
//                 // Don't update if already marked as PRESENT
//                 status: { $ne: DailyAttendanceStatus.PRESENT }
//             },
//             {
//                 $set: {
//                     status: DailyAttendanceStatus.HOLIDAY,
//                     type: DailyAttendanceType.MANUAL,
//                     holidayId
//                 }
//             }
//         );
//     }
// };

// export const updateDailyAttendanceForCompanyAvailability = async (
//     companyId: string,
//     date: Date,
//     isAvailable: boolean
// ) => {
//     const targetDate = moment(date).startOf('day').toDate();

//     await DailyAttendance.updateMany(
//         {
//             companyId,
//             date: targetDate,
//             isDeleted: 0,
//             // Don't update if already marked as PRESENT, LEAVE, or HOLIDAY
//             status: {
//                 $nin: [
//                     DailyAttendanceStatus.PRESENT,
//                     DailyAttendanceStatus.LEAVE,
//                     DailyAttendanceStatus.HOLIDAY
//                 ]
//             }
//         },
//         {
//             $set: {
//                 status: isAvailable ? DailyAttendanceStatus.ABSENT : DailyAttendanceStatus.CMP_NOT_AVAILABLE,
//                 type: DailyAttendanceType.MANUAL
//             }
//         }
//     );
// };

// // Helper function to recalculate attendance status
// const recalculateAttendanceStatus = async (guardId: string | mongoose.ObjectId, date: Date): Promise<DailyAttendanceStatus> => {
//     // Check for leave
//     const leave = await Leave.findOne({
//         userId: guardId,
//         startDate: { $lte: date },
//         endDate: { $gte: date },
//         status: LeaveStatus.APPROVED,
//         isDeleted: 0
//     });
//     if (leave) return DailyAttendanceStatus.LEAVE;

//     // Check for schedule
//     const schedule = await Scheduling.findOne({
//         guardId,
//         fromDate: { $lte: date },
//         toDate: { $gte: date },
//         isCancel: 1,
//         isDeleted: 0
//     });
//     if (schedule) return DailyAttendanceStatus.SCHEDULED;

//     // Default to ABSENT
//     return DailyAttendanceStatus.ABSENT;
// };
