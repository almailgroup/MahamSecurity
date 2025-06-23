import { Request, Response } from "express";
import { Salary } from "../../models/salaryModel";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { findCompanyGuardById, findUserByCompany, getCompanyId } from "../../utils/helper/userHelper";
import mongoose, { PipelineStage, Types } from "mongoose";
import {
  LeaveStatus,
  LeaveType,
  UserType,
  LeaveDurationType,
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
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              mobile: 1,
              countryId: 1,
              guardDetails: 1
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
                  { $eq: ["$isDeleted", 0] },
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
                $add: [
                  "$$paidLeaves",
                  "$$unpaidLeaves",
                  "$$compOffLeaves",
                  "$$floaterLeaves",
                ],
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
                $cond: {
                  if: {
                    $gt: [
                      "$$totalEffectiveMinutes",
                      "$$totalGrossMinutes",
                    ],
                  },
                  then: {
                    $subtract: [
                      "$$totalEffectiveMinutes",
                      "$$totalGrossMinutes",
                    ],
                  },
                  else: 0,
                },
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

    if (salary) {
      // Fetch guard details
      const [guardDetails, guardModelDetails, company, companyDetails] = await Promise.all([
        findUserByCompany(guardId, companyId, UserType.GUARD),
        Guard.findOne({ user: guardId }).populate('guardType', 'title'),
        User.findOne({ _id: companyId, userType: UserType.COMPANY, isDeleted: 0 }),
        Company.findOne({ company: companyId, isDeleted: 0 }),
      ]);

      const formattedResponse = formatSalaryResponse(salary, guardDetails, guardModelDetails, company, companyDetails);

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Monthly_summary_fetched_successfully",
        formattedResponse
      );
    }

    const result = await getMonthlyAttendanceSummaryData(
      companyId,
      guardId,
      month,
      year
    );

    // Calculate taxes for each guard's salary
    if (result && result.payrollSummary?.finalPay && result.taxSettings?.taxSlabs) {
      const taxAmount = calculateTax(
        result.payrollSummary.finalPay,
        result.taxSettings.taxSlabs
      );

      result.payrollSummary.taxAmount = taxAmount;
      result.payrollSummary.netSalary = result.payrollSummary.finalPay - taxAmount;
    }

    // Add salary status flag
    result.isSalaryGiven = false;
    result.salaryReleasedAt = null;
    result.salaryReleasedBy = null;
    result.salaryStatus = null;
    result.bonus = 0;
    result.notes = "";

    delete result.payrollSummary.finalPay;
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

const formatSalaryResponse = (salary: any, guardDetails: any, guardModelDetails: any, company: any, companyDetails: any) => {
  // Format salary data to match the attendance summary structure
  return {
    guard: {
      _id: salary.guard,
      name: guardDetails?.name || "",
      email: guardDetails?.email || "",
      mobile: guardDetails?.mobile || "",
      countryId: guardDetails?.countryId || null,
      guardDetails: guardModelDetails ? {
        _id: guardModelDetails._id,
        gender: guardModelDetails.gender,
        dateOfBirth: guardModelDetails.dateOfBirth,
        height: guardModelDetails.height,
        weight: guardModelDetails.weight,
        language: guardModelDetails.language,
        guardType: guardModelDetails.guardType,
        joinDate: guardModelDetails.joinDate,
        guardNumber: guardModelDetails.guardNumber,
        notes: guardModelDetails.notes
      } : null
    },
    company: company ? {
      _id: company._id,
      name: company.name,
      email: company.email,
      mobile: company.mobile,
      companyDetails: companyDetails ? {
        _id: companyDetails._id,
        companyName: companyDetails.companyName,
        address: companyDetails.address,
        logo: companyDetails.logo
      } : null
    } : null,
    payrollSetting: {
      _id: salary._id,
      basicWage: salary.basicWage,
      grossWage: salary.grossWage,
      netWage: salary.netWage,
      hourlyWage: salary.hourlyWage,
      overTimeWage: salary.overTimeWage,
      bankDetails: salary.bankDetails,
    },
    summary: {
      totalWorkingDays: salary.totalWorkingDays,
      totalPresentDays: salary.totalPresentDays,
      leaves: salary.leaves,
      totalLeaves: (salary.leaves?.paid || 0) + (salary.leaves?.unpaid || 0) +
        (salary.leaves?.compOffs || 0) + (salary.leaves?.floater || 0),
      totalHolidays: salary.totalHolidays,
      totalGrossMinutes: salary.totalGrossMinutes,
      totalEffectiveMinutes: salary.totalEffectiveMinutes,
      overtimeMinutes: salary.overtimeMinutes,
    },
    payrollSummary: {
      totalWage: salary.grossWage,
      perDayWage: salary.perDayWage,
      presentDaysWage: salary.presentDaysWage,
      overTimeAmount: salary.overtimeAmount,
      unpaidLeaveCut: salary.leaveDeductions,
      taxAmount: salary.taxAmount,
      finalPay: salary.finalSalary,
      netSalary: salary.finalSalary,
    },
    isSalaryGiven: true,
    salaryReleasedAt: salary.releasedAt,
    salaryReleasedBy: salary.releasedBy,
    salaryStatus: salary.status,
    bonus: salary.bonus || 0,
    notes: salary.notes || "",
  };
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

    // Check if guard belongs to company
    const guard = await findUserByCompany(guardId, companyId, UserType.GUARD);
    if (!guard) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    const guardDetails = await findCompanyGuardById(guardId, companyId);

    // Check if salary month is before guard's joinDate
    const paddedMonth = String(month).padStart(2, "0");
    const salaryMonthDate = moment.utc(`${year}-${paddedMonth}-01`);
    const guardJoinDate = moment.utc(guardDetails.joinDate);

    if (salaryMonthDate.isBefore(guardJoinDate, "month")) {
      return throwError(
        "salary.Cannot_release_before_joinDate",
        StatusCodes.BAD_REQUEST
      );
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
      company: companyId
    });

    // Calculate taxes for each guard's salary
    if (attendanceData && attendanceData.payrollSummary?.finalPay && attendanceData.taxSettings?.taxSlabs) {
      const taxAmount = calculateTax(
        attendanceData.payrollSummary.finalPay,
        attendanceData.taxSettings.taxSlabs
      );

      attendanceData.payrollSummary.taxAmount = taxAmount;
      attendanceData.payrollSummary.netSalary = attendanceData.payrollSummary.finalPay - taxAmount;
    } else {
      attendanceData.payrollSummary.taxAmount = 0;
      attendanceData.payrollSummary.netSalary = attendanceData.payrollSummary?.finalPay || 0;
    }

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
      bonus: bonus || 0,
      taxAmount: attendanceData.payrollSummary?.taxAmount || 0,
      finalSalary:
        (attendanceData.payrollSummary?.presentDaysWage || 0) +
        calculatedOvertimeAmount -
        (attendanceData.payrollSummary?.taxAmount || 0) -
        (attendanceData.payrollSummary?.unpaidLeaveCut || 0) +
        (bonus || 0),
      status: 1, // Set as released
      releasedAt: moment().utc().toDate(),
      releasedBy: req.user._id,
      bankDetails: {
        accountNumber:
          accountNumber ||
          payrollSetting?.bankDetails?.accountNumber,
        accountHolderName:
          accountHolderName ||
          payrollSetting?.bankDetails?.accountHolderName,
        bankName:
          bankName || payrollSetting?.bankDetails?.bankName,
        swiftCode:
          swiftCode || payrollSetting?.bankDetails?.swiftCode,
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
    const [guardDetails, guardModelDetails, company, companyDetails] = await Promise.all([
      findUserByCompany(guardId, companyId, UserType.GUARD),
      Guard.findOne({ user: guardId }).populate('guardType', 'title'),
      User.findOne({ _id: companyId, userType: UserType.COMPANY, isDeleted: 0 }),
      Company.findOne({ company: companyId, isDeleted: 0 }),
    ]);

    const result = formatSalaryResponse(salary, guardDetails, guardModelDetails, company, companyDetails) as any;

    // Calculate taxes for each guard's salary
    if (result && result.payrollSummary?.finalPay && result.taxSettings?.taxSlabs) {
      const taxAmount = calculateTax(
        result.payrollSummary.finalPay,
        result.taxSettings.taxSlabs
      );

      result.payrollSummary.taxAmount = taxAmount;
      result.payrollSummary.netSalary = result.payrollSummary.finalPay - taxAmount;
    }

    // Add salary status flag
    result.isSalaryGiven = false;
    result.salaryReleasedAt = null;
    result.salaryReleasedBy = null;
    result.salaryStatus = null;
    result.salaryMonth = moment({ month: month - 1 }).format("MMMM").toUpperCase();
    result.salaryYear = year;
    result.salaryStatus = null;
    result.notes = "";
    result.guardJoinDate = moment(result?.guard?.guardDetails?.joinDate).format("DD-MM-YYYY");
    result.salaryInWord = toWords(Math.floor(result?.payrollSummary?.netSalary || 0))
    const logoPath = result?.company?.companyDetails?.logo
      ? path.join(__dirname, `../../../uploads/${result?.company?.companyDetails?.logo}`)
      : null;

    result.cmpLogo = logoPath && fs.existsSync(logoPath) ? `data:image/svg+xml;base64,${fs.readFileSync(logoPath).toString('base64')}` : null;
    const filePath = path.join(__dirname, "../../views/salary.ejs");
    const template = fs.readFileSync(filePath, "utf-8");
    const html = ejs.render(template, result);
    const browser = await puppeteer.launch({
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
      // executablePath: '/usr/bin/chromium-browser',
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdfBuffer = await page.pdf({ format: "A4", printBackground: true });
    await browser.close();

    const newBuffer = Buffer.from(pdfBuffer);

    if (newBuffer && newBuffer instanceof Buffer) {
      const filename = `payslip-${result.guard?.guardDetails?.guardNumber || 'N/A'}-${new Date().getMonth() + 1}-${new Date().getFullYear()}.pdf`;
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

// Bulk release salary for multiple guards (NEW FUNCTION)
export const releaseBulkSalary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { guardIds, month, year } = req.body;
    const results = [];

    if (!Array.isArray(guardIds) || guardIds.length === 0) {
      return prepareErrorResponse(
        req,
        res,
        "No guards selected",
        StatusCodes.BAD_REQUEST
      );
    }
    if (!month || !year) {
      return prepareErrorResponse(
        req,
        res,
        "Month and year are required",
        StatusCodes.BAD_REQUEST
      );
    }

    const companyGuards = await User.find({
      _id: { $in: guardIds},
      userType: UserType.GUARD,
      companyId,
      isDeleted: 0,
    })

    if (companyGuards.length !== guardIds.length) {
      throwError("GuardId's wrong", StatusCodes.INTERNAL_SERVER_ERROR);
    }
    for (const guardId of guardIds) {
      try {
        // Reuse your existing logic by calling releaseSalaryFromAttendance as a helper
        // You may want to refactor the core logic of releaseSalaryFromAttendance into a helper function
        // For now, let's duplicate the logic for clarity and separation

        const guardDetails = await findCompanyGuardById(guardId, companyId);
        
        // Check if salary month is before guard's joinDate
        const paddedMonth = String(month).padStart(2, "0");
        const salaryMonthDate = moment.utc(`${year}-${paddedMonth}-01`);
        const guardJoinDate = moment.utc(guardDetails?.joinDate);

        if (salaryMonthDate.isBefore(guardJoinDate, "month")) {
          results.push({
            guardId,
            success: false,
            error: "Cannot release before join date",
          });
          continue;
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
          results.push({
            guardId,
            success: false,
            error: "Salary already exists for month",
          });
          continue;
        }

        // Get monthly attendance summary
        const attendanceData = await getMonthlyAttendanceSummaryData(
          companyId,
          guardId,
          month,
          year
        );
        if (!attendanceData) {
          results.push({
            guardId,
            success: false,
            error: "No attendance data found",
          });
          continue;
        }
        const payrollSetting = await PayrollSetting.findOne({
          guard: guardId,
          company: companyId,
        });
        // Calculate taxes
        // if (attendanceData && attendanceData.payrollSummary?.finalPay && attendanceData.taxSettings?.taxSlabs) {
        //   const taxAmount = calculateTax(attendanceData.payrollSummary.finalPay,attendanceData.taxSettings.taxSlabs);
        //   attendanceData.payrollSummary.taxAmount = taxAmount;
        //   attendanceData.payrollSummary.netSalary = attendanceData.payrollSummary.finalPay - taxAmount;
        // } else {
          attendanceData.payrollSummary.taxAmount = 0;
          attendanceData.payrollSummary.netSalary = attendanceData.payrollSummary?.finalPay || 0;
        // }
        // Overtime
        let calculatedOvertimeAmount =
          attendanceData.payrollSummary?.overTimeAmount || 0;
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
          totalEffectiveMinutes:
            attendanceData.summary?.totalEffectiveMinutes || 0,
          perDayWage: attendanceData.payrollSummary?.perDayWage || 0,
          presentDaysWage: attendanceData.payrollSummary?.presentDaysWage || 0,
          hourlyWage: attendanceData.payrollSetting?.hourlyWage || 0,
          overTimeWage: attendanceData.payrollSetting?.overTimeWage || 1,
          overtimeMinutes: attendanceData.summary?.overtimeMinutes || 0,
          overtimeAmount: calculatedOvertimeAmount || 0,
          leaveDeductions: attendanceData.payrollSummary?.unpaidLeaveCut || 0,
          leaves: attendanceData.summary?.leaves || {
            paid: 0,
            unpaid: 0,
            compOffs: 0,
            floater: 0,
          },
          bonus: 0,
          taxAmount: attendanceData.payrollSummary?.taxAmount || 0,
          finalSalary:
            (attendanceData.payrollSummary?.presentDaysWage || 0) +
            calculatedOvertimeAmount -
            (attendanceData.payrollSummary?.taxAmount || 0) -
            (attendanceData.payrollSummary?.unpaidLeaveCut || 0),
          status: 1, // Set as released
          releasedAt: moment().utc().toDate(),
          releasedBy: req.user._id,
          bankDetails: payrollSetting?.bankDetails || {},
          transactionId: undefined,
          notes: undefined,
        });
        // console.log("salary::::::::::::::::::::::::::", salary);
        
        // await salary.save();
        results.push({ guardId, success: true });
      } catch (err: any) {
        results.push({ guardId, success: false, error: err.message });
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

export default {
  getMonthlyAttendanceSummary,
  releaseSalaryFromAttendance,
  getSalaryList,
  downloadSalaryslip,
  releaseBulkSalary,
};
