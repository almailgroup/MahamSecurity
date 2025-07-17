import cron from "node-cron";
import { User } from "../models/userModel";
import { LeaveDurationType, LeaveStatus, LeaveType, SalaryStatus, SettingType, UserType } from "../utils/enum";
import moment from "moment";
import { Guard } from "../models/guardModel";
import { PayrollSetting } from "../models/payrollSettingModel";
import { Attendance } from "../models/attendanceModel";
import mongoose, { PipelineStage, Types } from "mongoose";
import { throwError } from "../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { findUserByCompany } from "../utils/helper/userHelper";
import { calculateTax } from "../utils/helper/commonHelper";
import { NewSalary } from "../models/newSalaryModel";

const getMonthlyAttendanceSummaryData = async (
    companyId: string,
    guardId: string,
    month: number,
    year: number
) => {
    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
        throw throwError(
            "guard.Invalid_guard_id",
            StatusCodes.UNPROCESSABLE_ENTITY
        );
    }

    const guard = await findUserByCompany(guardId, companyId, UserType.GUARD);
    if (!guard) throw throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

    // Validate month and year
    if (!month || !year || month < 1 || month > 12) {
        throw throwError("salary.Invalid_month_or_year", StatusCodes.BAD_REQUEST);
    }

    // Calculate start and end dates for the month
    const startDate = moment()
        .year(year)
        .month(month - 1)
        .date(1)
        .utc()
        .startOf("month")
        .format("YYYY-MM-DD");
    const endDate = moment()
        .year(year)
        .month(month - 1)
        .date(1)
        .utc()
        .endOf("month")
        .format("YYYY-MM-DD");

    const selectedMonthStart = moment().year(year).month(month - 1).startOf("month").utc().toDate();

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
                                    {
                                        $or: [
                                            { $eq: ["$deletedAt", null] },
                                            { $gt: ["$deletedAt", selectedMonthStart] },
                                        ]
                                    },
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
                        $lookup: {
                            from: "guards",
                            let: { userId: "$_id" },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $and: [
                                                { $eq: ["$user", "$$userId"] }
                                            ]
                                        }
                                    }
                                },
                                {
                                    $lookup: {
                                        from: "guardtypes",
                                        localField: "guardType",
                                        foreignField: "_id",
                                        pipeline: [
                                            {
                                                $project: {
                                                    _id: 1,
                                                    title: 1
                                                }
                                            }
                                        ],
                                        as: "guardType"
                                    }
                                },
                                {
                                    $unwind: {
                                        path: "$guardType",
                                        preserveNullAndEmptyArrays: true
                                    }
                                },
                                {
                                    $project: {
                                        _id: 1,
                                        gender: 1,
                                        dateOfBirth: 1,
                                        height: 1,
                                        weight: 1,
                                        language: 1,
                                        guardType: 1,
                                        joinDate: 1,
                                        notes: 1,
                                        guardNumber: 1,
                                    }
                                }
                            ],
                            as: "guardDetails"
                        }
                    },
                    {
                        $unwind: {
                            path: "$guardDetails",
                            preserveNullAndEmptyArrays: true
                        }
                    },
                    {
                        $match: {
                            $expr: {
                                $or: [
                                    { $eq: ["$deletedAt", null] },
                                    { $gte: ["$deletedAt", "$guardDetails.joinDate"] }
                                ]
                            }
                        }
                    },
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            email: 1,
                            mobile: 1,
                            countryId: 1,
                            guardDetails: 1,
                            isDeleted: 1,
                            deletedAt: 1
                        },
                    },
                ],
                as: "guards",
            },
        },
        {
            $unwind: "$guards"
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
                                    { $eq: ["$guardId", "$$guardId"] },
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
                                                            $and: [
                                                                { $gte: ["$$ld.date", "$$startDate"] },
                                                                { $lte: ["$$ld.date", "$$endDate"] },
                                                            ],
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
                                        $and: [
                                            { $gte: ["$$ld.date", "$$startDate"] },
                                            { $lte: ["$$ld.date", "$$endDate"] },
                                        ],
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
                                        $or: [
                                            { $eq: ["$deletedAt", null] },
                                            { $gt: ["$deletedAt", selectedMonthStart] },
                                        ]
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
                                        logo: 1
                                    }
                                }
                            ],
                            as: "companyDetails"
                        }
                    },
                    {
                        $unwind: {
                            path: "$companyDetails",
                            preserveNullAndEmptyArrays: true
                        }
                    },
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            email: 1,
                            mobile: 1,
                            countryId: 1,
                            address: 1,
                            companyDetails: 1
                        },
                    },
                ],
                as: "company",
            },
        },
        {
            $unwind: {
                path: "$company",
                preserveNullAndEmptyArrays: true
            }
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
                                $and: [
                                    { $eq: ["$guard", "$$guardId"] },
                                    { $eq: ["$company", "$$companyId"] },
                                ],
                            },
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            basicWage: 1,
                            grossWage: 1,
                            netWage: 1,
                            hourlyWage: 1,
                            overTimeWage: 1,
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
                                    { $eq: ["$guard", "$$guardId"] },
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
                            bonus: 1,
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
                            isDeleted: 0
                        }
                    },
                    {
                        $limit: 1
                    }
                ],
                as: "salarySetting"
            }
        },
        {
            $unwind: {
                path: "$salarySetting",
                preserveNullAndEmptyArrays: true
            }
        },
        {
            $addFields: {
                deletedDayOfMonth: {
                    $cond: [
                        {
                            $and: [
                                { $ne: ["$guard.deletedAt", null] },
                                { $ne: ["$guard.guardDetails.joinDate", null] }
                            ]
                        },
                        {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: [{ $month: "$guard.deletedAt" }, { $month: "$guard.guardDetails.joinDate" }] },
                                        { $eq: [{ $year: "$guard.deletedAt" }, { $year: "$guard.guardDetails.joinDate" }] }
                                    ]
                                },
                                {
                                    $max: [
                                        1,
                                        {
                                            $ceil: {
                                                $divide: [
                                                    { $subtract: ["$guard.deletedAt", "$guard.guardDetails.joinDate"] },
                                                    1000 * 60 * 60 * 24
                                                ]
                                            }
                                        }
                                    ]
                                },
                                { $dayOfMonth: "$guard.deletedAt" }
                            ]
                        },
                        null
                    ]
                }
            }
        },
        {
            $addFields: {
                isEligibleForSalary: {
                    $cond: [
                        {
                            $and: [
                                { $ifNull: ["$guard.deletedAt", false] },
                                {
                                    $eq: [
                                        { $month: "$guard.deletedAt" },
                                        +month // selected salary month from request
                                    ]
                                },
                                {
                                    $eq: [
                                        { $year: "$guard.deletedAt" },
                                        +year // selected salary year from request
                                    ]
                                }
                            ]
                        },
                        {
                            $gte: [
                                { $dayOfMonth: "$guard.deletedAt" },
                                { $ifNull: ["$salarySetting.days", 0] }
                            ]
                        },
                        true // If not deleted in selected month, treat as eligible
                    ]
                }
            }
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
                                                                $eq: [
                                                                    "$$ld.durationType",
                                                                    LeaveDurationType.FULL_DAY,
                                                                ],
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
                                                                $eq: [
                                                                    "$$ld.durationType",
                                                                    LeaveDurationType.FULL_DAY,
                                                                ],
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
                                                                $eq: [
                                                                    "$$ld.durationType",
                                                                    LeaveDurationType.FULL_DAY,
                                                                ],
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
                                                                $eq: [
                                                                    "$$ld.durationType",
                                                                    LeaveDurationType.FULL_DAY,
                                                                ],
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
                                                { $ne: ["$$attendance.autoAttendanceStatus", 5] }, // Present days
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
                                                { $eq: ["$$attendance.status", 1] }, // Present days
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
                                $add: [
                                    "$$paidLeaves",
                                    "$$unpaidLeaves",
                                    "$$compOffLeaves",
                                    "$$floaterLeaves",
                                ],
                            },
                            totalHolidays: {
                                $size: {
                                    $filter: {
                                        input: "$dailyAttendances",
                                        as: "attendance",
                                        cond: {
                                            $and: [
                                                { $eq: ["$$attendance.autoAttendanceStatus", 4] },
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
                                $ifNull: [
                                    "$salary.overtimeMinutes", // Direct access after unwind
                                    {
                                        $cond: {
                                            if: {
                                                $gt: ["$$totalEffectiveMinutes", "$$totalGrossMinutes"]
                                            },
                                            then: {
                                                $subtract: ["$$totalEffectiveMinutes", "$$totalGrossMinutes"]
                                            },
                                            else: 0
                                        }
                                    }
                                ]
                            }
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
                            totalWage: {
                                $add: [
                                    { $ifNull: ["$payrollSetting.basicWage", 0] },
                                    { $ifNull: ["$payrollSetting.grossWage", 0] },
                                    { $ifNull: ["$payrollSetting.netWage", 0] },
                                ],
                            },
                            perDayWage: {
                                $cond: [
                                    { $gt: ["$summary.totalWorkingDays", 0] },
                                    {
                                        $divide: [
                                            {
                                                $add: [
                                                    { $ifNull: ["$payrollSetting.basicWage", 0] },
                                                    { $ifNull: ["$payrollSetting.grossWage", 0] },
                                                    { $ifNull: ["$payrollSetting.netWage", 0] },
                                                ],
                                            },
                                            "$summary.totalWorkingDays",
                                        ],
                                    },
                                    0,
                                ],
                            },
                            hourlyRate: {
                                $multiply: [
                                    { $ifNull: ["$payrollSetting.hourlyWage", 0] },
                                    { $ifNull: ["$payrollSetting.overTimeWage", 1] },
                                ],
                            },
                        },
                        in: {
                            totalWage: { $round: ["$$totalWage", 2] },

                            perDayWage: { $round: ["$$perDayWage", 2] },

                            presentDaysWage: {
                                $round: [
                                    { $multiply: ["$summary.totalPresentDays", "$$perDayWage"] },
                                    2,
                                ],
                            },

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

                            unpaidLeaveCut: {
                                $round: [
                                    { $multiply: ["$summary.leaves.unpaid", "$$perDayWage"] },
                                    2,
                                ],
                            },
                        },
                    },
                },
            },
        },

        {
            $addFields: {
                "payrollSummary.finalPay": {
                    $round: [
                        {
                            $max: [
                                {
                                    $subtract: [
                                        {
                                            $add: [
                                                { $ifNull: ["$payrollSummary.presentDaysWage", 0] },
                                                { $ifNull: ["$payrollSummary.overTimeAmount", 0] },
                                                { $ifNull: ["$salary.bonus", 0] },
                                            ],
                                        },
                                        { $ifNull: ["$payrollSummary.unpaidLeaveCut", 0] },
                                    ],
                                },
                                0,
                            ],
                        },
                        2,
                    ],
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
                "deletedDayOfMonth": 1,
                "isEligibleForSalary": 1,
            },
        },
        { $sort: { "guard.name": 1 } },
    ];

    const [result] = await Attendance.aggregate(pipeline);
    return result || {};
};

const createSalaryRecord = async (
    guardId: string,
    companyId: string,
    month: number,
    year: number,
    attendanceData: any,
    payrollSetting: any,
    existingSalary: any,
    workedDays: number,
) => {
    // Extract relevant data with fallbacks
    const payrollSummary = attendanceData?.payrollSummary || {};
    const summary = attendanceData?.summary || {};
    const setting = attendanceData?.payrollSetting || {};
    const taxSlabs = attendanceData?.taxSettings?.taxSlabs || [];

    // Tax Calculation
    const finalPay = payrollSummary.finalPay || 0;
    const taxAmount = taxSlabs.length ? calculateTax(finalPay, taxSlabs) : 0;
    const netSalary = finalPay - taxAmount;

    // Overtime Calculation
    const hourlyWage = setting.hourlyWage || 0;
    const overTimeWage = setting.overTimeWage || 1;
    const effectiveOvertimeMinutes = (existingSalary?.overtimeMinutes ?? summary?.overtimeMinutes) || 0;
    const calculatedOvertimeAmount = (effectiveOvertimeMinutes * hourlyWage * overTimeWage) / 60;

    // Final Salary Calculation
    const presentDaysWage = payrollSummary.presentDaysWage || 0;
    const unpaidLeaveCut = payrollSummary.unpaidLeaveCut || 0;
    const finalSalary = netSalary > 0 ? netSalary : 0;
    let salary;
    if (existingSalary) {
        salary = {
            guard: guardId,
            company: companyId,
            month,
            year,
            basicWage: setting.basicWage || 0,
            grossWage: setting.grossWage || 0,
            netWage: setting.netWage || 0,
            totalAttendanceDays: workedDays,
            totalWorkingDays: summary.totalWorkingDays || 0,
            totalPresentDays: summary.totalPresentDays || 0,
            totalHolidays: summary.totalHolidays || 0,
            totalGrossMinutes: summary.totalGrossMinutes || 0,
            totalEffectiveMinutes: summary.totalEffectiveMinutes || 0,
            perDayWage: payrollSummary.perDayWage || 0,
            presentDaysWage,
            hourlyWage,
            overTimeWage,
            overtimeMinutes: effectiveOvertimeMinutes,
            overtimeAmount: calculatedOvertimeAmount,
            leaveDeductions: unpaidLeaveCut,
            leaves: summary.leaves || { paid: 0, unpaid: 0, compOffs: 0, floater: 0 },
            bankDetails: payrollSetting?.bankDetails || {},
            bonus: 0,
            taxAmount,
            finalSalary,
            status: SalaryStatus.PENDING,
        }
    } else {
        // Salary Document
        salary = new NewSalary({
            guard: guardId,
            company: companyId,
            month,
            year,
            basicWage: setting.basicWage || 0,
            grossWage: setting.grossWage || 0,
            netWage: setting.netWage || 0,
            totalAttendanceDays: workedDays,
            totalWorkingDays: summary.totalWorkingDays || 0,
            totalPresentDays: summary.totalPresentDays || 0,
            totalHolidays: summary.totalHolidays || 0,
            totalGrossMinutes: summary.totalGrossMinutes || 0,
            totalEffectiveMinutes: summary.totalEffectiveMinutes || 0,
            perDayWage: payrollSummary.perDayWage || 0,
            presentDaysWage,
            hourlyWage,
            overTimeWage,
            overtimeMinutes: effectiveOvertimeMinutes,
            overtimeAmount: calculatedOvertimeAmount,
            leaveDeductions: unpaidLeaveCut,
            leaves: summary.leaves || { paid: 0, unpaid: 0, compOffs: 0, floater: 0 },
            bankDetails: payrollSetting?.bankDetails || {},
            bonus: 0,
            taxAmount,
            finalSalary,
            status: SalaryStatus.PENDING,
        });

    }

    return salary;
};

const generateMonthlySalariesCron = async () => {
    try {
        const today = moment.utc();
        const selectedMonthStart = today.clone().startOf("month").toDate();
        const selectedMonthEnd = today.clone().endOf("month").toDate();
        const month = today.month() + 1;
        const year = today.year();

        const companies = await User.find({ userType: UserType.COMPANY });

        for (const company of companies) {
            const companyId = company._id;

            const guards = await User.find({
                companyId,
                userType: UserType.GUARD,
                $or: [
                    { deletedAt: null },
                    { deletedAt: { $gt: selectedMonthStart } },
                ],
            });

            for (const guard of guards) {
                try {
                    const guardModelDetails = await Guard.findOne({ user: guard._id }).lean();
                    if (!guardModelDetails?.joinDate) continue;

                    const joinDate = new Date(guardModelDetails.joinDate);
                    const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;

                    if (joinDate > selectedMonthEnd) continue;
                    if (deletedAt && deletedAt < joinDate) continue;

                    const effectiveStartDate = joinDate > selectedMonthStart ? joinDate : selectedMonthStart;
                    const effectiveEndDate = deletedAt && deletedAt < selectedMonthEnd ? deletedAt : selectedMonthEnd;

                    const workedDays = Math.ceil(
                        (effectiveEndDate.getTime() - effectiveStartDate.getTime()) / (1000 * 60 * 60 * 24)
                    );

                    const payrollSetting = await PayrollSetting.findOne({ guard: guard._id, company: companyId });
                    if (!payrollSetting) continue;

                    const attendanceData = await getMonthlyAttendanceSummaryData(
                        companyId.toString(),
                        guard._id.toString(),
                        month,
                        year
                    );
                    if (!attendanceData) continue;

                    let salary = await NewSalary.findOne({
                        guard: guard._id,
                        company: companyId,
                        month,
                        year,
                        isDeleted: 0,
                    });
                    console.log({ salary });

                    if (salary && salary.status === SalaryStatus.RELEASED && salary.isSalaryGiven) continue;

                    const updatedSalary = await createSalaryRecord(
                        guard._id.toString(),
                        companyId.toString(),
                        month,
                        year,
                        attendanceData,
                        payrollSetting,
                        salary,
                        workedDays
                    );

                    if (salary) {
                        Object.assign(salary, updatedSalary);
                        await salary.save();
                    } else {
                        salary = new NewSalary(updatedSalary);
                        await salary.save();
                    }

                } catch (err) {
                    console.error(`❌ Failed to process salary for guard ${guard.name}:`, err);
                }
            }

            console.log(`✅ Salary records processed for company ${company.name} (${companyId})`);
        }

        console.log("✅ All salary records created/updated at end of month.");
    } catch (error) {
        console.error("❌ Monthly Salary Cron Error:", error);
    }
};
// Initialize cron job to run at UTC midnight
export const initializeSalaryCalculationCron = () => {
    // Run at midnight UTC only on the LAST day of each month
    cron.schedule(
        "*/10 * * * * *",
        // "0 0 28-31 * *", // Run on 28th–31st, filter below
        async () => {
            const today = moment.utc();
            const lastDay = today.clone().endOf("month").date();
            console.log(today, today.date(), lastDay);

            // if (today.date() === lastDay)
            await generateMonthlySalariesCron();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("🕛 Salary Calculation Cron initialized to run at UTC midnight on month's end.");
};
