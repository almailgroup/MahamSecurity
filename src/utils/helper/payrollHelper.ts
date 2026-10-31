import mongoose, { PipelineStage } from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { throwError } from "../handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import {
    AttendanceRejectionActionType,
    DailyAttendanceStatus,
    LeaveDurationType,
    LeaveStatus,
    LeaveType,
    ManualEntryActionType,
    SalaryStatus,
    SettingType,
    UserType,
} from "../enum";
// import { calculateTax } from "./commonHelper";
import { Salary } from "../../models/salaryModel";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { PayrollHistory } from "../../models/payrollHistoryModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { User } from "../../models/userModel";
import {
    findPayrollSubjectProfile,
    findPayrollSubjectUser,
    PAYROLL_SUBJECT_USER_TYPES,
    payrollProfileCoalesceStages,
} from "./payrollEmployeeHelper";
import {
    calendarDateKeyInZone,
    companyLocalMonthBoundsForCompany,
    inclusiveCalendarDateKeys,
    inclusiveCompanyLocalDays,
} from "./attendanceDateHelper";

/** Net pay for one guard-month. Bonus is added; absences and penalties stay on their own lines. */
export const computeMonthlyNetPay = (input: {
    presentDaysWage?: number;
    overtimeAmount?: number;
    bonus?: number;
    leaveDeductions?: number;
    absentDeductions?: number;
    penaltyDeductions?: number;
    // taxAmount?: number;
}): number => {
    const net =
        Number(input.presentDaysWage ?? 0) +
        Number(input.overtimeAmount ?? 0) +
        Number(input.bonus ?? 0) -
        Number(input.leaveDeductions ?? 0) -
        Number(input.absentDeductions ?? 0) -
        Number(input.penaltyDeductions ?? 0);
        // - Number(input.taxAmount ?? 0);
    return net > 0 ? Number(net.toFixed(2)) : 0;
};

/**
 * Same employment window as salary calculation.
 * Someone who left before the month started is excluded.
 * Someone who left during the month stays included.
 */
export function isEmployedDuringPayrollMonth(input: {
    joinDate?: Date | string | null;
    deletedAt?: Date | string | null;
    monthStart: Date;
    monthEnd: Date;
}): boolean {
    if (!input.joinDate) return false;
    const joinDate = new Date(input.joinDate);
    if (Number.isNaN(joinDate.getTime()) || joinDate > input.monthEnd) return false;
    if (!input.deletedAt) return true;
    const deletedAt = new Date(input.deletedAt);
    if (Number.isNaN(deletedAt.getTime())) return true;
    if (deletedAt < input.monthStart) return false;
    if (deletedAt < joinDate) return false;
    return true;
}

export type MonthEmploymentWageParts = {
    settingToUse: any;
    totalDaysInMonth: number;
    activeDays: number;
    perDayWage: number;
    /** Employed-days base = perDayWage × activeDays (not clocked present days). */
    presentDaysWage: number;
    leaveDeductions: number;
    absentDeductions: number;
    /** Attendance display stats from DailyAttendance (same rules as monthly summary). */
    totalPresentDays: number;
    totalHolidays: number;
    totalGrossMinutes: number;
    totalEffectiveMinutes: number;
};

/**
 * Employed days on or before `asOf` that have no daily-attendance row.
 * Later days in the month are not expected to have a row yet.
 */
export function absentDaysWithNoAttendanceRow(input: {
    from: Date;
    to: Date;
    zone: string;
    attendanceDates: Array<Date | string>;
    asOf?: Date;
}): number {
    const zone = input.zone;
    const todayKey = calendarDateKeyInZone(input.asOf ?? new Date(), zone);
    const windowStartKey = calendarDateKeyInZone(input.from, zone);
    const windowEndKey = calendarDateKeyInZone(input.to, zone);
    const elapsedEndKey = windowEndKey < todayKey ? windowEndKey : todayKey;
    const coveredDayKeys = new Set(
        input.attendanceDates.map((date) => calendarDateKeyInZone(date, zone))
    );

    let missingDays = 0;
    for (const dayKey of inclusiveCalendarDateKeys(windowStartKey, elapsedEndKey)) {
        if (!coveredDayKeys.has(dayKey)) missingDays += 1;
    }
    return missingDays;
}

/**
 * Single payroll wage model (Process Payroll / Path A):
 * monthly package = netWage only; pay employed calendar days; subtract unpaid leave, absence, penalties.
 * An employed day on or before today with no daily-attendance row is an absence.
 */
export async function calculateAssigneeMonthEmploymentWage(params: {
    assigneeId: string | mongoose.Types.ObjectId;
    companyId: string | mongoose.Types.ObjectId;
    month: number;
    year: number;
    userType?: number | null;
}): Promise<MonthEmploymentWageParts | null> {
    const { assigneeId, companyId, month, year } = params;
    const companyOid = new mongoose.Types.ObjectId(String(companyId));
    const assigneeOid = new mongoose.Types.ObjectId(String(assigneeId));

    const monthBounds = await companyLocalMonthBoundsForCompany(companyId, year, month);
    const selectedMonthStart = monthBounds.start;
    const selectedMonthEnd = monthBounds.end;
    const totalDaysInMonth = monthBounds.totalDays;

    const userDoc = await User.findById(assigneeOid).select("userType deletedAt").lean();
    const profile = await findPayrollSubjectProfile(
        assigneeOid,
        params.userType ?? userDoc?.userType
    );
    const deletedAtRaw = userDoc?.deletedAt;
    if (!profile?.joinDate) {
        return null;
    }

    const joinDate = new Date(profile.joinDate);
    if (joinDate > selectedMonthEnd) {
        return null;
    }

    const deletedAt = deletedAtRaw ? new Date(deletedAtRaw) : null;
    if (deletedAt && deletedAt < selectedMonthStart) {
        return null;
    }
    if (deletedAt && deletedAt < joinDate) {
        return null;
    }

    let calculateFromDate = selectedMonthStart;
    if (joinDate > selectedMonthStart) {
        calculateFromDate = joinDate;
    }

    let calculateToDate = selectedMonthEnd;
    if (deletedAt && deletedAt < selectedMonthEnd) {
        calculateToDate = deletedAt;
    }

    const activeDays = inclusiveCompanyLocalDays(
        calculateFromDate,
        calculateToDate,
        monthBounds.zone
    );

    const currentSetting = await PayrollSetting.findOne({
        assigneeId: assigneeOid,
        company: companyOid,
    }).lean();

    if (!currentSetting) {
        return null;
    }

    let settingToUse: any = null;
    const effectedDate = currentSetting.effectedDate
        ? new Date(currentSetting.effectedDate)
        : new Date(0);

    if (effectedDate > selectedMonthEnd) {
        const historyRecord = await PayrollHistory.findOne({
            assigneeId: assigneeOid,
            company: companyOid,
            effectedDate: { $lte: selectedMonthEnd },
        })
            .sort({ effectedDate: -1, _id: -1 })
            .lean();

        settingToUse = historyRecord || currentSetting;
    } else {
        settingToUse = currentSetting;
    }

    const dailyAttendances = await DailyAttendance.find({
        assigneeId: assigneeOid,
        companyId: companyOid,
        date: { $gte: calculateFromDate, $lte: calculateToDate },
        isDeleted: 0,
    }).lean();

    let leaveDeductDays = 0;
    let absentDeductDays = 0;
    let totalPresentDays = 0;
    let totalHolidays = 0;
    let totalGrossMinutes = 0;
    let totalEffectiveMinutes = 0;

    for (const att of dailyAttendances) {
        if (att.autoAttendanceStatus === DailyAttendanceStatus.PRESENT) {
            totalPresentDays += 1;
        } else if (att.autoAttendanceStatus === DailyAttendanceStatus.HOLIDAY) {
            totalHolidays += 1;
        }
        totalGrossMinutes += Number(att.grossMinutes ?? 0);
        totalEffectiveMinutes += Number(att.effectiveMinutes ?? 0);

        let processed = false;

        if (att.hasLeaveApplied) {
            if (att.leaveDurationType === LeaveDurationType.FULL_DAY) {
                if (att.leaveType === LeaveType.PAID) {
                    processed = true;
                } else if (att.leaveType === LeaveType.UNPAID) {
                    leaveDeductDays += 1.0;
                    processed = true;
                }
            } else if (
                att.leaveDurationType === LeaveDurationType.FIRST_HALF ||
                att.leaveDurationType === LeaveDurationType.SECOND_HALF
            ) {
                if (att.leaveType === LeaveType.PAID) {
                    processed = true;
                } else if (att.leaveType === LeaveType.UNPAID) {
                    leaveDeductDays += 0.5;
                    processed = true;
                }
            }
        }

        if (!processed && att.hasManualEntryAction) {
            if (att.manualEntryActionType === ManualEntryActionType.PENALTY_DEDUCTION) {
                processed = true;
            } else if (att.manualEntryActionType === ManualEntryActionType.DELETE_ATTENDANCE) {
                // Deleting the session does not add its own cut. A remaining Absent status is handled below.
            } else if (att.manualEntryActionType === ManualEntryActionType.HALF_DAY) {
                absentDeductDays += 0.5;
                processed = true;
            } else if (att.manualEntryActionType === ManualEntryActionType.ABSENT) {
                absentDeductDays += 1.0;
                processed = true;
            }
        }

        if (!processed && att.hasApprovalRejection) {
            if (att.approvalRejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
                processed = true;
            } else if (
                att.approvalRejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT
            ) {
                absentDeductDays += 1.0;
                processed = true;
            } else if (
                att.approvalRejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE
            ) {
                leaveDeductDays += 0.5;
                processed = true;
            }
        }

        // A day marked Absent, with no leave, manual absence, or approval already counted.
        if (!processed && att.status === DailyAttendanceStatus.ABSENT) {
            absentDeductDays += 1.0;
        }
    }

    // A day that already occurred and never got a row is not in the loop above, so it would stay paid.
    absentDeductDays += absentDaysWithNoAttendanceRow({
        from: calculateFromDate,
        to: calculateToDate,
        zone: monthBounds.zone,
        attendanceDates: dailyAttendances.map((att) => att.date),
    });

    const netWage = settingToUse.netWage || 0;
    const perDayWage = totalDaysInMonth > 0 ? netWage / totalDaysInMonth : 0;
    const presentDaysWage = perDayWage * activeDays;
    const leaveDeductions = perDayWage * leaveDeductDays;
    const absentDeductions = perDayWage * absentDeductDays;

    return {
        settingToUse,
        totalDaysInMonth,
        activeDays,
        perDayWage,
        presentDaysWage,
        leaveDeductions,
        absentDeductions,
        totalPresentDays,
        totalHolidays,
        totalGrossMinutes,
        totalEffectiveMinutes,
    };
}

/** Per-day rate from monthly netWage (same as Process Payroll). */
export function perDayWageFromNetWage(netWage: number, daysInMonth: number): number {
    if (!daysInMonth || daysInMonth <= 0) return 0;
    return Number((Number(netWage || 0) / daysInMonth).toFixed(2));
}

// Monthly Attendance Summury
export const getMonthlyAttendanceSummaryData = async (
    companyId: string,
    guardId: string,
    month: number,
    year: number
) => {
    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
        throw throwError("guard.Invalid_guard_id", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    const guard = await findPayrollSubjectUser(guardId, companyId);
    if (!guard) throw throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

    // Validate month and year
    if (!month || !year || month < 1 || month > 12) {
        throw throwError("salary.Invalid_month_or_year", StatusCodes.BAD_REQUEST);
    }

    // Company-local month. YYYY-MM-DD via Date.parse is UTC midnight and drops the last evening.
    const monthBounds = await companyLocalMonthBoundsForCompany(companyId, year, month);
    const startDate = monthBounds.start;
    const endDate = monthBounds.end;
    const selectedMonthStart = monthBounds.start;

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
                                    { $in: ["$userType", PAYROLL_SUBJECT_USER_TYPES] },
                                    {
                                        $or: [{ $eq: ["$deletedAt", null] }, { $gt: ["$deletedAt", selectedMonthStart] }],
                                    },
                                    ...(guardId && mongoose.Types.ObjectId.isValid(guardId)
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
                    ...payrollProfileCoalesceStages({ userIdField: "$_id", as: "guardDetails" }),
                    {
                        $match: {
                            guardDetails: { $ne: null },
                        },
                    },
                    {
                        $match: {
                            $expr: {
                                $or: [{ $eq: ["$deletedAt", null] }, { $gte: ["$deletedAt", "$guardDetails.joinDate"] }],
                            },
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            email: 1,
                            mobile: 1,
                            countryId: 1,
                            userType: 1,
                            guardDetails: 1,
                            isDeleted: 1,
                            deletedAt: 1,
                        },
                    },
                ],
                as: "guards",
            },
        },
        {
            $unwind: "$guards",
        },

        // Get company availability settings
        {
            $lookup: {
                from: "availabilitysettings",
                let: { companyId: new mongoose.Types.ObjectId(companyId) },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [{ $eq: ["$user", "$$companyId"] }],
                            },
                        },
                    },
                ],
                as: "availabilitySettings",
            },
        },
        { $unwind: "$availabilitySettings" },

        // Get daily attendance records
        {
            $lookup: {
                from: "dailyattendances",
                let: { guardId: "$guards._id" },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$assigneeId", "$$guardId"] },
                                    { $eq: ["$isDeleted", 0] },
                                    { $gte: ["$date", new Date(startDate)] },
                                    { $lte: ["$date", new Date(endDate)] },
                                ],
                            },
                        },
                    },
                ],
                as: "dailyAttendances",
            },
        },

        // Get leave records
        {
            $lookup: {
                from: "leaves",
                let: {
                    guardId: "$guards._id",
                    startDate: new Date(startDate),
                    endDate: new Date(endDate),
                },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$userId", "$$guardId"] },
                                    { $eq: ["$status", LeaveStatus.APPROVED] },
                                    { $eq: ["$isDeleted", 0] },
                                    {
                                        $gt: [
                                            {
                                                $size: {
                                                    $filter: {
                                                        input: "$leaveDate",
                                                        as: "ld",
                                                        cond: {
                                                            $and: [{ $gte: ["$$ld.date", "$$startDate"] }, { $lte: ["$$ld.date", "$$endDate"] }],
                                                        },
                                                    },
                                                },
                                            },
                                            0,
                                        ],
                                    },
                                ],
                            },
                        },
                    },
                    {
                        $addFields: {
                            currentMonthLeaves: {
                                $filter: {
                                    input: "$leaveDate",
                                    as: "ld",
                                    cond: {
                                        $and: [{ $gte: ["$$ld.date", "$$startDate"] }, { $lte: ["$$ld.date", "$$endDate"] }],
                                    },
                                },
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
                                    { $gte: ["$date", new Date(startDate)] },
                                    { $lte: ["$date", new Date(endDate)] },
                                ],
                            },
                        },
                    },
                ],
                as: "holidays",
            },
        },

        // Group by guard ID to avoid duplicates
        {
            $group: {
                _id: "$guards._id",
                guard: { $first: "$guards" },
                availabilitySettings: { $first: "$availabilitySettings" },
                dailyAttendances: { $first: "$dailyAttendances" },
                leaves: { $first: "$leaves" },
                holidays: { $first: "$holidays" },
            },
        },

        // Get company details
        {
            $lookup: {
                from: "users",
                let: { companyId: new mongoose.Types.ObjectId(companyId) },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$_id", "$$companyId"] },
                                    { $eq: ["$userType", UserType.COMPANY] },
                                    // { $eq: ["$isDeleted", 0] },
                                    {
                                        $or: [{ $eq: ["$deletedAt", null] }, { $gt: ["$deletedAt", selectedMonthStart] }],
                                    },
                                ],
                            },
                        },
                    },
                    {
                        $lookup: {
                            from: "companies",
                            localField: "_id",
                            foreignField: "company",
                            pipeline: [
                                {
                                    $project: {
                                        _id: 1,
                                        address: 1,
                                        companyName: 1,
                                        logo: 1,
                                    },
                                },
                            ],
                            as: "companyDetails",
                        },
                    },
                    {
                        $unwind: {
                            path: "$companyDetails",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            email: 1,
                            mobile: 1,
                            countryId: 1,
                            address: 1,
                            companyDetails: 1,
                        },
                    },
                ],
                as: "company",
            },
        },
        {
            $unwind: {
                path: "$company",
                preserveNullAndEmptyArrays: true,
            },
        },

        // Get payroll settings
        {
            $lookup: {
                from: "payrollsettings",
                let: {
                    guardId: "$guard._id",
                    companyId: new mongoose.Types.ObjectId(companyId),
                },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [{ $eq: ["$assigneeId", "$$guardId"] }, { $eq: ["$company", "$$companyId"] }],
                            },
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            basicWage: 1,
                            grossWage: 1,
                            netWage: 1,
                            bankDetails: 1,
                        },
                    },
                ],
                as: "payrollSetting",
            },
        },
        {
            $unwind: { path: "$payrollSetting", preserveNullAndEmptyArrays: true },
        },

        // Get salary
        {
            $lookup: {
                from: "salaries",
                let: {
                    guardId: "$guard._id",
                    companyId: new mongoose.Types.ObjectId(companyId),
                },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$assigneeId", "$$guardId"] },
                                    { $eq: ["$company", "$$companyId"] },
                                    { $eq: ["$month", +month] },
                                    { $eq: ["$year", +year] },
                                    { $eq: ["$isSalaryGiven", false] },
                                ],
                            },
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            overtimeMinutes: 1,
                            overtimeAmount: 1,
                            isOvertimeUpdated: 1,
                            bonus: 1,
                            penaltyDeductions: 1,
                        },
                    },
                ],
                as: "salary",
            },
        },
        {
            $unwind: { path: "$salary", preserveNullAndEmptyArrays: true },
        },
        // Company salary setting
        {
            $lookup: {
                from: "compnaysettings",
                let: {},
                pipeline: [
                    {
                        $match: {
                            companyId: new mongoose.Types.ObjectId(companyId),
                            type: SettingType.ADTTENDANCEDAY,
                            isDeleted: 0,
                        },
                    },
                    {
                        $limit: 1,
                    },
                ],
                as: "salarySetting",
            },
        },
        {
            $unwind: {
                path: "$salarySetting",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $addFields: {
                deletedDayOfMonth: {
                    $cond: [
                        {
                            $and: [{ $ne: ["$guard.deletedAt", null] }, { $ne: ["$guard.guardDetails.joinDate", null] }],
                        },
                        {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: [{ $month: "$guard.deletedAt" }, { $month: "$guard.guardDetails.joinDate" }] },
                                        { $eq: [{ $year: "$guard.deletedAt" }, { $year: "$guard.guardDetails.joinDate" }] },
                                    ],
                                },
                                {
                                    $max: [
                                        1,
                                        {
                                            $ceil: {
                                                $divide: [
                                                    { $subtract: ["$guard.deletedAt", "$guard.guardDetails.joinDate"] },
                                                    1000 * 60 * 60 * 24,
                                                ],
                                            },
                                        },
                                    ],
                                },
                                { $dayOfMonth: "$guard.deletedAt" },
                            ],
                        },
                        null,
                    ],
                },
            },
        },
        {
            $addFields: {
                isEligibleForSalary: true,
            },
        },

        // Calculate summary
        {
            $addFields: {
                summary: {
                    // All leaves calculation
                    $let: {
                        vars: {
                            paidLeaves: {
                                $sum: {
                                    $map: {
                                        input: {
                                            $filter: {
                                                input: "$leaves",
                                                as: "l",
                                                cond: { $eq: ["$$l.leaveType", LeaveType.PAID] },
                                            },
                                        },
                                        as: "l",
                                        in: {
                                            $sum: {
                                                $map: {
                                                    input: "$$l.currentMonthLeaves",
                                                    as: "ld",
                                                    in: {
                                                        $cond: {
                                                            if: {
                                                                $eq: ["$$ld.durationType", LeaveDurationType.FULL_DAY],
                                                            },
                                                            then: 1,
                                                            else: 0.5,
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            unpaidLeaves: {
                                $sum: {
                                    $map: {
                                        input: {
                                            $filter: {
                                                input: "$leaves",
                                                as: "l",
                                                cond: { $eq: ["$$l.leaveType", LeaveType.UNPAID] },
                                            },
                                        },
                                        as: "l",
                                        in: {
                                            $sum: {
                                                $map: {
                                                    input: "$$l.currentMonthLeaves",
                                                    as: "ld",
                                                    in: {
                                                        $cond: {
                                                            if: {
                                                                $eq: ["$$ld.durationType", LeaveDurationType.FULL_DAY],
                                                            },
                                                            then: 1,
                                                            else: 0.5,
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            compOffLeaves: {
                                $sum: {
                                    $map: {
                                        input: {
                                            $filter: {
                                                input: "$leaves",
                                                as: "l",
                                                cond: { $eq: ["$$l.leaveType", LeaveType.COMP_OFFS] },
                                            },
                                        },
                                        as: "l",
                                        in: {
                                            $sum: {
                                                $map: {
                                                    input: "$$l.currentMonthLeaves",
                                                    as: "ld",
                                                    in: {
                                                        $cond: {
                                                            if: {
                                                                $eq: ["$$ld.durationType", LeaveDurationType.FULL_DAY],
                                                            },
                                                            then: 1,
                                                            else: 0.5,
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            floaterLeaves: {
                                $sum: {
                                    $map: {
                                        input: {
                                            $filter: {
                                                input: "$leaves",
                                                as: "l",
                                                cond: { $eq: ["$$l.leaveType", LeaveType.FLOATER] },
                                            },
                                        },
                                        as: "l",
                                        in: {
                                            $sum: {
                                                $map: {
                                                    input: "$$l.currentMonthLeaves",
                                                    as: "ld",
                                                    in: {
                                                        $cond: {
                                                            if: {
                                                                $eq: ["$$ld.durationType", LeaveDurationType.FULL_DAY],
                                                            },
                                                            then: 1,
                                                            else: 0.5,
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            // total gross minutes calculation
                            totalGrossMinutes: {
                                $sum: "$dailyAttendances.grossMinutes",
                            },
                            // total effective minutes calculation
                            totalEffectiveMinutes: {
                                $sum: "$dailyAttendances.effectiveMinutes",
                            },
                        },
                        in: {
                            // total working days calculation
                            totalWorkingDays: {
                                $size: {
                                    $filter: {
                                        input: "$dailyAttendances",
                                        as: "attendance",
                                        cond: {
                                            $and: [
                                                { $ne: ["$$attendance.autoAttendanceStatus", DailyAttendanceStatus.CMP_NOT_AVAILABLE] }, // Present days
                                                { $eq: ["$$attendance.isDeleted", 0] },
                                            ],
                                        },
                                    },
                                },
                            },
                            // total present days calculation
                            totalPresentDays: {
                                $size: {
                                    $filter: {
                                        input: "$dailyAttendances",
                                        as: "attendance",
                                        cond: {
                                            $and: [
                                                { $eq: ["$$attendance.autoAttendanceStatus", DailyAttendanceStatus.PRESENT] }, // Present days
                                                { $eq: ["$$attendance.isDeleted", 0] },
                                            ],
                                        },
                                    },
                                },
                            },
                            leaves: {
                                paid: "$$paidLeaves",
                                unpaid: "$$unpaidLeaves",
                                compOffs: "$$compOffLeaves",
                                floater: "$$floaterLeaves",
                            },
                            totalLeaves: {
                                $add: ["$$paidLeaves", "$$unpaidLeaves", "$$compOffLeaves", "$$floaterLeaves"],
                            },
                            totalHolidays: {
                                $size: {
                                    $filter: {
                                        input: "$dailyAttendances",
                                        as: "attendance",
                                        cond: {
                                            $and: [
                                                { $eq: ["$$attendance.autoAttendanceStatus", DailyAttendanceStatus.HOLIDAY] },
                                                { $eq: ["$$attendance.isDeleted", 0] },
                                            ],
                                        },
                                    },
                                },
                            },
                            // total gross minutes calculation
                            totalGrossMinutes: "$$totalGrossMinutes",
                            // total effective minutes calculation
                            totalEffectiveMinutes: "$$totalEffectiveMinutes",
                            // total overtime minutes calculation
                            overtimeMinutes: {
                                $cond: {
                                    if: { $eq: ["$salary.isOvertimeUpdated", true] },
                                    then: { $ifNull: ["$salary.overtimeMinutes", 0] },
                                    else: {
                                        $let: {
                                            vars: {
                                                // Positive overtime
                                                positiveOvertime: {
                                                    $sum: {
                                                        $map: {
                                                            input: "$dailyAttendances",
                                                            as: "attendance",
                                                            in: {
                                                                $cond: {
                                                                    if: {
                                                                        $and: [
                                                                            { $eq: ["$$attendance.isDeleted", 0] },
                                                                            {
                                                                                $or: [
                                                                                    // Case 1: LEAVE, HOLIDAY, CMP_NOT_AVAILABLE with check-in & check-out
                                                                                    {
                                                                                        $and: [
                                                                                            {
                                                                                                $in: [
                                                                                                    "$$attendance.autoAttendanceStatus",
                                                                                                    [
                                                                                                        DailyAttendanceStatus.LEAVE,
                                                                                                        DailyAttendanceStatus.HOLIDAY,
                                                                                                        DailyAttendanceStatus.CMP_NOT_AVAILABLE,
                                                                                                    ],
                                                                                                ],
                                                                                            }, // LEAVE, HOLIDAY, CMP_NOT_AVAILABLE
                                                                                            { $ne: ["$$attendance.checkIn", null] },
                                                                                            { $ne: ["$$attendance.checkOut", null] },
                                                                                        ],
                                                                                    },
                                                                                    // Case 2: effective > gross
                                                                                    {
                                                                                        $gt: [
                                                                                            { $ifNull: ["$$attendance.effectiveMinutes", 0] },
                                                                                            { $ifNull: ["$$attendance.grossMinutes", 0] },
                                                                                        ],
                                                                                    },
                                                                                ],
                                                                            },
                                                                        ],
                                                                    },
                                                                    then: {
                                                                        $cond: {
                                                                            if: {
                                                                                $and: [
                                                                                    {
                                                                                        $in: [
                                                                                            "$$attendance.autoAttendanceStatus",
                                                                                            [
                                                                                                DailyAttendanceStatus.LEAVE,
                                                                                                DailyAttendanceStatus.HOLIDAY,
                                                                                                DailyAttendanceStatus.CMP_NOT_AVAILABLE,
                                                                                            ],
                                                                                        ],
                                                                                    },
                                                                                    { $ne: ["$$attendance.checkIn", null] },
                                                                                    { $ne: ["$$attendance.checkOut", null] },
                                                                                ],
                                                                            },
                                                                            then: { $ifNull: ["$$attendance.effectiveMinutes", 0] },
                                                                            else: {
                                                                                $subtract: [
                                                                                    { $ifNull: ["$$attendance.effectiveMinutes", 0] },
                                                                                    { $ifNull: ["$$attendance.grossMinutes", 0] },
                                                                                ],
                                                                            },
                                                                        },
                                                                    },
                                                                    else: 0,
                                                                },
                                                            },
                                                        },
                                                    },
                                                },

                                                // Deduction when effective < gross AND status is normal
                                                negativeOvertime: {
                                                    $sum: {
                                                        $map: {
                                                            input: "$dailyAttendances",
                                                            as: "attendance",
                                                            in: {
                                                                $cond: {
                                                                    if: {
                                                                        $and: [
                                                                            { $eq: ["$$attendance.isDeleted", 0] },
                                                                            {
                                                                                $not: {
                                                                                    $in: [
                                                                                        "$$attendance.autoAttendanceStatus",
                                                                                        [
                                                                                            DailyAttendanceStatus.LEAVE,
                                                                                            DailyAttendanceStatus.HOLIDAY,
                                                                                            DailyAttendanceStatus.CMP_NOT_AVAILABLE,
                                                                                        ],
                                                                                    ],
                                                                                },
                                                                            },
                                                                            {
                                                                                $lt: [
                                                                                    { $ifNull: ["$$attendance.effectiveMinutes", 0] },
                                                                                    { $ifNull: ["$$attendance.grossMinutes", 0] },
                                                                                ],
                                                                            },
                                                                        ],
                                                                    },
                                                                    then: {
                                                                        $subtract: [
                                                                            { $ifNull: ["$$attendance.grossMinutes", 0] },
                                                                            { $ifNull: ["$$attendance.effectiveMinutes", 0] },
                                                                        ],
                                                                    },
                                                                    else: 0,
                                                                },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                            in: {
                                                $cond: {
                                                    if: { $gt: ["$$positiveOvertime", "$$negativeOvertime"] },
                                                    then: { $subtract: ["$$positiveOvertime", "$$negativeOvertime"] },
                                                    else: 0,
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            // overtimeMinutes: {
                            //     $cond: {
                            //         if: { $eq: ["$salary.isOvertimeUpdated", true] },
                            //         then: { $ifNull: ["$salary.overtimeMinutes", 0] },
                            //         else: {
                            //             $let: {
                            //                 vars: {
                            //                     effective: { $ifNull: ["$$totalEffectiveMinutes", 0] },
                            //                     gross: { $ifNull: ["$$totalGrossMinutes", 0] }
                            //                 },
                            //                 in: {
                            //                     $cond: {
                            //                         if: { $gt: ["$$effective", "$$gross"] },
                            //                         then: { $subtract: ["$$effective", "$$gross"] },
                            //                         else: 0
                            //                     }
                            //                 }
                            //             }
                            //         }
                            //     }
                            // }
                        },
                    },
                },
            },
        },
        // Payroll summury
        {
            $addFields: {
                payrollSummary: {
                    $let: {
                        vars: {
                            // Placeholder — overwritten below with Path A (employed-days) wage parts
                            totalWage: { $ifNull: ["$payrollSetting.netWage", 0] },
                            perDayWage: 0,
                            hourlyRate: 0,
                        },
                        in: {
                            totalWage: { $round: ["$$totalWage", 2] },
                            perDayWage: 0,
                            presentDaysWage: 0,
                            overTimeAmount: {
                                $round: [
                                    {
                                        $divide: [
                                            {
                                                $multiply: ["$summary.overtimeMinutes", "$$hourlyRate"],
                                            },
                                            60,
                                        ],
                                    },
                                    2,
                                ],
                            },
                            unpaidLeaveCut: 0,
                            leaveDeductions: 0,
                            absentDeductions: 0,
                            penaltyDeductions: { $ifNull: ["$salary.penaltyDeductions", 0] },
                            finalPay: 0,
                        },
                    },
                },
            },
        },
        // Project final output
        {
            $project: {
                _id: 0,
                company: 1,
                guard: 1,
                summary: 1,
                payrollSetting: 1,
                payrollSummary: 1,
                salarySetting: 1,
                salary: {
                    bonus: { $ifNull: ["$salary.bonus", 0] },
                    overtimeMinutes: { $ifNull: ["$salary.overtimeMinutes", 0] },
                    overtimeAmount: { $ifNull: ["$salary.overtimeAmount", 0] },
                    isOvertimeUpdated: { $ifNull: ["$salary.isOvertimeUpdated", false] },
                    penaltyDeductions: { $ifNull: ["$salary.penaltyDeductions", 0] },
                },
                deletedDayOfMonth: 1,
                isEligibleForSalary: 1,
            },
        },
        { $sort: { "guard.name": 1 } },
    ];

    const [result] = await Attendance.aggregate(pipeline);
    if (!result || !Object.keys(result).length) {
        return {};
    }

    // Align preview with Process Payroll / updateSalaryRecord (employed days, not present days)
    const wageParts = await calculateAssigneeMonthEmploymentWage({
        assigneeId: guardId,
        companyId,
        month,
        year,
        userType: guard.userType,
    });

    if (wageParts) {
        const bonus = Number(result.salary?.bonus ?? 0);
        const penaltyDeductions = Number(
            result.salary?.penaltyDeductions ?? result.payrollSummary?.penaltyDeductions ?? 0
        );
        const overtimeAmount = Number(result.salary?.overtimeAmount ?? 0);
        const presentDaysWage = Number(wageParts.presentDaysWage.toFixed(2));
        const perDayWage = Number(wageParts.perDayWage.toFixed(2));
        const leaveDeductions = Number(wageParts.leaveDeductions.toFixed(2));
        const absentDeductions = Number(wageParts.absentDeductions.toFixed(2));
        const finalPay = computeMonthlyNetPay({
            presentDaysWage,
            overtimeAmount,
            bonus,
            leaveDeductions,
            absentDeductions,
            penaltyDeductions,
        });

        result.payrollSummary = {
            ...(result.payrollSummary || {}),
            totalWage: Number(wageParts.settingToUse?.netWage || 0),
            perDayWage,
            presentDaysWage,
            unpaidLeaveCut: leaveDeductions,
            leaveDeductions,
            absentDeductions,
            penaltyDeductions,
            overTimeAmount: overtimeAmount,
            finalPay,
            netSalary: finalPay,
        };

        if (result.summary) {
            result.summary.totalWorkingDays = wageParts.totalDaysInMonth;
            result.summary.totalPresentDays = wageParts.totalPresentDays;
            result.summary.totalHolidays = wageParts.totalHolidays;
            result.summary.totalGrossMinutes = wageParts.totalGrossMinutes;
            result.summary.totalEffectiveMinutes = wageParts.totalEffectiveMinutes;
        }

        if (result.payrollSetting) {
            result.payrollSetting.basicWage = wageParts.settingToUse?.basicWage ?? result.payrollSetting.basicWage;
            result.payrollSetting.grossWage = wageParts.settingToUse?.grossWage ?? result.payrollSetting.grossWage;
            result.payrollSetting.netWage = wageParts.settingToUse?.netWage ?? result.payrollSetting.netWage;
        }
    }

    return result;
};

// Create/Update Salary
export const createSalaryRecord = async (
    guardId: string,
    companyId: string,
    month: number,
    year: number,
    attendanceData: any,
    payrollSetting: any,
    existingSalary: any,
    workedDays: number
) => {
    const summary = attendanceData?.summary || {};
    // const taxSlabs = attendanceData?.taxSettings?.taxSlabs || [];

    const hourlyWage = 0;
    const overTimeWage = 1;
    const effectiveOvertimeMinutes = !existingSalary?.isOvertimeUpdated
        ? summary?.overtimeMinutes
        : existingSalary?.overtimeMinutes;
    const calculatedOvertimeAmount = (effectiveOvertimeMinutes * hourlyWage * overTimeWage) / 60;

    const wageParts = await calculateAssigneeMonthEmploymentWage({
        assigneeId: guardId,
        companyId,
        month,
        year,
    });

    const setting = wageParts?.settingToUse || attendanceData?.payrollSetting || payrollSetting || {};
    const presentDaysWage = wageParts?.presentDaysWage ?? 0;
    const leaveDeductions = wageParts?.leaveDeductions ?? 0;
    const absentDeductions = wageParts?.absentDeductions ?? 0;
    const perDayWage = wageParts?.perDayWage ?? 0;
    const penaltyDeductions = existingSalary?.penaltyDeductions ?? 0;
    const bonus = existingSalary?.bonus ?? 0;

    // const preTaxPay = computeMonthlyNetPay({
    //     presentDaysWage,
    //     overtimeAmount: calculatedOvertimeAmount,
    //     bonus,
    //     leaveDeductions,
    //     absentDeductions,
    //     penaltyDeductions,
    //     taxAmount: 0,
    // });
    // const taxAmount = taxSlabs.length ? calculateTax(preTaxPay, taxSlabs) : existingSalary?.taxAmount || 0;
    const finalSalary = computeMonthlyNetPay({
        presentDaysWage,
        overtimeAmount: calculatedOvertimeAmount,
        bonus,
        leaveDeductions,
        absentDeductions,
        penaltyDeductions,
    });

    const commonFields = {
        basicWage: setting.basicWage || 0,
        grossWage: setting.grossWage || 0,
        netWage: setting.netWage || 0,
        totalAttendanceDays: wageParts?.activeDays ?? workedDays,
        totalWorkingDays: wageParts?.totalDaysInMonth || summary.totalWorkingDays || 0,
        totalPresentDays: wageParts?.totalPresentDays ?? summary.totalPresentDays ?? 0,
        totalHolidays: wageParts?.totalHolidays ?? summary.totalHolidays ?? 0,
        totalGrossMinutes: wageParts?.totalGrossMinutes ?? summary.totalGrossMinutes ?? 0,
        totalEffectiveMinutes:
            wageParts?.totalEffectiveMinutes ?? summary.totalEffectiveMinutes ?? 0,
        perDayWage,
        presentDaysWage,
        hourlyWage,
        overTimeWage,
        overtimeMinutes: effectiveOvertimeMinutes,
        overtimeAmount: calculatedOvertimeAmount,
        leaveDeductions,
        absentDeductions,
        penaltyDeductions,
        bankDetails: setting.bankDetails || payrollSetting?.bankDetails || {},
        // taxAmount,
        taxAmount: 0,
        finalSalary,
    };

    if (existingSalary) {
        return {
            ...commonFields,
            bonus: existingSalary?.bonus,
        };
    }

    return new Salary({
        assigneeId: guardId,
        company: companyId,
        month,
        year,
        ...commonFields,
        bonus: 0,
        status: SalaryStatus.PENDING,
    });
};

// Update salary — same employment-days / netWage model as Process Payroll
export const updateSalaryRecord = async (attendanceData: any, payrollSetting: any, existingSalary: any) => {
    const summary = attendanceData?.summary || {};
    // const taxSlabs = attendanceData?.taxSettings?.taxSlabs || [];

    const hourlyWage = 0;
    const overTimeWage = 1;
    const effectiveOvertimeMinutes = !existingSalary.isOvertimeUpdated
        ? summary?.overtimeMinutes
        : existingSalary?.overtimeMinutes;
    const calculatedOvertimeAmount = (effectiveOvertimeMinutes * hourlyWage * overTimeWage) / 60;

    const wageParts = await calculateAssigneeMonthEmploymentWage({
        assigneeId: existingSalary.assigneeId,
        companyId: existingSalary.company,
        month: existingSalary.month,
        year: existingSalary.year,
    });

    const setting =
        wageParts?.settingToUse ||
        attendanceData?.payrollSetting ||
        payrollSetting ||
        {};
    const presentDaysWage = wageParts?.presentDaysWage ?? existingSalary.presentDaysWage ?? 0;
    const leaveDeductions = wageParts?.leaveDeductions ?? 0;
    const absentDeductions = wageParts?.absentDeductions ?? 0;
    const perDayWage = wageParts?.perDayWage ?? existingSalary.perDayWage ?? 0;
    const penaltyDeductions = existingSalary?.penaltyDeductions ?? 0;
    const bonus = existingSalary?.bonus ?? 0;

    // const preTaxPay = computeMonthlyNetPay({
    //     presentDaysWage,
    //     overtimeAmount: calculatedOvertimeAmount,
    //     bonus,
    //     leaveDeductions,
    //     absentDeductions,
    //     penaltyDeductions,
    //     taxAmount: 0,
    // });
    // const taxAmount = taxSlabs.length ? calculateTax(preTaxPay, taxSlabs) : existingSalary?.taxAmount || 0;
    const finalSalary = computeMonthlyNetPay({
        presentDaysWage,
        overtimeAmount: calculatedOvertimeAmount,
        bonus,
        leaveDeductions,
        absentDeductions,
        penaltyDeductions,
    });

    return {
        basicWage: setting.basicWage || 0,
        grossWage: setting.grossWage || 0,
        netWage: setting.netWage || 0,
        totalWorkingDays: wageParts?.totalDaysInMonth || summary.totalWorkingDays || 0,
        totalAttendanceDays: wageParts?.activeDays ?? existingSalary.totalAttendanceDays,
        totalPresentDays: wageParts?.totalPresentDays ?? summary.totalPresentDays ?? 0,
        totalHolidays: wageParts?.totalHolidays ?? summary.totalHolidays ?? 0,
        totalGrossMinutes: wageParts?.totalGrossMinutes ?? summary.totalGrossMinutes ?? 0,
        totalEffectiveMinutes:
            wageParts?.totalEffectiveMinutes ?? summary.totalEffectiveMinutes ?? 0,
        perDayWage,
        presentDaysWage,
        hourlyWage,
        overTimeWage,
        overtimeMinutes: effectiveOvertimeMinutes,
        overtimeAmount: calculatedOvertimeAmount,
        leaveDeductions,
        absentDeductions,
        penaltyDeductions,
        bankDetails:
            setting.bankDetails ||
            attendanceData?.payrollSetting?.bankDetails ||
            payrollSetting?.bankDetails ||
            {},
        bonus: existingSalary?.bonus,
        // taxAmount,
        taxAmount: 0,
        finalSalary,
        status: SalaryStatus.PENDING,
    };
};

// Formate salary
export const formatSalaryResponse = (
    salary: any,
    guard: any,
    guardDetails: any,
    company: any,
    companyDetails: any,
    payrollSetting: any
) => {
    const leaves = salary.leaves || { paid: 0, unpaid: 0, compOffs: 0, floater: 0 };
    const totalLeaves = leaves.paid + leaves.unpaid + leaves.compOffs + leaves.floater;

    const {
        _id,
        basicWage,
        grossWage,
        netWage,
        hourlyWage,
        overTimeWage,
        bankDetails,
        totalWorkingDays,
        totalPresentDays,
        totalHolidays,
        totalGrossMinutes,
        totalEffectiveMinutes,
        overtimeMinutes,
        perDayWage,
        presentDaysWage,
        overtimeAmount,
        leaveDeductions,
        absentDeductions,
        penaltyDeductions,
        // taxAmount,
        finalSalary,
        isSalaryGiven,
        isEmailSent,
        releasedAt,
        releasedBy,
        status,
        bonus = 0,
        bonusNote = "",
        notes = "",
    } = salary;

    return {
        guard: {
            _id: salary.assigneeId,
            name: guard?.name || "",
            email: guard?.email || "",
            mobile: guard?.mobile || "",
            countryId: guard?.countryId || null,
            profileImage: guard?.profileImage || null,
            isDeleted: guard?.isDeleted,
            deletedAt: guard?.deletedAt,
            guardDetails: guardDetails && {
                _id: guardDetails._id,
                gender: guardDetails.gender,
                dateOfBirth: guardDetails.dateOfBirth,
                height: guardDetails.height,
                weight: guardDetails.weight,
                language: guardDetails.language,
                guardType: guardDetails.guardType,
                joinDate: guardDetails.joinDate,
                guardNumber: guardDetails.guardNumber,
                notes: guardDetails.notes,
            },
        },
        company: company && {
            _id: company._id,
            name: company.name,
            email: company.email,
            mobile: company.mobile,
            companyDetails: companyDetails && {
                _id: companyDetails._id,
                companyName: companyDetails.companyName,
                address: companyDetails.address,
                logo: companyDetails.logo,
            },
        },
        payrollSetting: {
            _id,
            basicWage: basicWage || payrollSetting.basicWage,
            grossWage: grossWage || payrollSetting.grossWage,
            netWage: netWage || payrollSetting.netWage,
            hourlyWage: hourlyWage || payrollSetting.hourlyWage,
            overTimeWage: overTimeWage || payrollSetting.overTimeWage,
            bankDetails: bankDetails || payrollSetting.bankDetails,
        },
        summary: {
            totalWorkingDays,
            totalPresentDays,
            leaves,
            totalLeaves,
            totalHolidays,
            totalGrossMinutes,
            totalEffectiveMinutes,
            overtimeMinutes,
        },
        payrollSummary: {
            totalWage: netWage,
            perDayWage,
            presentDaysWage,
            overTimeAmount: overtimeAmount,
            unpaidLeaveCut: leaveDeductions,
            leaveDeductions: leaveDeductions ?? 0,
            absentDeductions: absentDeductions ?? 0,
            penaltyDeductions: penaltyDeductions ?? 0,
            // taxAmount,
            taxAmount: 0,
            finalPay: finalSalary,
            netSalary: finalSalary,
        },
        isSalaryGiven,
        isEmailSent: isEmailSent || false,
        salaryReleasedAt: releasedAt,
        salaryReleasedBy: releasedBy,
        salaryStatus: status,
        bonus,
        bonusNote,
        notes,
        isEligibleForSalary: true,
    };
};
