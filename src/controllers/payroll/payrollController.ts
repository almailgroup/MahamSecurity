import { Request, Response } from "express";
import { Salary } from "../../models/salaryModel";
import type { ISalary } from "../../models/salaryModel";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  findCompanyGuardById,
  findUserByCompany,
  getCompanyId,
} from "../../utils/helper/userHelper";
import mongoose, { PipelineStage, Types } from "mongoose";
import {
  LeaveStatus,
  LeaveType,
  UserType,
  LeaveDurationType,
  SalaryStatus,
  SettingType,
} from "../../utils/enum";
import { throwError } from "../../utils/handler/errorHandler";
import { Attendance } from "../../models/attendanceModel";
import { PayrollSetting } from "../../models/payrollSettingModel";
import moment from "moment";
import { calculateTax } from "../../utils/helper/commonHelper";
import { UserPayload } from "../../utils/interface/user";
import puppeteer from "puppeteer";
import ejs from "ejs";
import path from "path";
import fs from "fs";
import { Guard } from "../../models/guardModel";
import { Company } from "../../models/companyModel";
import { User } from "../../models/userModel";
import { toWords } from "number-to-words";
import { Leave } from "../../models/leaveModel";
import { isEmpty } from "lodash";
import { CompnaySetting } from "../../models/SettingModel";
import { sendPayslip } from "../../email";
import nodemailer from "nodemailer";
import { ENV } from "../../utils/config/envConfig";

// Get monthly attendance summary data
const getMonthlyAttendanceSummaryData = async (
  companyId: string,
  guardId: string,
  month: number,
  year: number
) => {
  if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
    throw throwError("guard.Invalid_guard_id", StatusCodes.UNPROCESSABLE_ENTITY);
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
  const selectedMonthStart = moment()
    .year(year)
    .month(month - 1)
    .startOf("month")
    .utc()
    .toDate();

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
                  // { $eq: ["$isDeleted", 0] },
                  {
                    $or: [
                      { $eq: ["$deletedAt", null] },
                      { $gt: ["$deletedAt", selectedMonthStart] },
                    ],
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
                      $and: [{ $eq: ["$user", "$$userId"] }],
                    },
                  },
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
                          title: 1,
                        },
                      },
                    ],
                    as: "guardType",
                  },
                },
                {
                  $unwind: {
                    path: "$guardType",
                    preserveNullAndEmptyArrays: true,
                  },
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
                  },
                },
              ],
              as: "guardDetails",
            },
          },
          {
            $unwind: {
              path: "$guardDetails",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $match: {
              $expr: {
                $or: [
                  { $eq: ["$deletedAt", null] },
                  { $gte: ["$deletedAt", "$guardDetails.joinDate"] },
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
              countryId: 1,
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
                    ],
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
                $and: [{ $eq: ["$guard", "$$guardId"] }, { $eq: ["$company", "$$companyId"] }],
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
              $and: [
                { $ne: ["$guard.deletedAt", null] },
                { $ne: ["$guard.guardDetails.joinDate", null] },
              ],
            },
            {
              $cond: [
                {
                  $and: [
                    {
                      $eq: [
                        { $month: "$guard.deletedAt" },
                        { $month: "$guard.guardDetails.joinDate" },
                      ],
                    },
                    {
                      $eq: [
                        { $year: "$guard.deletedAt" },
                        { $year: "$guard.guardDetails.joinDate" },
                      ],
                    },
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
        isEligibleForSalary: {
          $cond: [
            {
              $and: [
                { $ifNull: ["$guard.deletedAt", false] },
                {
                  $eq: [
                    { $month: "$guard.deletedAt" },
                    +month, // selected salary month from request
                  ],
                },
                {
                  $eq: [
                    { $year: "$guard.deletedAt" },
                    +year, // selected salary year from request
                  ],
                },
              ],
            },
            {
              $gte: [{ $dayOfMonth: "$guard.deletedAt" }, { $ifNull: ["$salarySetting.days", 0] }],
            },
            true, // If not deleted in selected month, treat as eligible
          ],
        },
      },
    },

    // Get scheduling details for overtime
    // {
    //   $lookup: {
    //     from: "schedulings",
    //     let: { guardId: "$guard._id" },
    //     pipeline: [
    //       {
    //         $match: {
    //           $expr: {
    //             $and: [
    //               { $eq: ["$guardId", "$$guardId"] },
    //               { $eq: ["$isCancel", 1] },
    //               { $eq: ["$isDeleted", 0] },
    //               { $lte: ["$fromDate", endDate] },
    //               { $gte: ["$toDate", startDate] },
    //             ],
    //           },
    //         },
    //       },
    //       {
    //         $lookup: {
    //           from: "shiftings",
    //           localField: "shiftId",
    //           foreignField: "_id",
    //           as: "shift",
    //         },
    //       },
    //       { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
    //       {
    //         $lookup: {
    //           from: "users",
    //           localField: "siteId",
    //           foreignField: "_id",
    //           as: "site",
    //         },
    //       },
    //       { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
    //     ],
    //     as: "schedulingRecords",
    //   },
    // },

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
                        { $ne: ["$$attendance.autoAttendanceStatus", 5] }, // Present days
                        { $eq: ["$$attendance.isDeleted", 0] },
                      ],
                    },
                  },
                },
                // $let: {
                //   vars: {
                //     daysInMonth: {
                //       $dayOfMonth: new Date(endDate),
                //     },
                //     workingDays: {
                //       $reduce: {
                //         input: {
                //           $range: [0, { $dayOfMonth: new Date(endDate) }],
                //         },
                //         initialValue: 0,
                //         in: {
                //           $add: [
                //             "$$value",
                //             {
                //               $cond: {
                //                 if: {
                //                   $and: [
                //                     {
                //                       $in: [
                //                         {
                //                           $subtract: [
                //                             {
                //                               $dayOfWeek: {
                //                                 $dateAdd: {
                //                                   startDate: new Date(
                //                                     startDate
                //                                   ),
                //                                   unit: "day",
                //                                   amount: "$$this",
                //                                 },
                //                               },
                //                             },
                //                             1,
                //                           ],
                //                         },
                //                         "$availabilitySettings.days",
                //                       ],
                //                     },
                //                     {
                //                       $not: {
                //                         $in: [
                //                           {
                //                             $dateAdd: {
                //                               startDate: new Date(endDate),
                //                               unit: "day",
                //                               amount: "$$this",
                //                             },
                //                           },
                //                           {
                //                             $map: {
                //                               input: "$holidays",
                //                               as: "holiday",
                //                               in: "$$holiday.date",
                //                             },
                //                           },
                //                         ],
                //                       },
                //                     },
                //                   ],
                //                 },
                //                 then: 1,
                //                 else: 0,
                //               },
                //             },
                //           ],
                //         },
                //       },
                //     },
                //   },
                //   in: "$$workingDays",
                // },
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
                $add: ["$$paidLeaves", "$$unpaidLeaves", "$$compOffLeaves", "$$floaterLeaves"],
              },
              // total holidays calculation
              // totalHolidays: { $size: "$holidays" },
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
                        $gt: ["$$totalEffectiveMinutes", "$$totalGrossMinutes"],
                      },
                      then: {
                        $subtract: ["$$totalEffectiveMinutes", "$$totalGrossMinutes"],
                      },
                      else: 0,
                    },
                  },
                ],
              },

              // overtimeDetails: {
              //   $filter: {
              //     input: {
              //       $map: {
              //         input: "$dailyAttendances",
              //         as: "attendance",
              //         in: {
              //           $let: {
              //             vars: {
              //               matchedSchedule: {
              //                 $first: {
              //                   $filter: {
              //                     input: "$schedulingRecords",
              //                     as: "schedule",
              //                     cond: {
              //                       $and: [
              //                         { $lte: ["$$schedule.fromDate", "$$attendance.date"] },
              //                         { $gte: ["$$schedule.toDate", "$$attendance.date"] }
              //                       ]
              //                     },
              //                   },
              //                 },
              //               },
              //               overtime: {
              //                 $cond: {
              //                   if: {
              //                     $gt: [
              //                       "$$attendance.effectiveMinutes",
              //                       "$$attendance.grossMinutes",
              //                     ],
              //                   },
              //                   then: {
              //                     $subtract: [
              //                       "$$attendance.effectiveMinutes",
              //                       "$$attendance.grossMinutes",
              //                     ],
              //                   },
              //                   else: 0,
              //                 },
              //               },
              //             },
              //             in: {
              //               $cond: {
              //                 if: { $gt: ["$$overtime", 0] },
              //                 then: {
              //                   date: "$$attendance.date",
              //                   overtimeMinutes: "$$overtime",
              //                   scheduling: {
              //                     _id: "$$matchedSchedule._id",
              //                     shift: {
              //                       _id: "$$matchedSchedule.shift._id",
              //                       shiftName: "$$matchedSchedule.shift.shiftName",
              //                       startTime: "$$matchedSchedule.shift.startTime",
              //                       endTime: "$$matchedSchedule.shift.endTime",
              //                       duration: "$$matchedSchedule.shift.duration"
              //                     },
              //                     site: {
              //                       _id: "$$matchedSchedule.site._id",
              //                       name: "$$matchedSchedule.site.name",
              //                       address: "$$matchedSchedule.site.address"
              //                     },
              //                     fromDate: "$$matchedSchedule.fromDate",
              //                     toDate: "$$matchedSchedule.toDate",
              //                   },
              //                   attendance: {
              //                     status: "$$attendance.status",
              //                     type: "$$attendance.type",
              //                     grossMinutes: "$$attendance.grossMinutes",
              //                     effectiveMinutes: "$$attendance.effectiveMinutes",
              //                     notes: "$$attendance.notes",
              //                   }
              //                 },
              //                 else: null,
              //               },
              //             },
              //           },
              //         },
              //       },
              //     },
              //     as: "ot",
              //     cond: { $ne: ["$$ot", null] },
              //   },
              // },
            },
          },
        },
      },
    },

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
                $round: [{ $multiply: ["$summary.totalPresentDays", "$$perDayWage"] }, 2],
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
                $round: [{ $multiply: ["$summary.leaves.unpaid", "$$perDayWage"] }, 2],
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

    // {
    //   $lookup: {
    //     from: "taxes",
    //     let: {
    //       companyId: new mongoose.Types.ObjectId(companyId),
    //       countryId: "$guard.countryId",
    //     },
    //     pipeline: [
    //       {
    //         $match: {
    //           $expr: {
    //             $and: [
    //               { $eq: ["$company", "$$companyId"] },
    //               { $eq: ["$countryId", "$$countryId"] },
    //               { $eq: ["$isDeleted", 0] },
    //             ],
    //           },
    //         },
    //       },
    //       {
    //         $lookup: {
    //           from: "countries",
    //           localField: "countryId",
    //           foreignField: "_id",
    //           pipeline: [
    //             {
    //               $project: {
    //                 _id: 1,
    //                 code: 1,
    //                 name: 1,
    //                 phoneCode: 1,
    //               },
    //             },
    //           ],
    //           as: "country",
    //         },
    //       },
    //       {
    //         $unwind: { path: "$country", preserveNullAndEmptyArrays: true },
    //       },
    //       {
    //         $project: {
    //           _id: 1,
    //           taxSlabs: 1,
    //           country: 1,
    //         },
    //       },
    //     ],
    //     as: "taxSettings",
    //   },
    // },
    // {
    //   $unwind: { path: "$taxSettings", preserveNullAndEmptyArrays: true },
    // },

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
        deletedDayOfMonth: 1,
        isEligibleForSalary: 1,
        // taxSettings: 1,
        // dailyAttendances: {
        //   $map: {
        //     input: "$dailyAttendances",
        //     as: "attendance",
        //     in: {
        //       date: "$$attendance.date",
        //       status: "$$attendance.status",
        //       type: "$$attendance.type",
        //       grossMinutes: "$$attendance.grossMinutes",
        //       effectiveMinutes: "$$attendance.effectiveMinutes",
        //       notes: "$$attendance.notes",
        //     },
        //   },
        // },
      },
    },
    { $sort: { "guard.name": 1 } },
  ];

  const [result] = await Attendance.aggregate(pipeline);
  return result || {};
};

// Get Dashboard summury data
const getPayrollDashboardSummary = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);

    if (!month || !year) {
      return throwError("salary.Month_year_required", StatusCodes.BAD_REQUEST);
    }

    const selectedMonthStart = moment()
      .year(year)
      .month(month - 1)
      .startOf("month")
      .utc()
      .toDate();
    const selectedMonthEnd = moment()
      .year(year)
      .month(month - 1)
      .endOf("month")
      .utc()
      .toDate();

    const [totalGuardsResult, salaryStats] = await Promise.all([
      // Count total guards joined on or before selected month
      User.aggregate([
        {
          $match: {
            companyId,
            userType: UserType.GUARD,
            $or: [{ deletedAt: null }, { deletedAt: { $gt: selectedMonthStart } }],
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
                      { $eq: ["$user", "$$userId"] },
                      {
                        $or: [
                          { $eq: ["$joinDate", null] },
                          { $lte: ["$joinDate", selectedMonthEnd] },
                        ],
                      },
                    ],
                  },
                },
              },
            ],
            as: "guardDetails",
          },
        },
        { $unwind: "$guardDetails" },
        {
          $lookup: {
            from: "compnaysettings",
            let: {},
            pipeline: [
              {
                $match: {
                  companyId: companyId,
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
            joinDate: "$guardDetails.joinDate",
            effectiveStartDate: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$guardDetails.joinDate", null] },
                    { $gt: ["$guardDetails.joinDate", selectedMonthStart] },
                  ],
                },
                "$guardDetails.joinDate",
                selectedMonthStart,
              ],
            },
            effectiveEndDate: {
              $cond: [
                {
                  $and: [{ $ne: ["$deletedAt", null] }, { $lt: ["$deletedAt", selectedMonthEnd] }],
                },
                "$deletedAt",
                selectedMonthEnd,
              ],
            },
          },
        },

        // Calculate worked days
        {
          $addFields: {
            workedDays: {
              $ceil: {
                $divide: [
                  { $subtract: ["$effectiveEndDate", "$effectiveStartDate"] },
                  1000 * 60 * 60 * 24,
                ],
              },
            },
          },
        },

        // Final eligible condition
        {
          $match: {
            $expr: {
              $or: [
                { $eq: ["$isDeleted", 0] },
                {
                  $and: [
                    { $eq: ["$isDeleted", 1] },
                    { $gte: ["$workedDays", "$salarySetting.days"] },
                  ],
                },
              ],
            },
          },
        },
        { $count: "totalGuards" },
      ]),
      // Fetch salary aggregation
      Salary.aggregate([
        {
          $match: {
            company: companyId,
            month,
            year,
            isDeleted: 0,
            isSalaryGiven: true,
          },
        },
        {
          $group: {
            _id: null,
            guardToBePaid: { $sum: 1 },
            totalBankTransfer: { $sum: "$finalSalary" },
          },
        },
        {
          $project: {
            _id: 0,
            guardToBePaid: 1,
            totalBankTransfer: { $round: ["$totalBankTransfer", 2] },
            salarySetting: 1,
          },
        },
      ]),
    ]);

    return prepareSuccessResponse(StatusCodes.OK, req, res, "payroll.Dashboard_summary_fetched", {
      totalGuards: totalGuardsResult[0]?.totalGuards || 0,
      guardToBePaid: salaryStats[0]?.guardToBePaid || 0,
      totalBankTransfer: salaryStats[0]?.totalBankTransfer || 0,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get monthly attendance summary for payslip generation
const getMonthlyAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const guardId = req.query.guardId as string;

    const salary = await Salary.findOne({
      guard: guardId,
      company: companyId,
      month,
      year,
      isDeleted: 0,
    });

    if (salary && salary.isSalaryGiven) {
      // Fetch guard details
      const [guardDetails, guardModelDetails, company, companyDetails, payrollSetting] =
        await Promise.all([
          findUserByCompany(guardId, companyId, UserType.GUARD),
          Guard.findOne({ user: guardId }).populate("guardType", "title"),
          User.findOne({ _id: companyId, userType: UserType.COMPANY, isDeleted: 0 }),
          Company.findOne({ company: companyId, isDeleted: 0 }),
          PayrollSetting.findOne({ guard: guardId, company: companyId }),
        ]);

      const formattedResponse = formatSalaryResponse(
        salary,
        guardDetails,
        guardModelDetails,
        company,
        companyDetails,
        payrollSetting
      );

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Monthly_summary_fetched_successfully",
        formattedResponse
      );
    }

    const result: any = await getMonthlyAttendanceSummaryData(companyId, guardId, month, year);

    // Calculate taxes for each guard's salary
    if (!isEmpty(result)) {
      if (result && result.payrollSummary?.finalPay && result.taxSettings?.taxSlabs) {
        const taxAmount = calculateTax(result.payrollSummary.finalPay, result.taxSettings.taxSlabs);

        result.payrollSummary.taxAmount = taxAmount;
        result.payrollSummary.netSalary = result.payrollSummary.finalPay - taxAmount;
      } else {
        result.payrollSummary.taxAmount = 0;
        result.payrollSummary.netSalary = result.payrollSummary.finalPay;
      }

      // Add salary status flag
      result.isEmailSent = false;
      result.isSalaryGiven = false;
      result.salaryReleasedAt = null;
      result.salaryReleasedBy = null;
      result.salaryStatus = null;
      result.bonus = salary?.bonus || result.bonus;
      result.notes = "";
    }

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

const getMonthlyAttendanceSummaryInBulk = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    if (!month || !year) return throwError("salary.Month_year_required", StatusCodes.BAD_REQUEST);
    const selectedMonthStart = moment()
      .year(year)
      .month(month - 1)
      .startOf("month")
      .utc()
      .toDate();
    const selectedMonthEnd = moment()
      .year(year)
      .month(month - 1)
      .endOf("month")
      .utc()
      .toDate();
    // Fetch all active guards for the company
    const guardQuery = {
      companyId,
      userType: UserType.GUARD,
      $or: [{ deletedAt: null }, { deletedAt: { $gt: selectedMonthStart } }],
    };

    const guards = await User.find(guardQuery).lean();
    const validGuards = [];

    for (const guard of guards) {
      const guardModelDetails = await Guard.findOne({ user: guard._id })
        .populate("guardType", "title")
        .lean();
      if (!guardModelDetails?.joinDate) continue;

      const joinDate = new Date(guardModelDetails.joinDate);
      const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;

      // Skip if joined after the selected month
      const targetMonthEnd = new Date(selectedMonthEnd); // Last day of the selected month
      if (joinDate > targetMonthEnd) continue;

      // Skip if deleted before joining
      if (deletedAt && deletedAt < joinDate) continue;

      const compnaysettings = await CompnaySetting.findOne({
        companyId: companyId,
        type: SettingType.ADTTENDANCEDAY,
        isDeleted: 0,
      }).lean();
      const requiredDays = compnaysettings?.days ?? 0;

      // Effective start & end date logic
      const effectiveStartDate = joinDate > selectedMonthStart ? joinDate : selectedMonthStart;
      const effectiveEndDate =
        deletedAt && deletedAt < selectedMonthEnd ? deletedAt : selectedMonthEnd;

      // Calculate worked days
      const workedDays = Math.ceil(
        (effectiveEndDate.getTime() - effectiveStartDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      // Eligibility check
      const isEligible =
        guard.isDeleted === 0 || (guard.isDeleted === 1 && workedDays >= requiredDays);

      if (!isEligible) continue;

      validGuards.push({ guard, guardModelDetails });
    }
    // Now apply pagination on filtered results
    const total = validGuards.length;
    const paginatedGuards = validGuards.slice(skip, page * limit);

    // Continue your existing logic:
    const summaries = [];

    for (const { guard, guardModelDetails } of paginatedGuards) {
      const guardId = guard._id;

      const salary = await Salary.findOne({
        guard: guardId,
        company: companyId,
        month,
        year,
        isDeleted: 0,
      });

      if (salary?.isSalaryGiven) {
        const [guardDetails, company, companyDetails, payrollSetting] = await Promise.all([
          findUserByCompany(guardId, companyId, UserType.GUARD),
          User.findOne({ _id: companyId, userType: UserType.COMPANY, isDeleted: 0 }),
          Company.findOne({ company: companyId, isDeleted: 0 }),
          PayrollSetting.findOne({ guard: guardId, company: companyId }),
        ]);

        const formatted = formatSalaryResponse(
          salary,
          guardDetails,
          guardModelDetails,
          company,
          companyDetails,
          payrollSetting
        );
        formatted.guard.profileImage = guard?.profileImage || null;
        summaries.push(formatted);
      } else {
        const result = await getMonthlyAttendanceSummaryData(
          companyId,
          guardId.toString(),
          month,
          year
        );
        if (!isEmpty(result)) {
          if (result?.payrollSummary?.finalPay && result?.taxSettings?.taxSlabs) {
            const taxAmount = calculateTax(
              result.payrollSummary.finalPay,
              result.taxSettings.taxSlabs
            );
            result.payrollSummary.taxAmount = taxAmount;
            result.payrollSummary.netSalary = result.payrollSummary.finalPay - taxAmount;
          } else {
            result.payrollSummary.taxAmount = 0;
            result.payrollSummary.netSalary = result.payrollSummary.finalPay;
          }
          result.isEmailSent = false;
          result.isSalaryGiven = false;
          result.salaryReleasedAt = null;
          result.salaryReleasedBy = null;
          result.salaryStatus = null;
          result.bonus = salary?.bonus || result.bonus;
          result.notes = "";
          result.guard.profileImage = guard?.profileImage || null;
          summaries.push({ ...result, guardId });
        }
      }
    }

    return await preparePaginationResponse(StatusCodes.OK, req, res, summaries, {
      total,
      page,
      limit,
    });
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

// Get gaurd list for payroll
const getPayrollGuardList = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const regex = search ? { $regex: search, $options: "i" } : null;

    if (!month || !year) {
      return throwError("salary.Month_year_required", StatusCodes.NOT_FOUND);
    }

    const monthName = moment()
      .month(month - 1)
      .format("MMMM");
    const selectedMonthStart = moment()
      .year(year)
      .month(month - 1)
      .startOf("month")
      .utc()
      .toDate();
    const selectedMonthEnd = moment()
      .year(year)
      .month(month - 1)
      .endOf("month")
      .utc()
      .toDate();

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

    const result = await User.aggregate([
      {
        $match: {
          companyId,
          userType: UserType.GUARD,
          $or: [{ deletedAt: null }, { deletedAt: { $gt: selectedMonthStart } }],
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
                  $and: [{ $eq: ["$user", "$$userId"] }],
                },
              },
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
                      title: 1,
                    },
                  },
                ],
                as: "guardType",
              },
            },
            {
              $unwind: {
                path: "$guardType",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                _id: 1,
                guardType: 1,
                joinDate: 1,
                guardNumber: 1,
              },
            },
          ],
          as: "guardDetails",
        },
      },
      {
        $unwind: {
          path: "$guardDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "compnaysettings",
          let: {},
          pipeline: [
            {
              $match: {
                companyId: companyId,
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
          joinDate: "$guardDetails.joinDate",
          effectiveStartDate: {
            $cond: [
              {
                $and: [
                  { $ne: ["$guardDetails.joinDate", null] },
                  { $gt: ["$guardDetails.joinDate", selectedMonthStart] },
                ],
              },
              "$guardDetails.joinDate",
              selectedMonthStart,
            ],
          },
          effectiveEndDate: {
            $cond: [
              {
                $and: [{ $ne: ["$deletedAt", null] }, { $lt: ["$deletedAt", selectedMonthEnd] }],
              },
              "$deletedAt",
              selectedMonthEnd,
            ],
          },
        },
      },

      // Calculate worked days
      {
        $addFields: {
          workedDays: {
            $ceil: {
              $divide: [
                { $subtract: ["$effectiveEndDate", "$effectiveStartDate"] },
                1000 * 60 * 60 * 24,
              ],
            },
          },
        },
      },

      // Final eligible condition
      {
        $match: {
          $expr: {
            $or: [
              { $eq: ["$isDeleted", 0] },
              {
                $and: [
                  { $eq: ["$isDeleted", 1] },
                  { $gte: ["$workedDays", "$salarySetting.days"] },
                ],
              },
            ],
          },
        },
      },
      // {
      //   $match: {
      //     $expr: {
      //       $or: [
      //         { $eq: ["$deletedAt", null] },
      //         { $gte: ["$deletedAt", "$guardDetails.joinDate"] }
      //       ]
      //     }
      //   }
      // },
      ...(search
        ? [
          {
            $match: {
              $or: [
                { name: regex },
                { email: regex },
                { "guardDetails.guardNumber": regex },
                { "guardDetails.guardType.title": regex },
              ],
            },
          },
        ]
        : []),
      {
        $lookup: {
          from: "salaries",
          let: { guardId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$guard", "$$guardId"] },
                    { $eq: ["$company", companyId] },
                    { $eq: ["$month", month] },
                    { $eq: ["$year", year] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                overtimeMinutes: 1,
                bonus: 1,
                isSalaryGiven: 1,
                isEmailSent: 1,
                bankDetails: 1,
              },
            },
            { $limit: 1 },
          ],
          as: "salaryData",
        },
      },
      // Get payroll settings for overtime calculation
      {
        $lookup: {
          from: "payrollsettings",
          let: {
            guardId: "$_id",
            companyId: companyId,
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [{ $eq: ["$guard", "$$guardId"] }, { $eq: ["$company", "$$companyId"] }],
                },
              },
            },
            {
              $project: {
                _id: 1,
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
        $addFields: {
          paysettingExist: {
            $cond: {
              if: {
                $and: [{ $gt: [{ $size: "$payrollSetting" }, 0] }],
              },
              then: true,
              else: false,
            },
          },
          bankDetails: {
            $cond: [
              {
                $and: [
                  { $gt: [{ $size: "$salaryData" }, 0] },
                  {
                    $and: [
                      { $ne: [{ $arrayElemAt: ["$salaryData.bankDetails", 0] }, null] },
                      {
                        $ne: [
                          { $type: { $arrayElemAt: ["$salaryData.bankDetails", 0] } },
                          "missing",
                        ],
                      },
                      {
                        $ne: [{ $arrayElemAt: ["$salaryData.bankDetails.accountNumber", 0] }, null],
                      },
                    ],
                  },
                ],
              },
              { $arrayElemAt: ["$salaryData.bankDetails", 0] },
              { $arrayElemAt: ["$payrollSetting.bankDetails", 0] },
            ],
          },
        },
      },
      {
        $unwind: { path: "$payrollSetting", preserveNullAndEmptyArrays: true },
      },
      // Get daily attendance records for overtime calculation when salary data doesn't exist
      {
        $lookup: {
          from: "dailyattendances",
          let: { guardId: "$_id" },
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
            {
              $project: {
                grossMinutes: 1,
                effectiveMinutes: 1,
              },
            },
          ],
          as: "dailyAttendances",
        },
      },
      {
        $addFields: {
          payslipReleased: {
            $cond: {
              if: {
                $and: [
                  { $gt: [{ $size: "$salaryData" }, 0] },
                  { $eq: [{ $arrayElemAt: ["$salaryData.isSalaryGiven", 0] }, true] },
                ],
              },
              then: true,
              else: false,
            },
          },
          month: monthName,
          // Calculate overtime minutes
          overtimeMinutes: {
            $cond: {
              if: {
                $and: [
                  { $gt: [{ $size: "$salaryData" }, 0] },
                  { $eq: [{ $arrayElemAt: ["$salaryData.isSalaryGiven", 0] }, true] },
                ],
              },
              then: {
                // If salary data exists and isSalaryGiven is true, use overtime minutes from salary
                $arrayElemAt: ["$salaryData.overtimeMinutes", 0],
              },
              else: {
                // If no salary data or isSalaryGiven is false, calculate overtime from daily attendance
                $let: {
                  vars: {
                    totalGrossMinutes: {
                      $sum: "$dailyAttendances.grossMinutes",
                    },
                    totalEffectiveMinutes: {
                      $sum: "$dailyAttendances.effectiveMinutes",
                    },
                  },
                  in: {
                    $cond: {
                      if: {
                        $gt: ["$$totalEffectiveMinutes", "$$totalGrossMinutes"],
                      },
                      then: {
                        $subtract: ["$$totalEffectiveMinutes", "$$totalGrossMinutes"],
                      },
                      else: 0,
                    },
                  },
                },
              },
            },
          },
          // Get bonus amount
          // bonusAmount: {
          //   $cond: {
          //     if: {
          //       $and: [
          //         { $gt: [{ $size: "$salaryData" }, 0] },
          //         { $eq: [{ $arrayElemAt: ["$salaryData.isSalaryGiven", 0] }, true] }
          //       ]
          //     },
          //     then: { $arrayElemAt: ["$salaryData.bonus", 0] },
          //     else: 0
          //   }
          // }
        },
      },
      {
        $match: {
          $expr: {
            $or: [
              { $eq: ["$guardDetails.joinDate", null] },
              { $lte: ["$guardDetails.joinDate", selectedMonthEnd] },
            ],
          },
        },
      },
      {
        $facet: {
          data: [
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                profileImage: 1,
                month: 1,
                payslipReleased: 1,
                guardDetails: 1,
                salaryData: { $arrayElemAt: ["$salaryData", 0] },
                overtimeMinutes: 1,
                // bonusAmount: 1,
                paysettingExist: 1,
                bankDetails: 1,
                salarySetting: 1,
                payrollSetting: 1,
              },
            },
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const guards = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, guards, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const formatSalaryResponse = (
  salary: any,
  guardDetails: any,
  guardModelDetails: any,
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
    taxAmount,
    finalSalary,
    isSalaryGiven,
    isEmailSent,
    releasedAt,
    releasedBy,
    status,
    bonus = 0,
    notes = "",
  } = salary;

  return {
    guard: {
      _id: salary.guard,
      name: guardDetails?.name || "",
      email: guardDetails?.email || "",
      mobile: guardDetails?.mobile || "",
      countryId: guardDetails?.countryId || null,
      profileImage: guardDetails?.profileImage || null,
      isDeleted: guardDetails?.isDeleted,
      deletedAt: guardDetails?.deletedAt,
      guardDetails: guardModelDetails && {
        _id: guardModelDetails._id,
        gender: guardModelDetails.gender,
        dateOfBirth: guardModelDetails.dateOfBirth,
        height: guardModelDetails.height,
        weight: guardModelDetails.weight,
        language: guardModelDetails.language,
        guardType: guardModelDetails.guardType,
        joinDate: guardModelDetails.joinDate,
        guardNumber: guardModelDetails.guardNumber,
        notes: guardModelDetails.notes,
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
      totalWage: grossWage,
      perDayWage,
      presentDaysWage,
      overTimeAmount: overtimeAmount,
      unpaidLeaveCut: leaveDeductions,
      taxAmount,
      finalPay: finalSalary,
      netSalary: finalSalary,
    },
    isSalaryGiven,
    isEmailSent: isEmailSent || false,
    salaryReleasedAt: releasedAt,
    salaryReleasedBy: releasedBy,
    salaryStatus: status,
    bonus,
    notes,
    isEligibleForSalary: true,
  };
};

// Helper function to create salary record
const createSalaryRecord = async (
  guardId: string,
  companyId: string,
  month: number,
  year: number,
  attendanceData: any,
  payrollSetting: any,
  req: Request,
  bonus: number = 0,
  overtimeMinutes?: number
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
  const effectiveOvertimeMinutes = (overtimeMinutes ?? summary?.overtimeMinutes) || 0;
  const calculatedOvertimeAmount = (effectiveOvertimeMinutes * hourlyWage * overTimeWage) / 60;

  // Final Salary Calculation
  const presentDaysWage = payrollSummary.presentDaysWage || 0;
  const unpaidLeaveCut = payrollSummary.unpaidLeaveCut || 0;
  // const finalSalary = presentDaysWage + calculatedOvertimeAmount - taxAmount - unpaidLeaveCut + bonus;
  const finalSalary = netSalary > 0 ? netSalary : 0;

  // Salary Document
  const salary = new Salary({
    guard: guardId,
    company: companyId,
    month,
    year,
    basicWage: setting.basicWage || 0,
    grossWage: setting.grossWage || 0,
    netWage: setting.netWage || 0,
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
    bonus,
    taxAmount,
    finalSalary,
    status: SalaryStatus.RELEASED,
    isSalaryGiven: true,
    releasedAt: moment().utc().toDate(),
    releasedBy: req.user._id,
    bankDetails: payrollSetting?.bankDetails || {},
  });

  return salary;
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
      accountNumber,
      accountHolderName,
      bankName,
      swiftCode,
      bonus,
    } = req.body;

    // Validate guard
    const guard = await findUserByCompany(guardId, companyId, UserType.GUARD);
    if (!guard) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    const guardDetails: any = await findCompanyGuardById(guardId, companyId);
    const paddedMonth = String(month).padStart(2, "0");
    const salaryMonthDate = moment.utc(`${year}-${paddedMonth}-01`);
    const guardJoinDate = moment.utc(guardDetails.joinDate);
    const joinDate = new Date(guardDetails.joinDate);
    const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;

    if (salaryMonthDate.isBefore(guardJoinDate, "month") || (deletedAt && deletedAt < joinDate)) {
      return throwError("salary.Cannot_release_before_joinDate", StatusCodes.BAD_REQUEST);
    }
    const selectedMonthStart = moment()
      .year(year)
      .month(month - 1)
      .startOf("month")
      .utc()
      .toDate();
    const selectedMonthEnd = moment()
      .year(year)
      .month(month - 1)
      .endOf("month")
      .utc()
      .toDate();

    if (deletedAt) {
      const compnaysettings = await CompnaySetting.findOne({
        companyId: companyId,
        type: SettingType.ADTTENDANCEDAY,
        isDeleted: 0,
      }).lean();
      const requiredDays = compnaysettings?.days ?? 0;

      // Effective start & end date logic
      const effectiveStartDate = joinDate > selectedMonthStart ? joinDate : selectedMonthStart;
      const effectiveEndDate =
        deletedAt && deletedAt < selectedMonthEnd ? deletedAt : selectedMonthEnd;

      // Calculate worked days
      const workedDays = Math.ceil(
        (effectiveEndDate.getTime() - effectiveStartDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      // Eligibility check
      const isEligible =
        guard.isDeleted === 0 || (guard.isDeleted === 1 && workedDays >= requiredDays);

      if (!isEligible)
        return throwError("salary.Cannot_release_before_joinDate", StatusCodes.BAD_REQUEST);
    }

    // Prevent duplicate salary record
    const existingSalary = await Salary.findOne({
      guard: guardId,
      company: companyId,
      month,
      year,
      isDeleted: 0,
    });
    if (existingSalary) {
      return throwError("salary.Already_exists_for_month", StatusCodes.BAD_REQUEST);
    }

    // Get attendance
    const attendanceData = await getMonthlyAttendanceSummaryData(companyId, guardId, month, year);
    if (!attendanceData) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.attendance_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    const payrollSetting = await PayrollSetting.findOne({ guard: guardId, company: companyId });
    if (!payrollSetting)
      return prepareErrorResponse(req, res, "payroll.not_found", StatusCodes.NOT_FOUND);

    // Create salary record
    const salary = await createSalaryRecord(
      guardId,
      companyId,
      month,
      year,
      attendanceData,
      payrollSetting,
      req,
      bonus,
      overtimeMinutes
    );

    // Set bank details from input or fallback to payrollSetting
    if (accountNumber || accountHolderName || bankName || swiftCode) {
      salary.bankDetails = {
        accountNumber: accountNumber ?? payrollSetting?.bankDetails?.accountNumber,
        accountHolderName: accountHolderName ?? payrollSetting?.bankDetails?.accountHolderName,
        bankName: bankName ?? payrollSetting?.bankDetails?.bankName,
        swiftCode: swiftCode ?? payrollSetting?.bankDetails?.swiftCode,
      };
    }

    // Add optional fields
    if (transactionId) salary.transactionId = transactionId;
    if (notes) salary.notes = notes;

    await salary.save();

    return prepareSuccessResponse(StatusCodes.OK, req, res, "salary.Released_successfully", salary);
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

// Release bulk salary
const releaseBulkSalary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { guardIds, month, year } = req.body;
    const results = [];

    const selectedMonthStart = moment()
      .year(year)
      .month(month - 1)
      .startOf("month")
      .utc()
      .toDate();
    const selectedMonthEnd = moment()
      .year(year)
      .month(month - 1)
      .endOf("month")
      .utc()
      .toDate();

    const guards = await User.find({
      _id: { $in: guardIds },
      userType: UserType.GUARD,
      companyId,
      $or: [{ deletedAt: null }, { deletedAt: { $gt: selectedMonthStart } }],
    });

    if (guards.length !== guardIds.length) {
      throwError("Invalid GuardId's", StatusCodes.INTERNAL_SERVER_ERROR);
    }

    // Eligibility check based on worked days
    const compnaysettings = await CompnaySetting.findOne({
      companyId: companyId,
      type: SettingType.ADTTENDANCEDAY,
      isDeleted: 0,
    }).lean();
    const requiredDays = compnaysettings?.days ?? 0;
    const validGuards: { guard: any; guardModelDetails: any }[] = [];

    for (const guard of guards) {
      const guardModelDetails = await Guard.findOne({ user: guard._id }).lean();
      if (!guardModelDetails?.joinDate) continue;

      const joinDate = new Date(guardModelDetails.joinDate);
      const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;

      const targetMonthEnd = new Date(selectedMonthEnd);
      if (joinDate > targetMonthEnd) continue;
      if (deletedAt && deletedAt < joinDate) continue;

      const effectiveStartDate = joinDate > selectedMonthStart ? joinDate : selectedMonthStart;
      const effectiveEndDate =
        deletedAt && deletedAt < selectedMonthEnd ? deletedAt : selectedMonthEnd;

      const workedDays = Math.ceil(
        (effectiveEndDate.getTime() - effectiveStartDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      const isEligible =
        guard.isDeleted === 0 || (guard.isDeleted === 1 && workedDays >= requiredDays);

      if (!isEligible) continue;

      validGuards.push({ guard, guardModelDetails });
    }

    // Process only valid guards
    for (const { guard, guardModelDetails } of validGuards) {
      try {
        const guardId = guard._id;
        const guardName = guard.name;

        const paddedMonth = String(month).padStart(2, "0");
        const salaryMonthDate = moment.utc(`${year}-${paddedMonth}-01`);

        const attendanceData = await getMonthlyAttendanceSummaryData(
          companyId,
          guardId,
          month,
          year
        );
        if (!attendanceData) {
          results.push({
            guardId,
            name: guardName,
            error: req.t("attendance.attendance_not_found"),
          });
          continue;
        }

        const pendingLeave = await Leave.findOne({
          userId: guardId,
          status: LeaveStatus.PENDING,
          isDeleted: 0,
          leaveDate: {
            $elemMatch: {
              date: {
                $gte: moment(salaryMonthDate).startOf("month").utc().toDate(),
                $lte: moment(salaryMonthDate).endOf("month").utc().toDate(),
                // $gte: salaryMonthDate.clone().startOf("month").toDate(),
                // $lte: salaryMonthDate.clone().endOf("month").toDate(),
              },
            },
          },
        });

        if (pendingLeave) {
          results.push({ guardId, name: guardName, error: req.t("leave.leave_pending_error") });
          continue;
        }

        const payrollSetting = await PayrollSetting.findOne({ guard: guardId, company: companyId });
        if (!payrollSetting) {
          results.push({
            guardId,
            name: guardName,
            error: req.t("payroll.not_found"),
          });
          continue;
        }

        let salary = await Salary.findOne({
          guard: guardId,
          company: companyId,
          month,
          year,
          isDeleted: 0,
        });

        if (salary) {
          if (salary.status === SalaryStatus.RELEASED && salary.isSalaryGiven) {
            results.push({
              guardId,
              name: guardName,
              error: req.t("salary.Already_exists_for_month"),
            });
            continue;
          }

          const updatedSalary = await createSalaryRecord(
            guardId,
            companyId,
            month,
            year,
            attendanceData,
            payrollSetting,
            req,
            salary.bonus || 0,
            salary.overtimeMinutes || 0
          );

          const updatableFields: (keyof ISalary)[] = [
            "basicWage",
            "grossWage",
            "netWage",
            "totalWorkingDays",
            "totalPresentDays",
            "totalHolidays",
            "totalGrossMinutes",
            "totalEffectiveMinutes",
            "perDayWage",
            "presentDaysWage",
            "hourlyWage",
            "overTimeWage",
            "overtimeMinutes",
            "overtimeAmount",
            "leaveDeductions",
            "leaves",
            "bonus",
            "taxAmount",
            "finalSalary",
            "status",
            "isSalaryGiven",
            "releasedAt",
            "releasedBy",
            "bankDetails",
          ];

          for (const field of updatableFields) {
            (salary as any)[field] = (updatedSalary as any)[field];
          }

          await salary.save();
        } else {
          salary = await createSalaryRecord(
            guardId,
            companyId,
            month,
            year,
            attendanceData,
            payrollSetting,
            req
          );
          await salary.save();
        }

        // results.push({ guardId, name: guardName, message: req.t("salary.Released_successfully") });
      } catch (err: any) {
        results.push({ guardId: guard._id, error: err.message });
      }
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "salary.Bulk_release_completed",
      results
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Send Payslip Email
const sendPayslipEmail = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { guardIds, month, year } = req.body;
    for (const guardId of guardIds) {
      const user = await User.findOne({ _id: guardId });
      await sendPayslip({ email: user.email, name: user.name, month, year });
    }
    await Salary.updateMany(
      {
        guard: { $in: guardIds },
        company: companyId,
        month,
        year,
      },
      { $set: { isEmailSent: true } }
    );
    return prepareSuccessResponse(StatusCodes.OK, req, res, "salary.email_sent_sucessfully");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Update overtime and bonus for multiple guards
const updateOvertimeAndBonus = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { guards, month, year } = req.body;
    const results = [];

    for (const { id: guardId, bonus, overTime: overtimeMinutes } of guards) {
      try {
        const guardDetails: any = await findCompanyGuardById(guardId, companyId);
        const guardName = guardDetails?.user?.name || "Unknown";

        if (!guardDetails) {
          results.push({
            guardId,
            error: req.t("guard.Guard_not_found"),
          });
          continue;
        }

        const existingSalary = await Salary.findOne({
          guard: guardId,
          company: companyId,
          month,
          year,
          isDeleted: 0,
        });

        if (existingSalary) {
          const { status, isSalaryGiven } = existingSalary;

          if (status === SalaryStatus.RELEASED && isSalaryGiven) {
            results.push({
              guardId,
              name: guardName,
              error: req.t("salary.Salary_already_released"),
            });
            continue;
          }

          if (status === SalaryStatus.PENDING && !isSalaryGiven) {
            existingSalary.overtimeMinutes = overtimeMinutes;
            existingSalary.bonus = bonus;
            await existingSalary.save();
          }
        } else {
          await Salary.create({
            guard: guardId,
            company: companyId,
            month,
            year,
            overtimeMinutes: overtimeMinutes,
            bonus: bonus,
          });
        }

        results.push({
          guardId,
          name: guardName,
          message: req.t("salary.overtime_bonus_updated_successfully"),
        });
      } catch (err: any) {
        results.push({
          guardId,
          error: err.message || req.t("error.internal_server_error"),
        });
      }
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "salary.overtime_bonus_updated_successfully",
      results
    );
  } catch (error: any) {
    console.error("Update overtime and bonus error:", error);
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
    const { _id: guardId } = req.user as UserPayload;
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    // const status = parseInt(req.query.status as string);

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
      guard: guardId,
    };

    // if (status) {
    //   query.status = status;
    // }
    const salaries = await Salary.findOne(query)
      .populate("guard", "name email mobile")
      .populate("releasedBy", "name email")
      .sort({ createdAt: -1 });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "salary.List_fetched_successfully",
      salaries ? salaries : {}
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

// download salar slip
const downloadSalaryslip = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const guardId = req.query.guardId as string;
    const salary = await Salary.findOne({
      guard: guardId,
      company: companyId,
      month,
      year,
      isDeleted: 0,
    });

    if (!salary) {
      return throwError("salary.Salary_not_found", StatusCodes.NOT_FOUND);
    }

    // Fetch guard details
    const [guardDetails, guardModelDetails, company, companyDetails, payrollSetting] =
      await Promise.all([
        findUserByCompany(guardId, companyId, UserType.GUARD),
        Guard.findOne({ user: guardId }).populate("guardType", "title"),
        User.findOne({ _id: companyId, userType: UserType.COMPANY, isDeleted: 0 }),
        Company.findOne({ company: companyId, isDeleted: 0 }),
        PayrollSetting.findOne({ guard: guardId, company: companyId }),
      ]);

    const result = formatSalaryResponse(
      salary,
      guardDetails,
      guardModelDetails,
      company,
      companyDetails,
      payrollSetting
    ) as any;

    // Calculate taxes for each guard's salary
    if (result && result.payrollSummary?.finalPay && result.taxSettings?.taxSlabs) {
      const taxAmount = calculateTax(result.payrollSummary.finalPay, result.taxSettings.taxSlabs);

      result.payrollSummary.taxAmount = taxAmount;
      result.payrollSummary.netSalary = result.payrollSummary.finalPay - taxAmount;
    }

    // Add salary status flag
    result.isEmailSent = salary.isEmailSent || false;
    result.isSalaryGiven = salary.isSalaryGiven || false;
    result.salaryReleasedAt = null;
    result.salaryReleasedBy = null;
    result.salaryStatus = null;
    result.salaryMonth = moment({ month: month - 1 })
      .format("MMMM")
      .toUpperCase();
    result.salaryYear = year;
    result.salaryStatus = null;
    result.notes = "";
    result.guardJoinDate = moment(result?.guard?.guardDetails?.joinDate).format("DD-MM-YYYY");
    result.salaryInWord = toWords(Math.floor(result?.payrollSummary?.netSalary || 0));
    const logoPath = result?.company?.companyDetails?.logo
      ? path.join(__dirname, `../../../uploads/${result?.company?.companyDetails?.logo}`)
      : null;

    result.cmpLogo =
      logoPath && fs.existsSync(logoPath)
        ? `data:image/svg+xml;base64,${fs.readFileSync(logoPath).toString("base64")}`
        : null;
    const filePath = path.join(__dirname, "../../views/salary.ejs");
    const template = fs.readFileSync(filePath, "utf-8");
    const html = ejs.render(template, result);
    const browser = await puppeteer.launch({
      headless: true,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
      // executablePath: '/usr/bin/chromium-browser',
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" as any });
    const pdfBuffer = await page.pdf({ format: "A4", printBackground: true });
    await browser.close();

    const newBuffer = Buffer.from(pdfBuffer);

    if (newBuffer && newBuffer instanceof Buffer) {
      const filename = `payslip-${result.guard?.guardDetails?.guardNumber || "N/A"}-${new Date().getMonth() + 1
        }-${new Date().getFullYear()}.pdf`;
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Content-Type", "application/pdf");
      return res.send(newBuffer);
    } else {
      throwError("payroll.Invoice_download_failed", StatusCodes.INTERNAL_SERVER_ERROR);
    }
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

const getPayrollMonthlyStatus = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const year = parseInt(req.query.year as string);
    if (!year) return throwError("salary.Year_required", StatusCodes.BAD_REQUEST);

    const guards = await User.aggregate([
      {
        $match: {
          companyId,
          userType: UserType.GUARD,
          // isDeleted: 0,
        },
      },
      {
        $lookup: {
          from: "guards",
          localField: "_id",
          foreignField: "user",
          as: "guardDetails",
        },
      },
      {
        $unwind: {
          path: "$guardDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $match: {
          $expr: {
            $or: [
              { $eq: ["$deletedAt", null] },
              { $gte: ["$deletedAt", "$guardDetails.joinDate"] },
            ],
          },
        },
      },
      {
        $project: {
          _id: 1,
          joinDate: "$guardDetails.joinDate",
        },
      },
    ]);

    const result = [];

    for (let month = 1; month <= 12; month++) {
      const monthStart = moment().year(year).month(month).startOf("month").toDate();

      // Only include guards joined before or during the selected month
      const eligibleGuards = guards.filter(
        (g) => !g.joinDate || new Date(g.joinDate) <= monthStart
      );
      const eligibleGuardIds = eligibleGuards.map((g) => g._id);

      if (eligibleGuardIds.length === 0) {
        result.push({
          month,
          year,
          totalGuards: eligibleGuardIds.length,
          paid: 0,
          status: "NO_EMPLOYEES",
        });
        continue;
      }

      // Fetch salary data for these guards
      const salaries = await Salary.find({
        guard: { $in: eligibleGuardIds },
        company: companyId,
        month,
        year,
        isDeleted: 0,
      });

      const paidCount = salaries.filter((s) => s.isSalaryGiven === true).length;
      let status = "PENDING";
      if (paidCount === 0) status = "PENDING";
      else if (paidCount === eligibleGuardIds.length) status = "COMPLETED";
      else status = "PARTIAL";

      result.push({
        month,
        year,
        totalGuards: eligibleGuardIds.length,
        paid: paidCount,
        status,
      });
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.Monthly_status_fetched",
      result
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};
const sendEmailFunction = async (req: Request, res: Response) => {
  try {
    const { email, companyId, guardId, month, year } = req.body;
    const salary = await Salary.findOne({
      guard: guardId,
      company: companyId,
      month,
      year,
      isDeleted: 0,
    });

    if (!salary) {
      return throwError("salary.Salary_not_found", StatusCodes.NOT_FOUND);
    }

    // Fetch guard details
    const [guardDetails, guardModelDetails, company, companyDetails, payrollSetting] =
      await Promise.all([
        findUserByCompany(guardId, companyId, UserType.GUARD),
        Guard.findOne({ user: guardId }).populate("guardType", "title"),
        User.findOne({ _id: companyId, userType: UserType.COMPANY, isDeleted: 0 }),
        Company.findOne({ company: companyId, isDeleted: 0 }),
        PayrollSetting.findOne({ guard: guardId, company: companyId }),
      ]);

    const result = formatSalaryResponse(
      salary,
      guardDetails,
      guardModelDetails,
      company,
      companyDetails,
      payrollSetting
    ) as any;

    // Calculate taxes for each guard's salary
    if (result && result.payrollSummary?.finalPay && result.taxSettings?.taxSlabs) {
      const taxAmount = calculateTax(result.payrollSummary.finalPay, result.taxSettings.taxSlabs);

      result.payrollSummary.taxAmount = taxAmount;
      result.payrollSummary.netSalary = result.payrollSummary.finalPay - taxAmount;
    }

    // Add salary status flag
    result.salaryMonth = moment({ month: month - 1 })
      .format("MMMM")
      .toUpperCase();
    result.salaryYear = year;
    result.guardJoinDate = moment(result?.guard?.guardDetails?.joinDate).format("DD-MM-YYYY");
    result.salaryInWord = toWords(Math.floor(result?.payrollSummary?.netSalary || 0));
    const logoPath = result?.company?.companyDetails?.logo
      ? path.join(__dirname, `../../../uploads/${result?.company?.companyDetails?.logo}`)
      : null;

    result.cmpLogo =
      logoPath && fs.existsSync(logoPath)
        ? `data:image/svg+xml;base64,${fs.readFileSync(logoPath).toString("base64")}`
        : null;
    const filePath = path.join(__dirname, "../../views/salary.ejs");
    const template = fs.readFileSync(filePath, "utf-8");
    const html = ejs.render(template, result);
    const browser = await puppeteer.launch({
      headless: true,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
      // executablePath: '/usr/bin/chromium-browser',
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" as any });
    const pdfBuffer = await page.pdf({ format: "A4", printBackground: true });
    await browser.close();

    const newBuffer = Buffer.from(pdfBuffer);
    const filename = `payslip-${result.guard?.guardDetails?.guardNumber || "N/A"}-${new Date().getMonth() + 1
      }-${new Date().getFullYear()}.pdf`;
    if (!newBuffer || !(newBuffer instanceof Buffer)) {
      throw new Error("Invalid PDF buffer");
    }
    const uploadDir = path.join(__dirname, "../../../uploads/guardSalarySlip");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const uploadFilePath = path.join(uploadDir, filename);
    await fs.writeFileSync(uploadFilePath, newBuffer);
    const location_file = path.join(__dirname, "../../email/sendUserTest.ejs");
    let transporter = nodemailer.createTransport({
      host: ENV.SMTP_HOST,
      port: Number(ENV.SMTP_PORT),
      secure: false,
      auth: {
        user: ENV.SMTP_USER,
        pass: ENV.SMTP_PASS,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });

    let htmlBody: string;
    try {
      htmlBody = await ejs.renderFile(location_file, {
        month: result.salaryMonth,
        year,
        webOrgName: "Maham",
        name: result?.guard?.name,
      });
    } catch (ejsErr: any) {
      console.error("Error rendering EJS template:", ejsErr);
      return await prepareErrorResponse(
        req,
        res,
        "email.template_render_error",
        StatusCodes.INTERNAL_SERVER_ERROR
      );
    }
    let info = await transporter.sendMail({
      from: `"Your Company Name" <gaurav.s@elaunchinfotech.in>`,
      to: email,
      subject: "Test Subject",
      html: htmlBody,
      attachments: [
        {
          filename: filename,
          path: uploadFilePath,
          contentType: "application/pdf",
        },
      ],
    });
    console.log("Send Mail", info);
    await fs.unlink(uploadFilePath, (err) => {
      if (err) {
        console.error(`Error deleting file ${uploadFilePath}: ${err}`);
        return false;
      } else {
        console.log("Image deleted successfully.");
        return true;
      }
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.logout", null, {
      roleName: "User",
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  getPayrollDashboardSummary,
  getMonthlyAttendanceSummary,
  getMonthlyAttendanceSummaryInBulk,
  getPayrollGuardList,
  releaseSalaryFromAttendance,
  releaseBulkSalary,
  sendPayslipEmail,
  updateOvertimeAndBonus,
  getSalaryList,
  downloadSalaryslip,
  getPayrollMonthlyStatus,
  sendEmailFunction,
};
