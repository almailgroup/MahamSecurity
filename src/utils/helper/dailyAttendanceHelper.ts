import { DailyAttendance } from "../../models/dailyAttendanceModel";
import {
    DailyAttendanceStatus,
    DailyAttendanceType,
    LeaveDurationType,
    LeaveStatus,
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
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";

/** `guardId` is the guard User id (same as `Guard.user`). */
async function isDailyDateAllowedForJoin(
    guardUserId: string | mongoose.Types.ObjectId,
    companyId: string | mongoose.Types.ObjectId,
    dateUtcStart: Date,
    session?: mongoose.ClientSession
): Promise<boolean> {
    const guardRow = await Guard.findOne({ user: guardUserId }).session(session || null).select("joinDate").lean<{ joinDate?: Date }>();
    if (!guardRow?.joinDate) return true;
    const tz = await getCompanyAttendanceTimezone(companyId);
    const zone = resolveAttendanceZone(tz);
    const joinYmd = calendarDateKeyInZone(guardRow.joinDate, zone);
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
        Leave.findOne({
            userId: guardId,
            leaveDate: {
                $elemMatch: {
                    date: { $gte: startOfDay, $lte: endOfDay },
                },
            },
            status: LeaveStatus.APPROVED,
            isDeleted: 0,
        }),
        Scheduling.findOne({
            guardId,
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
        guardId,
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
        guardId,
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
        guardId,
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
        guardId,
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
    durationType: LeaveDurationType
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
        guardId,
        fromDate: { $lte: start },
        toDate: { $gte: end },
        isCancel: 1,
        isDeleted: 0,
    });

    const matchFilter = {
        guardId,
        date: { $gte: start, $lte: end },
        isDeleted: 0,
        status: { $ne: DailyAttendanceStatus.PRESENT },
    };

    const updatePayload: any = {
        status: isApproved ? DailyAttendanceStatus.LEAVE : DailyAttendanceStatus.ABSENT,
        type: DailyAttendanceType.MANUAL,
        leaveId: isApproved ? leaveId : null,
        scheduleId: scheduling?._id ?? null,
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
        guardId,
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
            guardId,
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
        guardId,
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

export const updateDailyAttendanceForGuardStatus = async (guardId: string, isActive: boolean) => {
    const today = moment().startOf("day").utc().toDate();

    await DailyAttendance.updateMany(
        {
            guardId,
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
            guardId,
            companyId,
            date: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: 0,
        });

        // Create if not exists
        if (!dailyAttendance) {
            return await createDailyAttendanceIfNotExists({
                guardId,
                companyId,
                date: startOfDay,
                status: DailyAttendanceStatus.PRESENT,
                scheduleId: schedulingId,
                attendanceId,
            });
        }

        // Ensure attendanceId is added
        if (!dailyAttendance.attendanceIds.includes(attendanceId)) {
            dailyAttendance.attendanceIds.push(attendanceId);
        }

        // Always set PRESENT if called from check-in
        dailyAttendance.status = DailyAttendanceStatus.PRESENT;

        if (dailyAttendance.autoAttendanceStatus === DailyAttendanceStatus.SCHEDULED) {
            dailyAttendance.autoAttendanceStatus = DailyAttendanceStatus.PRESENT;
        }

        await dailyAttendance.save();
        return dailyAttendance;
    } catch (error) {
        console.error("Error updating daily attendance for check-in:", error);
        throw error;
    }
};

/** Mark guard absent for the day when a late/early approval request is rejected. */
export const markDailyAttendanceAbsentForDate = async (
    guardId: string | mongoose.Types.ObjectId,
    companyId: string | mongoose.Types.ObjectId,
    startOfDay: Date,
    endOfDay: Date,
    schedulingId?: string | mongoose.Types.ObjectId | null
) => {
    const dailyAttendance = await DailyAttendance.findOne({
        guardId,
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

// Helper function to update daily attendance minutes when an attendance is deleted
export const updateDailyAttendanceMinutesOnDelete = async (
    attendance: any,
    startOfDay: Date,
    endOfDay: Date
): Promise<void> => {
    try {
        // Find the daily attendance record
        const dailyAttendance = await DailyAttendance.findOne({
            guardId: attendance.userId,
            companyId: (attendance.schedulingId as any).companyId,
            date: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: 0,
        });
        if (dailyAttendance) {
            // Calculate minutes to subtract
            let minutesToSubtract = 0;
            if (attendance.checkIn && attendance.checkOut) {
                const diffInMs = attendance.checkOut.getTime() - attendance.checkIn.getTime();
                minutesToSubtract = Math.round(diffInMs / (1000 * 60));
            }

            // Subtract the minutes from effectiveMinutes, ensuring it doesn't go below 0
            const newEffectiveMinutes = dailyAttendance.effectiveMinutes - minutesToSubtract;
            dailyAttendance.effectiveMinutes = Math.max(0, newEffectiveMinutes);

            // For grossMinutes, we'll recalculate based on shift timing
            if (dailyAttendance.scheduleId) {
                const scheduling = await mongoose
                    .model("Scheduling")
                    .findById(dailyAttendance.scheduleId)
                    .populate("shiftId");
                if (scheduling && scheduling.shiftId) {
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

                    // If end time is before start time, it means the shift goes to next day
                    if (endTime < startTime) {
                        endTime.setDate(endTime.getDate() + 1);
                    }

                    const diffInMs = endTime.getTime() - startTime.getTime();
                    const calculatedGrossMinutes = Math.round(diffInMs / (1000 * 60));
                    // Ensure grossMinutes doesn't go below 0
                    dailyAttendance.grossMinutes = Math.max(0, calculatedGrossMinutes);
                }
            }

            // Save without triggering pre-save middleware
            await dailyAttendance.save({ validateBeforeSave: false });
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
