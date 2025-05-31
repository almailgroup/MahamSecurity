import { Request, Response } from "express";
import { Salary } from "../../models/salaryModel";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { findUserByCompany, getCompanyId } from "../../utils/helper/userHelper";
import mongoose, { PipelineStage, Types } from "mongoose";
import { LeaveStatus, LeaveType, UserType } from "../../utils/enum";
import { throwError } from "../../utils/handler/errorHandler";
import { Attendance } from "../../models/attendanceModel";
import { PayrollSetting } from "../../models/payrollSettingModel";

// Get monthly attendance summary data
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
    throw throwError(
      "salary.Invalid_month_or_year",
      StatusCodes.BAD_REQUEST
    );
  }

  // Calculate start and end dates for the month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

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
                  { $gte: ["$date", startDate] },
                  { $lte: ["$date", endDate] },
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
        let: { guardId: "$guards._id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$userId", "$$guardId"] },
                  { $eq: ["$status", LeaveStatus.APPROVED] },
                  { $eq: ["$isDeleted", 0] },
                  { $lte: ["$startDate", endDate] },
                  { $gte: ["$endDate", startDate] },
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
                  { $gte: ["$date", startDate] },
                  { $lte: ["$date", endDate] },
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
              attachments: 1,
            },
          },
        ],
        as: "payrollSetting",
      },
    },
    {
      $unwind: { path: "$payrollSetting", preserveNullAndEmptyArrays: true },
    },

    // Calculate summary
    {
      $addFields: {
        summary: {
          // total working days calculation
          totalWorkingDays: {
            $let: {
              vars: {
                daysInMonth: {
                  $dayOfMonth: endDate,
                },
                workingDays: {
                  $reduce: {
                    input: { $range: [0, { $dayOfMonth: endDate }] },
                    initialValue: 0,
                    in: {
                      $add: [
                        "$$value",
                        {
                          $cond: {
                            if: {
                              $and: [
                                {
                                  $in: [
                                    {
                                      $subtract: [
                                        {
                                          $dayOfWeek: {
                                            $dateAdd: {
                                              startDate: startDate,
                                              unit: "day",
                                              amount: "$$this",
                                            },
                                          },
                                        },
                                        1,
                                      ],
                                    },
                                    "$availabilitySettings.days",
                                  ],
                                },
                                {
                                  $not: {
                                    $in: [
                                      {
                                        $dateAdd: {
                                          startDate: startDate,
                                          unit: "day",
                                          amount: "$$this",
                                        },
                                      },
                                      {
                                        $map: {
                                          input: "$holidays",
                                          as: "holiday",
                                          in: "$$holiday.date",
                                        },
                                      },
                                    ],
                                  },
                                },
                              ],
                            },
                            then: 1,
                            else: 0,
                          },
                        },
                      ],
                    },
                  },
                },
              },
              in: "$$workingDays",
            },
          },
          // total present days calculation
          totalPresentDays: {
            $size: {
              $filter: {
                input: "$dailyAttendances",
                as: "attendance",
                cond: { $eq: ["$$attendance.status", 1] }, // Present days
              },
            },
          },
          // All leaves calculation
          leaves: {
            $let: {
              vars: {
                filteredLeaves: {
                  $filter: {
                    input: "$leaves",
                    as: "leave",
                    cond: {
                      $and: [
                        { $eq: ["$$leave.isDeleted", 0] },
                        { $eq: ["$$leave.status", LeaveStatus.APPROVED] },
                        { $lte: ["$$leave.startDate", endDate] },
                        { $gte: ["$$leave.endDate", startDate] },
                      ],
                    },
                  },
                },
              },
              in: {
                paid: {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: "$$filteredLeaves",
                          as: "l",
                          cond: { $eq: ["$$l.leaveType", LeaveType.PAID] },
                        },
                      },
                      as: "l",
                      in: "$$l.totalDays",
                    },
                  },
                },
                unpaid: {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: "$$filteredLeaves",
                          as: "l",
                          cond: { $eq: ["$$l.leaveType", LeaveType.UNPAID] },
                        },
                      },
                      as: "l",
                      in: "$$l.totalDays",
                    },
                  },
                },
                compOffs: {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: "$$filteredLeaves",
                          as: "l",
                          cond: {
                            $eq: ["$$l.leaveType", LeaveType.COMP_OFFS],
                          },
                        },
                      },
                      as: "l",
                      in: "$$l.totalDays",
                    },
                  },
                },
                floater: {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: "$$filteredLeaves",
                          as: "l",
                          cond: { $eq: ["$$l.leaveType", LeaveType.FLOATER] },
                        },
                      },
                      as: "l",
                      in: "$$l.totalDays",
                    },
                  },
                },
              },
            },
          },
          // total holidays calculation
          totalLeaves: {
            $sum: {
              $map: {
                input: {
                  $filter: {
                    input: "$leaves",
                    as: "leave",
                    cond: {
                      $and: [
                        { $eq: ["$$leave.isDeleted", 0] },
                        { $eq: ["$$leave.status", LeaveStatus.APPROVED] }, // Only approved leaves
                        { $lte: ["$$leave.startDate", endDate] },
                        { $gte: ["$$leave.endDate", startDate] },
                      ],
                    },
                  },
                },
                as: "leave",
                in: "$$leave.totalDays",
              },
            },
          },
          // total holidays calculation
          totalHolidays: { $size: "$holidays" },
          // total gross minutes calculation
          totalGrossMinutes: {
            $sum: "$dailyAttendances.grossMinutes",
          },
          // total effective minutes calculation
          totalEffectiveMinutes: {
            $sum: "$dailyAttendances.effectiveMinutes",
          },
          // total overtime minutes calculation
          overtimeMinutes: {
            $sum: {
              $map: {
                input: "$dailyAttendances",
                as: "attendance",
                in: {
                  $cond: {
                    if: {
                      $gt: [
                        "$$attendance.effectiveMinutes",
                        "$$attendance.grossMinutes",
                      ],
                    },
                    then: {
                      $subtract: [
                        "$$attendance.effectiveMinutes",
                        "$$attendance.grossMinutes",
                      ],
                    },
                    else: 0,
                  },
                },
              },
            },
          },
        },
      },
    },

    {
      $addFields: {
        payrollSummary: {
          // total wage calculation
          totalWage: {
            $round: [
              {
                $add: [
                  { $ifNull: ["$payrollSetting.basicWage", 0] },
                  { $ifNull: ["$payrollSetting.grossWage", 0] },
                  { $ifNull: ["$payrollSetting.netWage", 0] },
                ],
              },
              2,
            ],
          },
          // per day wage calculation
          perDayWage: {
            $round: [
              {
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
              2,
            ],
          },
          // present days wage calculation
          presentDaysWage: {
            $round: [
              {
                $multiply: [
                  "$summary.totalPresentDays",
                  {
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
                ],
              },
              2,
            ],
          },
          // overtime amount calculation
          overTimeAmount: {
            $round: [
              {
                $divide: [
                  {
                    $multiply: [
                      { $ifNull: ["$summary.overtimeMinutes", 0] },
                      {
                        $multiply: [
                          { $ifNull: ["$payrollSetting.hourlyWage", 0] },
                          { $ifNull: ["$payrollSetting.overTimeWage", 1] },
                        ],
                      },
                    ],
                  },
                  60,
                ],
              },
              2,
            ],
          },
          // unpaid leave cut calculation
          unpaidLeaveCut: {
            $round: [
              {
                $multiply: [
                  "$summary.leaves.unpaid",
                  {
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
                ],
              },
              2,
            ],
          },
        },
      },
    },

    {
      $addFields: {
        "payrollSummary.finalPay": {
          $round: [
            {
              $subtract: [
                {
                  $add: [
                    { $ifNull: ["$payrollSummary.presentDaysWage", 0] },
                    { $ifNull: ["$payrollSummary.overTimeAmount", 0] },
                  ],
                },
                { $ifNull: ["$payrollSummary.unpaidLeaveCut", 0] },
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
        guard: 1,
        summary: 1,
        payrollSetting: 1,
        payrollSummary: 1,
      },
    },
    { $sort: { "guard.name": 1 } },
  ];

  const [result] = await Attendance.aggregate(pipeline);
  return result || {};
};

// Get monthly attendance summary for payslip generation
const getMonthlyAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const guardId = req.query.guardId as string;

    const result = await getMonthlyAttendanceSummaryData(
      companyId,
      guardId,
      month,
      year
    );

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Monthly_summary_fetched_successfully",
      result
    );
  } catch (error: any) {
    console.error("Get monthly attendance summary error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Create and release salary from monthly attendance
const releaseSalaryFromAttendance = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const {
      guardId,
      month,
      year,
      transactionId,
      overtimeMinutes,
      notes,
      bankDetails,
    } = req.body;
    // Check if guard belongs to company
    const guard = await findUserByCompany(guardId, companyId, UserType.GUARD);
    if (!guard) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    // Check if salary already exists
    const existingSalary = await Salary.findOne({
      guard: guardId,
      company: companyId,
      month,
      year,
      isDeleted: 0,
    });

    if (existingSalary) {
      return throwError(
        "salary.Already_exists_for_month",
        StatusCodes.BAD_REQUEST
      );
    }

    // Get monthly attendance summary
    const attendanceData = await getMonthlyAttendanceSummaryData(
      companyId,
      guardId,
      month,
      year
    );

    if (!attendanceData) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.No_data_found",
        StatusCodes.NOT_FOUND
      );
    }

    const payrollSetting = await PayrollSetting.findOne({
      guard: guardId,
      company: companyId,
      isDeleted: 0,
    });

    // Calculate overtime amount if overtime minutes are provided
    let calculatedOvertimeAmount =
      attendanceData.payrollSummary?.overTimeAmount || 0;
    if (overtimeMinutes !== undefined) {
      const hourlyWage = attendanceData.payrollSetting?.hourlyWage || 0;
      const overTimeWage = attendanceData.payrollSetting?.overTimeWage || 1;
      calculatedOvertimeAmount =
        (overtimeMinutes * hourlyWage * overTimeWage) / 60;
    }

    // Create new salary record
    const salary = new Salary({
      guard: guardId,
      company: companyId,
      month,
      year,
      basicWage: attendanceData.payrollSetting?.basicWage || 0,
      grossWage: attendanceData.payrollSetting?.grossWage || 0,
      netWage: attendanceData.payrollSetting?.netWage || 0,
      totalWorkingDays: attendanceData.summary?.totalWorkingDays || 0,
      totalPresentDays: attendanceData.summary?.totalPresentDays || 0,
      totalHolidays: attendanceData.summary?.totalHolidays || 0,
      totalGrossMinutes: attendanceData.summary?.totalGrossMinutes || 0,
      totalEffectiveMinutes: attendanceData.summary?.totalEffectiveMinutes || 0,
      perDayWage: attendanceData.payrollSummary?.perDayWage || 0,
      presentDaysWage: attendanceData.payrollSummary?.presentDaysWage || 0,
      hourlyWage: attendanceData.payrollSetting?.hourlyWage || 0,
      overTimeWage: attendanceData.payrollSetting?.overTimeWage || 1,
      overtimeMinutes:
        (overtimeMinutes ?? attendanceData.summary?.overtimeMinutes) || 0,
      overtimeAmount: calculatedOvertimeAmount || 0,
      leaveDeductions: attendanceData.payrollSummary?.unpaidLeaveCut || 0,
      leaves: attendanceData.summary?.leaves || {
        paid: 0,
        unpaid: 0,
        compOffs: 0,
        floater: 0,
      },
      finalSalary:
        (attendanceData.payrollSummary?.presentDaysWage || 0) +
        calculatedOvertimeAmount -
        (attendanceData.payrollSummary?.unpaidLeaveCut || 0) || 0,
      status: 1, // Set as released
      releasedAt: new Date(),
      releasedBy: req.user._id,
      bankDetails: {
        accountNumber:
          bankDetails?.accountNumber ||
          payrollSetting?.bankDetails?.accountNumber,
        accountHolderName:
          bankDetails?.accountHolderName ||
          payrollSetting?.bankDetails?.accountHolderName,
        bankName:
          bankDetails?.bankName || payrollSetting?.bankDetails?.bankName,
        swiftCode:
          bankDetails?.swiftCode || payrollSetting?.bankDetails?.swiftCode,
      },
      transactionId,
      notes,
    });

    await salary.save();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "salary.Released_successfully",
      salary
    );
  } catch (error: any) {
    console.error("Release salary error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get salary list
const getSalaryList = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const guardId = req.query.guardId as string;
    const status = parseInt(req.query.status as string);

    if (!month || !year || month < 1 || month > 12) {
      return prepareErrorResponse(
        req,
        res,
        "salary.Invalid_month_or_year",
        StatusCodes.BAD_REQUEST
      );
    }

    const query: any = {
      company: companyId,
      month,
      year,
      isDeleted: 0,
    };

    if (guardId && mongoose.Types.ObjectId.isValid(guardId)) {
      query.guard = guardId;
    }

    if (status) {
      query.status = status;
    }
    console.log(query);
    const salaries = await Salary.find(query)
      .populate("guard", "name email mobile")
      .populate("releasedBy", "name email")
      .sort({ createdAt: -1 });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "salary.List_fetched_successfully",
      salaries
    );
  } catch (error: any) {
    console.error("Get salary list error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  getMonthlyAttendanceSummary,
  releaseSalaryFromAttendance,
  getSalaryList,
};
