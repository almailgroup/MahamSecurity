import { DailyAttendance } from "../../models/dailyAttendanceModel";
import {
    DailyAttendanceStatus,
    DailyAttendanceType,
    LeaveDurationType,
    LeaveStatus,
} from "../../utils/enum";
import moment from "moment";
import { Scheduling } from "../../models/schedulingModel";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { AvailabilitySetting } from "../../models/availabilitySettingModel";
import { Leave } from "../../models/leaveModel";
import { determineAttendanceStatus } from "../../cronjobs/dailyAttendanceCronService";

export const updateDailyAttendanceForLeave = async (
    guardId: string | mongoose.Types.ObjectId,
    leaveId: string | mongoose.Types.ObjectId,
    startDate: Date,
    endDate: Date,
    isApproved: boolean,
    durationType: LeaveDurationType
) => {
    const start = moment(startDate).startOf("day").utc().toDate();
    const end = moment(endDate).endOf("day").utc().toDate();

    // Check if guard has scheduling for this date
    const scheduling = await Scheduling.findOne({
        guardId,
        fromDate: { $lte: start },
        toDate: { $gte: end },
        isCancel: 1,
        isDeleted: 0,
    });

    // Update daily attendance with both leave and scheduling info
    await DailyAttendance.updateMany(
        {
            guardId,
            date: { $gte: start, $lte: end },
            isDeleted: 0,
            // Don't update if already marked as PRESENT
            status: { $ne: DailyAttendanceStatus.PRESENT },
        },
        {
            $set: {
                status: isApproved
                    ? DailyAttendanceStatus.LEAVE
                    : DailyAttendanceStatus.ABSENT,
                type: DailyAttendanceType.MANUAL,
                leaveId: isApproved ? leaveId : null,
                scheduleId: scheduling?._id,
                notes:
                    durationType === LeaveDurationType.FIRST_HALF
                        ? "First Half Leave"
                        : durationType === LeaveDurationType.SECOND_HALF
                            ? "Second Half Leave"
                            : "Full Day Leave",
            },
        }
    );
};

export const updateDailyAttendanceForSchedule = async (
    companyId: string | mongoose.Types.ObjectId,
    guardId: string,
    schedulingId: string,
    startDate: Date,
    endDate: Date,
    isCancelled: boolean = false,
) => {
    // 1️. Existing “update” behaviour (unchanged)
    const start = moment(startDate).startOf("day").utc().toDate();
    const end = moment(endDate).endOf("day").utc().toDate();

    const matchFilter: any = {
        guardId,
        date: { $gte: start, $lte: end },
        isDeleted: 0,
        // Skip records that are already PRESENT or have an approved leave
        $or: [
            { status: { $ne: DailyAttendanceStatus.PRESENT } },
            { leaveId: { $exists: false } },
        ],
    };
    const statusToSet = isCancelled
        ? DailyAttendanceStatus.ABSENT
        : DailyAttendanceStatus.SCHEDULED;

    // update autoAttendanceStatus where status is ABSENT
    await DailyAttendance.updateMany(
        {
            ...matchFilter,
            status: DailyAttendanceStatus.ABSENT,
            autoAttendanceStatus: DailyAttendanceStatus.ABSENT,
        },
        {
            $set: { autoAttendanceStatus: statusToSet },
        }
    );

    // update status/type/scheduleId for every matched record
    await DailyAttendance.updateMany(
        matchFilter,
        {
            $set: {
                status: statusToSet,
                type: DailyAttendanceType.MANUAL,
                scheduleId: isCancelled ? null : schedulingId,
            },
        }
    );

    // 2️. NEW: create a record **only for today** if it doesn’t exist
    const todayStart = moment().startOf("day");
    const todayEnd = todayStart.clone().endOf("day");

    // Check that today lies inside the schedule window
    if (
        todayStart.isSameOrAfter(moment(startDate).startOf("day")) &&
        todayStart.isSameOrBefore(moment(endDate).endOf("day"))
    ) {
        
        const existingToday = await DailyAttendance.findOne({
            guardId,
            date: { $gte: todayStart.toDate(), $lte: todayEnd.toDate() },
            isDeleted: 0,
        });

        if (!existingToday) {
            // Get required details for determining autoAttendanceStatus
            const [holiday, availabilitySetting, leave, schedule] = await Promise.all([
                HolidaySetting.findOne({
                    user: companyId,
                    date: todayStart,
                }),
                AvailabilitySetting.findOne({ user: companyId }),
                Leave.findOne({
                    userId: guardId,
                    leaveDate: {
                        $elemMatch: {
                            date: {
                                $gte: todayStart,
                                $lte: todayEnd,
                            },
                        },
                    },
                    status: LeaveStatus.APPROVED,
                    isDeleted: 0,
                }),
                Scheduling.findOne({
                    guardId,
                    fromDate: { $lte: todayStart },
                    toDate: { $gte: todayStart },
                    isCancel: 1,
                    isDeleted: 0,
                }),
            ]);

            const isCompanyAvailable =
                availabilitySetting?.days.includes(moment(todayStart).day()) || false;

            // Determine auto attendance status
            const autoAttendanceStatus = determineAttendanceStatus(
                leave,
                holiday,
                isCompanyAvailable,
                schedule
            );
            await DailyAttendance.create({
                guardId,
                companyId,
                date: todayStart.toDate(),
                status: statusToSet,
                autoAttendanceStatus: autoAttendanceStatus,
                type: DailyAttendanceType.AUTO,
                scheduleId: schedulingId,
                leaveId: leave?._id,
                holidayId: holiday?._id,
            });
        }else{

        }
    }
};

export const updateDailyAttendanceForGuardStatus = async (
    guardId: string,
    isActive: boolean
) => {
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
                status: isActive
                    ? DailyAttendanceStatus.ABSENT
                    : DailyAttendanceStatus.ABSENT,
                type: DailyAttendanceType.MANUAL,
            },
        }
    );
};

export const updateDailyAttendanceForCheckIn = async (
    guardId: string,
    schedulingId: string,
    companyId: string | mongoose.ObjectId,
    attendanceId: string | mongoose.ObjectId | any,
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

        if (!dailyAttendance) {
            // Get required details for determining autoAttendanceStatus
            const [holiday, availabilitySetting, leave, schedule] = await Promise.all([
                HolidaySetting.findOne({
                    user: companyId,
                    date: startOfDay,
                }),
                AvailabilitySetting.findOne({ user: companyId }),
                Leave.findOne({
                    userId: guardId,
                    leaveDate: {
                        $elemMatch: {
                            date: {
                                $gte: startOfDay,
                                $lte: endOfDay,
                            },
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

            const isCompanyAvailable =
                availabilitySetting?.days.includes(moment(startOfDay).day()) || false;
            console.log(leave,
                holiday,
                isCompanyAvailable,
                schedule);

            // Determine auto attendance status
            const autoAttendanceStatus = determineAttendanceStatus(
                leave,
                holiday,
                isCompanyAvailable,
                schedule
            );

            // Create new daily attendance
            dailyAttendance = await DailyAttendance.create({
                guardId,
                companyId,
                date: startOfDay,
                status: DailyAttendanceStatus.PRESENT,
                autoAttendanceStatus,
                type: DailyAttendanceType.AUTO,
                scheduleId: schedulingId,
                attendanceIds: [attendanceId],
                leaveId: leave?._id,
                holidayId: holiday?._id,
            });
        } else {
            // Add new attendance ID to existing record if not already present
            if (!dailyAttendance.attendanceIds.includes(attendanceId)) {
                dailyAttendance.attendanceIds.push(attendanceId);
                dailyAttendance.status = DailyAttendanceStatus.PRESENT;

                if (dailyAttendance.autoAttendanceStatus === DailyAttendanceStatus.SCHEDULED) dailyAttendance.autoAttendanceStatus = DailyAttendanceStatus.PRESENT;
                await dailyAttendance.save();
            }
        }

        return dailyAttendance;
    } catch (error) {
        console.error("Error updating daily attendance for check-in:", error);
        throw error;
    }
};


// Calculate minutes between two dates
export const calculateMinutes = (startDate: Date, endDate: Date): number => {
    if (!startDate || !endDate) return 0;
    const diffInMs = endDate.getTime() - startDate.getTime();
    return Math.round(diffInMs / (1000 * 60)); // Convert to minutes
};

export const calculateDailyAttendanceHours = async (dailyAttendance: any, checkInDateTime: Date, checkOutDateTime: Date, attendanceId: string | mongoose.ObjectId | any) => {
    try {
        // Calculate effective minutes from attendances
        if (dailyAttendance.attendanceIds && dailyAttendance.attendanceIds.length > 0) {
            const attendances = await Attendance.find({
                _id: {
                    $in: dailyAttendance.attendanceIds,
                    $ne: attendanceId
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
        }
        else {
            const existingMinutes = calculateMinutes(checkInDateTime, checkOutDateTime);
            if (existingMinutes > 1440) {
                return false;
            }
            return true;
        }
    } catch (error) {
        console.error('Error calculating minutes:', error);
    }
}

export const updateDailyAttendanceForCheckOut = async (
    attendanceId: string | mongoose.ObjectId | any,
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
                const diffInMs =
                    attendance.checkOut.getTime() - attendance.checkIn.getTime();
                minutesToSubtract = Math.round(diffInMs / (1000 * 60));
            }

            // Subtract the minutes from effectiveMinutes, ensuring it doesn't go below 0
            const newEffectiveMinutes =
                dailyAttendance.effectiveMinutes - minutesToSubtract;
            dailyAttendance.effectiveMinutes = Math.max(0, newEffectiveMinutes);

            // For grossMinutes, we'll recalculate based on shift timing
            if (dailyAttendance.scheduleId) {
                const scheduling = await mongoose
                    .model("Scheduling")
                    .findById(dailyAttendance.scheduleId)
                    .populate("shiftId");
                if (scheduling && scheduling.shiftId) {
                    const shift = scheduling.shiftId;
                    const [startHour, startMinute] = shift.startTime
                        .split(":")
                        .map(Number);
                    const [endHour, endMinute] = shift.endTime.split(":").map(Number);

                    const startTime = moment(startOfDay).set({ hour: startHour, minute: startMinute, second: 0, millisecond: 0 }).utc().toDate();
                    const endTime = moment(startOfDay).set({ hour: endHour, minute: endMinute, second: 0, millisecond: 0 }).utc().toDate();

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
