import { Request, Response } from "express";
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
  getCompanyAttendanceTimezone,
} from "../../utils/helper/userHelper";
import { Types } from "mongoose";
import { LeaveStatus, UserType, SalaryStatus, SettingType, LeaveDurationType, LeaveType, ManualEntryActionType, AttendanceRejectionActionType, ManualEntryRequestStatus, AttendanceApprovalStatus, PenaltyStatus } from "../../utils/enum";
import { throwError } from "../../utils/handler/errorHandler";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { PayrollHistory } from "../../models/payrollHistoryModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import moment from "moment";
import { calculateTax } from "../../utils/helper/commonHelper";
import { UserPayload } from "../../utils/interface/user";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import ejs from "ejs";
import path from "path";
import fs from "fs";
import { Guard } from "../../models/guardModel";
import { Company } from "../../models/companyModel";
import { User } from "../../models/userModel";
import { toWords } from "number-to-words";
import { Leave } from "../../models/leaveModel";
import { ManualEntryRequest } from "../../models/manualEntryRequestModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { Penalty } from "../../models/penaltyModel";
import { Salary } from "../../models/salaryModel";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import {
  computeMonthlyNetPay,
  formatSalaryResponse,
  getMonthlyAttendanceSummaryData,
  updateSalaryRecord,
} from "../../utils/helper/payrollHelper";
import { sendPayslip } from "../../email";
import { isAttendanceSessionCountable } from "../../utils/helper/attendanceApprovalStatusHelper";
import { markSalaryAttendanceUpdateForAttendance } from "../../services/attendanceSalaryGuardService";
import { ENV } from "../../utils/config/envConfig";
import { preparePayslipPdfI18n } from "../../utils/helper/payslipPdfHelper";
import {
  applyIncompleteTaskPenaltyOnTask,
  assertCanApplyIncompleteTaskPenalty,
  findIncompleteGuardTasksForMonth,
  markScheduledTaskPenaltyWaived,
} from "../../utils/helper/incompleteTaskPenaltyHelper";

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
    const companyId = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const guardId = req.query.guardId as string;

    const pipeline = [
      {
        $match: {
          guard: new Types.ObjectId(guardId),
          company: companyId,
          month,
          year,
          isDeleted: 0,
        },
      },
      // Lookup guard user
      {
        $lookup: {
          from: "users",
          localField: "guard",
          foreignField: "_id",
          as: "guard",
        },
      },
      { $unwind: "$guard" },
      // Lookup guard model
      {
        $lookup: {
          from: "guards",
          let: { guardId: "$guard._id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$user", "$$guardId"] },
              },
            },
            {
              $lookup: {
                from: "guardtypes",
                localField: "guardType",
                foreignField: "_id",
                as: "guardType",
              },
            },
            { $unwind: { path: "$guardType", preserveNullAndEmptyArrays: true } },
          ],
          as: "guardDetails",
        },
      },
      { $unwind: { path: "$guardDetails", preserveNullAndEmptyArrays: true } },
      // Lookup payrollSetting
      {
        $lookup: {
          from: "payrollsettings",
          let: { guardId: "$guard", companyId: "$company" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [{ $eq: ["$guard", "$$guardId"] }, { $eq: ["$company", "$$companyId"] }],
                },
              },
            },
            { $limit: 1 },
          ],
          as: "payrollSetting",
        },
      },
      { $unwind: { path: "$payrollSetting", preserveNullAndEmptyArrays: true } },
      // Lookup company user
      {
        $lookup: {
          from: "users",
          localField: "company",
          foreignField: "_id",
          as: "companyUser",
        },
      },
      { $unwind: "$companyUser" },
      // Lookup companyDetails
      {
        $lookup: {
          from: "companies",
          localField: "company",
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
      { $unwind: { path: "$companyDetails", preserveNullAndEmptyArrays: true } },
      // Calculate totalLeaves
      {
        $addFields: {
          totalLeaves: {
            $add: [
              { $ifNull: ["$leaves.paid", 0] },
              { $ifNull: ["$leaves.unpaid", 0] },
              { $ifNull: ["$leaves.compOffs", 0] },
              { $ifNull: ["$leaves.floater", 0] },
            ],
          },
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
          deletedDayOfMonth: "$totalAttendanceDays",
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
              true, // If deleted in selected month, treat as eligible (days condition removed)
              true, // If not deleted in selected month, treat as eligible
            ],
          },
        },
      },
      {
        $project: {
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
            countryId: "$guard.countryId",
            profileImage: "$guard.profileImage",
            isDeleted: "$guard.isDeleted",
            deletedAt: "$guard.deletedAt",
            guardDetails: {
              _id: "$guardDetails._id",
              gender: "$guardDetails.gender",
              dateOfBirth: "$guardDetails.dateOfBirth",
              height: "$guardDetails.height",
              weight: "$guardDetails.weight",
              language: "$guardDetails.language",
              guardNumber: "$guardDetails.guardNumber",
              notes: "$guardDetails.notes",
              joinDate: "$guardDetails.joinDate",
              guardType: {
                _id: "$guardDetails.guardType._id",
                title: "$guardDetails.guardType.title",
              },
            },
          },
          company: {
            _id: "$companyUser._id",
            name: "$companyUser.name",
            email: "$companyUser.email",
            mobile: "$companyUser.mobile",
            companyDetails: {
              _id: "$companyDetails._id",
              companyName: "$companyDetails.companyName",
              address: "$companyDetails.address",
              logo: "$companyDetails.logo",
            },
          },
          payrollSetting: {
            _id: "$_id",
            basicWage: { $ifNull: ["$basicWage", "$payrollSetting.basicWage"] },
            grossWage: { $ifNull: ["$grossWage", "$payrollSetting.grossWage"] },
            netWage: { $ifNull: ["$netWage", "$payrollSetting.netWage"] },
            hourlyWage: { $ifNull: ["$hourlyWage", 0] },
            overTimeWage: { $ifNull: ["$overTimeWage", 1] },
            bankDetails: { $ifNull: ["$bankDetails", "$payrollSetting.bankDetails"] },
          },
          summary: {
            totalWorkingDays: "$totalWorkingDays",
            totalPresentDays: "$totalPresentDays",
            totalLeaves: "$totalLeaves",
            totalHolidays: "$totalHolidays",
            totalGrossMinutes: "$totalGrossMinutes",
            totalEffectiveMinutes: "$totalEffectiveMinutes",
            overtimeMinutes: "$overtimeMinutes",
          },
          payrollSummary: {
            totalWage: "$grossWage",
            perDayWage: "$perDayWage",
            presentDaysWage: "$presentDaysWage",
            overTimeAmount: "$overtimeAmount",
            unpaidLeaveCut: "$leaveDeductions",
            leaveDeductions: "$leaveDeductions",
            absentDeductions: "$absentDeductions",
            penaltyDeductions: "$penaltyDeductions",
            taxAmount: "$taxAmount",
            finalPay: "$finalSalary",
            netSalary: "$finalSalary",
          },
          salarySetting: 1,
          deletedDayOfMonth: 1,
          isEligibleForSalary: 1,
          isSalaryGiven: "$isSalaryGiven",
          isEmailSent: { $ifNull: ["$isEmailSent", false] },
          salaryReleasedAt: "$releasedAt",
          salaryReleasedBy: "$releasedBy",
          salaryStatus: "$status",
          bonus: { $ifNull: ["$bonus", 0] },
          bonusNote: { $ifNull: ["$bonusNote", ""] },
          notes: { $ifNull: ["$notes", ""] },
        },
      },
    ];

    const [result] = await Salary.aggregate(pipeline);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Monthly_summary_fetched_successfully",
      result || {}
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

// Get monthly attendance summary for a specific month and year in bulk
const getMonthlyAttendanceSummaryInBulk = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();
    const regex = search ? { $regex: search, $options: "i" } : null;
    const guardTypeId = (req.query.guardTypeId as string)?.trim();

    if (!month || !year) return throwError("salary.Month_year_required", StatusCodes.BAD_REQUEST);

    const selectedMonthStart = moment()
      .year(year)
      .month(month - 1)
      .startOf("month")
      .toDate();

    const pipeline = [
      {
        $match: {
          company: new Types.ObjectId(companyId),
          month,
          year,
          isDeleted: 0,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "guard",
          foreignField: "_id",
          as: "guard",
        },
      },
      { $unwind: "$guard" },
      {
        // Only include guards not deleted or deleted after the month start
        $match: {
          $or: [{ "guard.deletedAt": null }, { "guard.deletedAt": { $gt: selectedMonthStart } }],
        },
      },
      {
        $lookup: {
          from: "guards",
          let: { guardId: "$guard._id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$user", "$$guardId"] },
              },
            },
            {
              $lookup: {
                from: "guardtypes",
                localField: "guardType",
                foreignField: "_id",
                as: "guardType",
              },
            },
            {
              $unwind: {
                path: "$guardType",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "guardDetails",
        },
      },
      { $unwind: "$guardDetails" },
      ...(search
        ? [
          {
            $match: {
              $or: [
                { "guard.name": regex },
                { "guard.email": regex },
                { "guardDetails.guardNumber": regex },
                { "guardDetails.guardType.title": regex },
              ],
            },
          },
        ]
        : []),
      ...(guardTypeId
        ? [
          {
            $match: {
              "guardDetails.guardType._id": new Types.ObjectId(guardTypeId),
            },
          },
        ]
        : []),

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
        $lookup: {
          from: "users",
          localField: "company",
          foreignField: "_id",
          as: "companyUser",
        },
      },
      { $unwind: "$companyUser" },
      {
        $lookup: {
          from: "companies",
          localField: "company",
          foreignField: "company",
          pipeline: [
            {
              $project: {
                _id: 1,
                address: 1,
                companyName: 1,
                logo: 1,
                salaryUpdateAt: 1,
              },
            },
          ],
          as: "companyDetails",
        },
      },
      { $unwind: "$companyDetails" },

      {
        $addFields: {
          totalLeaves: {
            $add: [
              { $ifNull: ["$leaves.paid", 0] },
              { $ifNull: ["$leaves.unpaid", 0] },
              { $ifNull: ["$leaves.compOffs", 0] },
              { $ifNull: ["$leaves.floater", 0] },
            ],
          },
        },
      },
      {
        $project: {
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
            profileImage: "$guard.profileImage",
            isDeleted: "$guard.isDeleted",
            deletedAt: "$guard.deletedAt",
            countryId: "$guard.countryId",
            guardDetails: {
              _id: "$guardDetails._id",
              gender: "$guardDetails.gender",
              dateOfBirth: "$guardDetails.dateOfBirth",
              height: "$guardDetails.height",
              weight: "$guardDetails.weight",
              language: "$guardDetails.language",
              joinDate: "$guardDetails.joinDate",
              guardNumber: "$guardDetails.guardNumber",
              notes: "$guardDetails.notes",
              guardType: {
                _id: "$guardDetails.guardType._id",
                title: "$guardDetails.guardType.title",
              },
            },
          },
          company: {
            _id: "$companyUser._id",
            name: "$companyUser.name",
            email: "$companyUser.email",
            mobile: "$companyUser.mobile",
            companyDetails: {
              _id: "$companyDetails._id",
              companyName: "$companyDetails.companyName",
              logo: "$companyDetails.logo",
              address: "$companyDetails.address",
              salaryUpdateAt: "$companyDetails.salaryUpdateAt",
            },
          },
          payrollSetting: {
            basicWage: "$basicWage",
            grossWage: "$grossWage",
            netWage: "$netWage",
            hourlyWage: "$hourlyWage",
            overTimeWage: "$overTimeWage",
            bankDetails: "$bankDetails",
          },
          summary: {
            totalWorkingDays: "$totalWorkingDays",
            totalPresentDays: "$totalPresentDays",
            totalLeaves: "$totalLeaves",
            totalHolidays: "$totalHolidays",
            totalGrossMinutes: "$totalGrossMinutes",
            totalEffectiveMinutes: "$totalEffectiveMinutes",
            overtimeMinutes: "$overtimeMinutes",
          },
          payrollSummary: {
            totalWage: "$grossWage",
            perDayWage: "$perDayWage",
            presentDaysWage: "$presentDaysWage",
            overTimeAmount: "$overtimeAmount",
            unpaidLeaveCut: "$leaveDeductions",
            leaveDeductions: "$leaveDeductions",
            absentDeductions: "$absentDeductions",
            penaltyDeductions: "$penaltyDeductions",
            taxAmount: "$taxAmount",
            finalPay: "$finalSalary",
            netSalary: "$finalSalary",
          },
          isSalaryGiven: "$isSalaryGiven",
          isEmailSent: "$isEmailSent",
          salaryReleasedAt: "$updatedAt",
          salaryReleasedBy: "$salaryReleasedBy",
          salaryStatus: "$status",
          bonus: "$bonus",
          bonusNote: { $ifNull: ["$bonusNote", ""] },
          notes: "$notes",
          isEligibleForSalary: {
            $cond: {
              if: {
                $or: [
                  { $eq: ["$guard.isDeleted", 0] },
                  { $eq: ["$guard.isDeleted", 1] },
                ],
              },
              then: true,
              else: false,
            },
          },
        },
      },
      {
        $facet: {
          metadata: [{ $count: "total" }],
          data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
        },
      },
    ];

    const result = await Salary.aggregate(pipeline);
    const total = result[0]?.metadata[0]?.total || 0;
    const salaries = result[0]?.data || [];

    return preparePaginationResponse(StatusCodes.OK, req, res, salaries, {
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
    const monthName = moment()
      .month(month - 1)
      .format("MMMM");

    if (!month || !year) return throwError("salary.Month_year_required", StatusCodes.NOT_FOUND);

    const result = await Salary.aggregate([
      {
        $match: {
          company: companyId,
          month,
          year,
          isDeleted: 0,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "guard",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "guards",
                let: { guardId: "$_id" },
                pipeline: [
                  {
                    $match: {
                      $expr: { $eq: ["$user", "$$guardId"] },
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
                    $project: {
                      _id: 1,
                      guardType: 1,
                      joinDate: 1,
                      guardNumber: 1,
                    },
                  },
                  {
                    $unwind: {
                      path: "$guardType",
                      preserveNullAndEmptyArrays: true,
                    },
                  },
                ],
                as: "guardDetails",
              },
            },
            { $unwind: "$guardDetails" },
            {
              $project: {
                name: 1,
                email: 1,
                profileImage: 1,
                guardDetails: 1,
                isDeleted: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: "$guard" },
      ...(search
        ? [
          {
            $match: {
              $or: [
                { "guard.name": regex },
                { "guard.email": regex },
                { "guard.guardDetails.guardNumber": regex },
                { "guard.guardDetails.guardType.title": regex },
              ],
            },
          },
        ]
        : []),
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
            {
              $project: {
                days: 1,
              },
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
        $match: {
          $expr: {
            $or: [
              { $eq: ["$guard.isDeleted", 0] },
              {
                $and: [
                  { $eq: ["$guard.isDeleted", 1] },
                ],
              },
            ],
          },
        },
      },
      {
        $lookup: {
          from: "payrollsettings",
          let: {
            guardId: "$guard._id",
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
        },
      },
      {
        $unwind: { path: "$payrollSetting", preserveNullAndEmptyArrays: true },
      },
      {
        $facet: {
          data: [
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $replaceRoot: {
                newRoot: {
                  $mergeObjects: [
                    "$guard",
                    {
                      salarySetting: "$salarySetting",
                      payrollSetting: "$payrollSetting",
                      paysettingExist: "$paysettingExist",
                      bankDetails: "$bankDetails",
                      payslipReleased: "$isSalaryGiven",
                      month: monthName,
                      bonus: "$bonus",
                      overtimeMinutes: "$overtimeMinutes",
                      salaryData: {
                        overtimeMinutes: "$overtimeMinutes",
                        bonus: "$bonus",
                        bonusNote: { $ifNull: ["$bonusNote", ""] },
                        presentDaysWage: { $ifNull: ["$presentDaysWage", 0] },
                        overtimeAmount: { $ifNull: ["$overtimeAmount", 0] },
                        leaveDeductions: { $ifNull: ["$leaveDeductions", 0] },
                        absentDeductions: { $ifNull: ["$absentDeductions", 0] },
                        penaltyDeductions: "$penaltyDeductions",
                        taxAmount: { $ifNull: ["$taxAmount", 0] },
                        isSalaryGiven: "$isSalaryGiven",
                        isEmailSent: "$isEmailSent",
                        bankDetails: "$bankDetails",
                      },
                    },
                  ],
                },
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
      total: total,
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

// Release bulk salary
const releaseBulkSalary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { guardIds, month, year } = req.body;
    const results: any[] = [];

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

    // 1. Fetch all eligible guards in the company for the selected month/year
    const eligibleGuardsList = await User.find({
      companyId,
      userType: UserType.GUARD,
      $or: [{ deletedAt: null }, { deletedAt: { $gte: selectedMonthStart } }],
    }).lean();

    const eligibleGuards: any[] = [];
    for (const guard of eligibleGuardsList) {
      const guardModel = await Guard.findOne({ user: guard._id }).lean();
      if (guardModel && guardModel.joinDate) {
        const joinDate = new Date(guardModel.joinDate);
        const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;
        if (joinDate <= selectedMonthEnd && !(deletedAt && deletedAt < joinDate)) {
          eligibleGuards.push(guard);
        }
      }
    }

    // 2. Fetch existing Salary records for the eligible guards
    const salaries = await Salary.find({
      guard: { $in: eligibleGuards.map((g) => g._id) },
      company: companyId,
      month,
      year,
      isDeleted: 0,
    }).lean();

    let needsRecalculation = false;

    // Check if number of salary records is less than the eligible guards count
    if (salaries.length < eligibleGuards.length) {
      needsRecalculation = true;
    }

    if (!needsRecalculation) {
      for (const guard of eligibleGuards) {
        const salary = salaries.find((s) => s.guard.toString() === guard._id.toString());
        if (!salary) {
          needsRecalculation = true;
          break;
        }

        // Check if any update flags are true
        if (
          salary.isBonusUpdate ||
          salary.isPenaltyUpdate ||
          salary.isLeaveUpdate ||
          salary.isAttendanceUpdate ||
          salary.isSalaryUpdate
        ) {
          needsRecalculation = true;
          break;
        }

        // Check if guard has a deletedAt date and the salary record's lastUpdatedDate is earlier than deletedAt
        if (guard.deletedAt) {
          const deletedAtDate = new Date(guard.deletedAt);
          const lastUpdated = salary.lastUpdatedDate ? new Date(salary.lastUpdatedDate) : new Date(0);
          if (lastUpdated < deletedAtDate) {
            needsRecalculation = true;
            break;
          }
        }
      }
    }

    if (needsRecalculation) {
      return prepareErrorResponse(
        req,
        res,
        "recalculation_required",
        StatusCodes.BAD_REQUEST
      );
    }

    const guards = await User.find({
      _id: { $in: guardIds },
      userType: UserType.GUARD,
      companyId,
      $or: [{ deletedAt: null }, { deletedAt: { $gt: selectedMonthStart } }],
    }).lean();

    if (guards.length !== guardIds.length) {
      throwError("Invalid GuardId's", StatusCodes.INTERNAL_SERVER_ERROR);
    }

    const validGuards: { guard: any; guardDetails: any }[] = [];

    for (const guard of guards) {
      const guardModel = await Guard.findOne({ user: guard._id }).lean();
      if (!guardModel?.joinDate) continue;

      const joinDate = new Date(guardModel.joinDate);
      const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;
      const guardName = guard.name;

      // Skip if joined after month end or deleted before joining
      if (joinDate > selectedMonthEnd || (deletedAt && deletedAt < joinDate)) continue;

      const pendingLeave = await Leave.findOne({
        userId: guard._id,
        status: LeaveStatus.PENDING,
        isDeleted: 0,
        leaveDate: {
          $elemMatch: {
            date: {
              $gte: selectedMonthStart,
              $lte: selectedMonthEnd,
            },
          },
        },
      });

      if (pendingLeave) {
        results.push({
          guardId: guard._id,
          name: guardName,
          error: req.t("leave.leave_pending_error"),
        });
        continue;
      }

      const pendingManualEntry = await ManualEntryRequest.findOne({
        guardId: guard._id,
        companyId,
        status: ManualEntryRequestStatus.PENDING,
        isDeleted: 0,
        date: {
          $gte: selectedMonthStart,
          $lte: selectedMonthEnd,
        },
      });

      if (pendingManualEntry) {
        results.push({
          guardId: guard._id,
          name: guardName,
          error: req.t("payroll.manual_entry_pending_error"),
        });
        continue;
      }

      const pendingAttendanceApproval = await AttendanceApproval.findOne({
        guardId: guard._id,
        companyId,
        isDeleted: 0,
        actualTime: {
          $gte: selectedMonthStart,
          $lte: selectedMonthEnd,
        },
        companyStatus: AttendanceApprovalStatus.PENDING
      });

      if (pendingAttendanceApproval) {
        results.push({
          guardId: guard._id,
          name: guardName,
          error: req.t("payroll.attendance_approval_pending_error"),
        });
        continue;
      }

      const pendingPenalty = await Penalty.findOne({
        guardId: guard._id,
        companyId,
        status: PenaltyStatus.PENDING,
        // Ignore legacy task-linked Penalty docs (no longer created).
        scheduledTaskId: { $not: { $type: "objectId" } },
        date: {
          $gte: selectedMonthStart,
          $lte: selectedMonthEnd,
        },
      });

      if (pendingPenalty) {
        results.push({
          guardId: guard._id,
          name: guardName,
          error: req.t("payroll.penalty_pending_error"),
        });
        continue;
      }

      const undecidedIncomplete = await findIncompleteGuardTasksForMonth({
        companyId,
        guardIds: [guard._id],
        month,
        year,
        undecidedOnly: true,
      });
      if (undecidedIncomplete.length > 0) {
        results.push({
          guardId: guard._id,
          name: guardName,
          error: req.t("payroll.incomplete_task_penalty_pending_error"),
          incompleteTasks: undecidedIncomplete,
        });
        continue;
      }

      validGuards.push({ guard, guardDetails: guardModel });
    }

    for (const { guard } of validGuards) {
      try {
        const salary = await Salary.findOne({
          guard: guard._id,
          company: companyId,
          month,
          year,
          isDeleted: 0,
        });

        if (salary) {
          if (salary.status === SalaryStatus.RELEASED && salary.isSalaryGiven) {
            results.push({
              guardId: guard._id,
              name: guard.name,
              error: req.t("salary.Already_exists_for_month"),
            });
            continue;
          }

          salary.status = SalaryStatus.RELEASED;
          salary.releasedAt = new Date();
          salary.releasedBy = req?.user?._id;
          salary.isSalaryGiven = true;

          await salary.save();
        }
      } catch (err: any) {
        results.push({ guardId: guard._id, name: guard.name, error: err.message });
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

//Update Salary
const updateSalary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { month, year } = req.body;
    const salaries = await Salary.find({
      company: companyId,
      month,
      year,
      isSalaryGiven: false,
      status: SalaryStatus.PENDING,
    });

    for (const salary of salaries) {
      const attendanceData = await getMonthlyAttendanceSummaryData(
        salary.company.toString(),
        salary.guard.toString(),
        salary.month,
        salary.year
      );

      const payrollSetting = await PayrollSetting.findOne({
        guard: salary.guard,
        company: salary.company,
      });
      const updatedSalary = await updateSalaryRecord(attendanceData, payrollSetting, salary);
      Object.assign(salary, updatedSalary);
      await salary.save();
      await Company.updateOne(
        { company: companyId },
        { salaryUpdateAt: new Date() },
        { upsert: true }
      );
    }
    return prepareSuccessResponse(StatusCodes.OK, req, res, "salary.Salary_update_sucessfully");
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
    const salaries = await Salary.find({
      guard: { $in: guardIds },
      company: companyId,
      month,
      year,
    });
    for (const salary of salaries) {
      const guardId = salary.guard;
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
      result.salaryInWord = toWords(Math.floor(result?.payrollSummary?.netSalary || 0));
      const logoPath = result?.company?.companyDetails?.logo
        ? path.join(__dirname, `../../../uploads/${result?.company?.companyDetails?.logo}`)
        : null;
      result.cmpLogo =
        logoPath && fs.existsSync(logoPath)
          ? `data:image/svg+xml;base64,${fs.readFileSync(logoPath).toString("base64")}`
          : null;

      preparePayslipPdfI18n(req, result, month, year);

      const filePath = path.join(__dirname, "../../views/salary.ejs");
      const template = fs.readFileSync(filePath, "utf-8");
      const html = ejs.render(template, result, { filename: filePath });
      const browser = await launchPuppeteerBrowser({ ignoreDefaultArgs: ["--disable-extensions"] });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" },
      });
      await browser.close();

      const newBuffer = Buffer.from(pdfBuffer);

      const filename = `${result.guard?.name}-payslip-${result.salaryMonth}-${result.salaryYear}.pdf`;
      if (!newBuffer || !(newBuffer instanceof Buffer)) {
        throw new Error("Invalid PDF buffer");
      }
      const uploadDir = path.join(__dirname, "../../../uploads/guardSalarySlip");

      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const uploadFilePath = path.join(uploadDir, filename);
      fs.writeFileSync(uploadFilePath, newBuffer);

      // Send email
      await sendPayslip({
        email: result?.guard?.email,
        name: result?.guard?.name,
        month: result?.salaryMonth,
        year: result?.salaryYear,
        from: `"${companyDetails?.companyName || company?.name}" <${company.email}>`,
        to: result?.guard?.email,
        filename: filename,
        uploadFilePath: uploadFilePath,
        salaryId: salary._id.toString(),
      });
    }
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

    for (const { id: guardId, bonus = 0, penaltyDeductions = 0, bonusNote = "" } of guards) {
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

        const roundedBonus = Number(Number(bonus).toFixed(2));
        const roundedPenalty = Number(Number(penaltyDeductions).toFixed(2));
        const note = roundedBonus > 0 ? String(bonusNote).trim() : "";

        // Fetch existing salary or initialize
        const existingSalary = await Salary.findOne({
          guard: guardId,
          company: companyId,
          month,
          year,
          isDeleted: 0,
        });

        if (existingSalary) {
          const { status, isSalaryGiven } = existingSalary;

          if (status === SalaryStatus.RELEASED || isSalaryGiven) {
            results.push({
              guardId,
              name: guardName,
              error: req.t("salary.Salary_already_released"),
            });
            continue;
          }

          existingSalary.bonus = roundedBonus;
          existingSalary.bonusNote = note;
          existingSalary.penaltyDeductions = roundedPenalty;
          existingSalary.finalSalary = computeMonthlyNetPay({
            presentDaysWage: existingSalary.presentDaysWage,
            overtimeAmount: existingSalary.overtimeAmount,
            bonus: roundedBonus,
            leaveDeductions: existingSalary.leaveDeductions,
            absentDeductions: existingSalary.absentDeductions,
            penaltyDeductions: roundedPenalty,
            taxAmount: existingSalary.taxAmount,
          });
          existingSalary.isBonusUpdate = false;
          existingSalary.isPenaltyUpdate = false;
          await existingSalary.save();
        } else {
          await Salary.create({
            guard: guardId,
            company: companyId,
            month,
            year,
            bonus: roundedBonus,
            bonusNote: note,
            penaltyDeductions: roundedPenalty,
            finalSalary: computeMonthlyNetPay({
              bonus: roundedBonus,
              penaltyDeductions: roundedPenalty,
            }),
            isBonusUpdate: false,
            isPenaltyUpdate: false,
            status: SalaryStatus.PENDING,
            isSalaryGiven: false,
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

// Download salar slip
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
    const [guard, guardDetails, company, companyDetails, payrollSetting] = await Promise.all([
      findUserByCompany(guardId, companyId, UserType.GUARD),
      Guard.findOne({ user: guardId }).populate("guardType", "title"),
      User.findOne({ _id: companyId, userType: UserType.COMPANY, isDeleted: 0 }),
      Company.findOne({ company: companyId, isDeleted: 0 }),
      PayrollSetting.findOne({ guard: guardId, company: companyId }),
    ]);

    const result = formatSalaryResponse(
      salary,
      guard,
      guardDetails,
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
    result.notes = "";
    result.salaryInWord = toWords(Math.floor(result?.payrollSummary?.netSalary || 0));
    const logoPath = result?.company?.companyDetails?.logo
      ? result?.company?.companyDetails?.logo
      : null;

    result.cmpLogo =
      logoPath
        ? `${ENV.AWS_BASE_URL}/${logoPath}`
        : null;

    preparePayslipPdfI18n(req, result, month, year);

    const filePath = path.join(__dirname, "../../views/salary.ejs");
    const template = fs.readFileSync(filePath, "utf-8");
    const html = ejs.render(template, result, { filename: filePath });
    const browser = await launchPuppeteerBrowser({ ignoreDefaultArgs: ["--disable-extensions"] });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" },
    });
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

// Monthly status
const getPayrollMonthlyStatus = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const year = parseInt(req.query.year as string);
    if (!year) return throwError("salary.Year_required", StatusCodes.BAD_REQUEST);

    // Get all guards once
    const guards = await User.aggregate([
      {
        $match: {
          companyId,
          userType: UserType.GUARD,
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
      { $unwind: { path: "$guardDetails", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "compnaysettings",
          pipeline: [
            {
              $match: {
                companyId: companyId,
                type: SettingType.ADTTENDANCEDAY,
                isDeleted: 0,
              },
            },
            { $limit: 1 },
          ],
          as: "salarySetting",
        },
      },
      { $unwind: { path: "$salarySetting", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          joinDate: "$guardDetails.joinDate",
          deletedAt: 1,
        },
      },
    ]);

    const result: any[] = [];

    // Prepare months
    const months = Array.from({ length: 12 }, (_, i) => {
      const start = moment().year(year).month(i).startOf("month").toDate();
      const end = moment().year(year).month(i).endOf("month").toDate();
      return { month: i + 1, start, end };
    });

    // Prepare salary map (guardId+month) -> salary
    const allEligibleGuardIds = guards.map((g) => g._id);
    const salaries = await Salary.find({
      guard: { $in: allEligibleGuardIds },
      company: companyId,
      year,
      isDeleted: 0,
    }).lean();

    const salaryMap = new Map();
    for (const s of salaries) {
      salaryMap.set(`${s.guard}_${s.month}`, s);
    }

    // Process all months in memory
    for (const { month, start: monthStart, end: monthEnd } of months) {
      const eligibleGuards = guards.filter((g) => {
        const joinDate = g.joinDate ? new Date(g.joinDate) : null;
        const deletedAt = g.deletedAt ? new Date(g.deletedAt) : null;
        if (!joinDate || joinDate > monthEnd) return false;
        if (deletedAt && deletedAt < joinDate) return false;
        return true;
      });

      const eligibleGuardIds = eligibleGuards.map((g) => g._id);
      if (eligibleGuardIds.length === 0) {
        result.push({
          month,
          year,
          totalGuards: 0,
          paid: 0,
          status: "NO_EMPLOYEES",
        });
        continue;
      }

      let paidCount = 0;
      for (const guardId of eligibleGuardIds) {
        const salaryDoc = salaryMap.get(`${guardId}_${month}`);
        if (salaryDoc?.isSalaryGiven) paidCount++;
      }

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

// Update salary for leave
const updateSalaryForLeave = async (leave: any) => {
  try {
    const leaveDate = moment(leave.leaveDate[0].date);
    const leaveMonth = leaveDate.month() + 1;
    const leaveYear = leaveDate.year();

    const currentMonth = moment().month() + 1;
    const currentYear = moment().year();

    // Don't update if leave is in current month
    if (leaveMonth === currentMonth && leaveYear === currentYear) {
      return;
    }

    const salaryDoc = await Salary.findOne({
      guard: leave.userId,
      month: leaveMonth,
      year: leaveYear,
      isDeleted: 0,
    });
    console.log("Salary doc for leave update:", salaryDoc);

    if (salaryDoc && !salaryDoc?.isSalaryGiven) {
      const attendanceData = await getMonthlyAttendanceSummaryData(
        salaryDoc.company.toString(),
        salaryDoc.guard.toString(),
        salaryDoc.month,
        salaryDoc.year
      );

      const payrollSetting = await PayrollSetting.findOne({
        guard: salaryDoc.guard,
        company: salaryDoc.company,
      });

      const updatedSalary = await updateSalaryRecord(attendanceData, payrollSetting, salaryDoc);

      Object.assign(salaryDoc, updatedSalary);
      await salaryDoc.save();
    }
  } catch (error: any) {
    console.error("Error updating salary for leave:", error);
    return throwError(error.message, StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

// Update salary for Attendance
const updateSalaryForAttendance = async (attendance: any) => {
  try {
    if (!isAttendanceSessionCountable(attendance)) {
      return;
    }

    const attendanceDate = moment(attendance.checkIn);
    const attendanceMonth = attendanceDate.month() + 1;
    const attendanceYear = attendanceDate.year();

    const currentMonth = moment().month() + 1;
    const currentYear = moment().year();

    await markSalaryAttendanceUpdateForAttendance(attendance.userId, attendance.checkIn);

    // Current month: flag only — full recalculation runs at payroll release.
    if (attendanceMonth === currentMonth && attendanceYear === currentYear) {
      return;
    }

    const salaryDoc = await Salary.findOne({
      guard: attendance.userId,
      month: attendanceMonth,
      year: attendanceYear,
      isDeleted: 0,
    });

    if (!salaryDoc?.isSalaryGiven) {
      const attendanceData = await getMonthlyAttendanceSummaryData(
        salaryDoc.company.toString(),
        salaryDoc.guard.toString(),
        salaryDoc.month,
        salaryDoc.year
      );

      const payrollSetting = await PayrollSetting.findOne({
        guard: salaryDoc.guard,
        company: salaryDoc.company,
      });

      const updatedSalary = await updateSalaryRecord(attendanceData, payrollSetting, salaryDoc);

      Object.assign(salaryDoc, updatedSalary);
      await salaryDoc.save();
    }
  } catch (error: any) {
    return throwError(error.message, StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

// Update salary on update payroll setting
const updateSalaryOnUpdatePayrollSetting = async (payrollSetting: any) => {
  try {
    const currentMonth = moment().month() + 1;
    const currentYear = moment().year();

    const remainSalaries = await Salary.find({
      guard: payrollSetting.guard,
      isSalaryGiven: false,
      status: SalaryStatus.PENDING,
      $or: [{ month: { $ne: currentMonth } }, { year: { $ne: currentYear } }],
    });

    for (let salary of remainSalaries) {
      const attendanceData = await getMonthlyAttendanceSummaryData(
        salary.company.toString(),
        salary.guard.toString(),
        salary.month,
        salary.year
      );
      if (!attendanceData) continue;

      const updatedSalary = await updateSalaryRecord(attendanceData, payrollSetting, salary);

      Object.assign(salary, updatedSalary);
      await salary.save();
    }
  } catch (error: any) {
    return throwError(error.message, StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

// New function for salary calculation for specific guards and company
const calculateSalaryForGuards = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    let guardIdsRaw = req.body.guardIds || req.body.gaurdIds;
    const month = parseInt(req.body.month as string);
    const year = parseInt(req.body.year as string);

    if (!companyId) {
      return throwError("company.Company_not_found", StatusCodes.BAD_REQUEST);
    }
    if (!month || !year || month < 1 || month > 12) {
      return throwError("salary.Invalid_month_or_year", StatusCodes.BAD_REQUEST);
    }

    const selectedMonthStart = moment()
      .year(year)
      .month(month - 1)
      .startOf("month")
      .toDate();
    const selectedMonthEnd = moment()
      .year(year)
      .month(month - 1)
      .endOf("month")
      .toDate();
    const totalDaysInMonth = moment()
      .year(year)
      .month(month - 1)
      .daysInMonth();

    if (!guardIdsRaw || !Array.isArray(guardIdsRaw)) {
      const companyGuards = await User.find({
        companyId: new Types.ObjectId(companyId),
        userType: UserType.GUARD,
        $or: [{ isDeleted: 0 }, { isDeleted: 1, deletedAt: { $gte: selectedMonthStart } }],
      }).select("_id").lean();
      guardIdsRaw = companyGuards.map((g) => g._id);
    }

    // Fetch active or deleted guards belonging to the company
    const guards = await User.find({
      _id: { $in: guardIdsRaw },
      companyId: new Types.ObjectId(companyId),
      userType: UserType.GUARD,
      $or: [{ isDeleted: 0 }, { isDeleted: 1, deletedAt: { $gte: selectedMonthStart } }],
    }).lean();

    const results: any[] = [];

    for (const guard of guards) {
      try {
        // Look up existing salary record early
        let salaryRecord = await Salary.findOne({
          guard: guard._id,
          company: new Types.ObjectId(companyId),
          month,
          year,
          isDeleted: 0,
        });

        if (salaryRecord && salaryRecord.status === SalaryStatus.RELEASED) {
          results.push({
            guardId: guard._id,
            status: "SKIPPED",
            message: req.t("payroll.salary_already_released"),
          });
          continue;
        }

        const guardModel = await Guard.findOne({ user: guard._id }).lean();
        if (!guardModel || !guardModel.joinDate) {
          results.push({
            guardId: guard._id,
            status: "FAILED",
            message: req.t("payroll.guard_details_or_joindate_not_found"),
          });
          continue;
        }

        const joinDate = new Date(guardModel.joinDate);
        if (joinDate > selectedMonthEnd) {
          // Do not calculate salary for any guard whose joining date is in the future relative to this month
          results.push({
            guardId: guard._id,
            status: "SKIPPED",
            message: req.t("payroll.joining_date_in_future"),
          });
          continue;
        }

        const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;
        if (deletedAt && deletedAt < selectedMonthStart) {
          results.push({
            guardId: guard._id,
            status: "SKIPPED",
            message: req.t("payroll.joining_date_in_future"),
          });
          continue;
        }
        if (deletedAt && deletedAt < joinDate) {
          results.push({
            guardId: guard._id,
            status: "SKIPPED",
            message: req.t("payroll.joining_date_in_future"),
          });
          continue;
        }

        let calculateFromDate = selectedMonthStart;
        if (joinDate > selectedMonthStart) {
          calculateFromDate = joinDate;
        }

        let calculateToDate = selectedMonthEnd;
        if (deletedAt && deletedAt < selectedMonthEnd) {
          calculateToDate = deletedAt;
        }

        const startDay = moment(calculateFromDate).startOf("day");
        const endDay = moment(calculateToDate).startOf("day");
        let activeDays = endDay.diff(startDay, "days") + 1;
        if (activeDays < 0) {
          activeDays = 0;
        }

        // Fetch payroll settings selection logic
        const currentSetting = await PayrollSetting.findOne({
          guard: guard._id,
          company: new Types.ObjectId(companyId),
        }).lean();

        if (!currentSetting) {
          results.push({
            guardId: guard._id,
            status: "FAILED",
            message: req.t("payroll.payroll_settings_not_found"),
          });
          continue;
        }

        let settingToUse: any = null;
        const effectedDate = currentSetting.effectedDate ? new Date(currentSetting.effectedDate) : new Date(0);

        if (effectedDate > selectedMonthEnd) {
          // Case 1: Effective Date is in the Future
          const historyRecord = await PayrollHistory.findOne({
            guard: guard._id,
            company: new Types.ObjectId(companyId),
            effectedDate: { $lte: selectedMonthEnd },
          })
            .sort({ effectedDate: -1, _id: -1 })
            .lean();

          if (historyRecord) {
            settingToUse = historyRecord;
          } else {
            settingToUse = currentSetting;
          }
        } else {
          // Case 2: Effective Date is Current Month or Past Month
          settingToUse = currentSetting;
        }

        // Attendance Deduction Calculation Logic
        const dailyAttendances = await DailyAttendance.find({
          guardId: guard._id,
          companyId: new Types.ObjectId(companyId),
          date: { $gte: calculateFromDate, $lte: calculateToDate },
          isDeleted: 0,
        }).lean();

        let leaveDeductDays = 0;
        let absentDeductDays = 0;

        for (const att of dailyAttendances) {
          let processed = false;

          // Priority 1: Leave Application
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

          // Priority 2: Manual Entry Action
          if (!processed && att.hasManualEntryAction) {
            if (att.manualEntryActionType === ManualEntryActionType.PENALTY_DEDUCTION) {
              processed = true;
            } else if (att.manualEntryActionType === ManualEntryActionType.DELETE_ATTENDANCE) {
              // No salary deduction. Continue to Priority 3.
            } else if (att.manualEntryActionType === ManualEntryActionType.HALF_DAY) {
              absentDeductDays += 0.5;
              processed = true;
            } else if (att.manualEntryActionType === ManualEntryActionType.ABSENT) {
              absentDeductDays += 1.0;
              processed = true;
            }
          }

          // Priority 3: Approval Rejection Action
          if (!processed && att.hasApprovalRejection) {
            if (att.approvalRejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
              processed = true;
            } else if (att.approvalRejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
              absentDeductDays += 1.0;
              processed = true;
            } else if (att.approvalRejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
              leaveDeductDays += 0.5;
              processed = true;
            }
          }
        }
        console.log(settingToUse);

        // Salary Calculation Formula
        const netWage = settingToUse.netWage || 0;
        const perDayWage = netWage / totalDaysInMonth;

        // Prorated net wage based on active days in the month (if joined mid-month)
        const baseNetWage = perDayWage * activeDays;
        const leaveDeduction = perDayWage * leaveDeductDays;
        const absentDeduction = perDayWage * absentDeductDays;

        // Reuse early fetched salary record

        const bonus = salaryRecord?.bonus || 0;
        const bonusNote = salaryRecord?.bonusNote || "";
        const penaltyDeductions = salaryRecord?.penaltyDeductions || 0;

        const finalSalary = computeMonthlyNetPay({
          presentDaysWage: baseNetWage,
          overtimeAmount: 0,
          bonus,
          leaveDeductions: leaveDeduction,
          absentDeductions: absentDeduction,
          penaltyDeductions,
          taxAmount: salaryRecord?.taxAmount || 0,
        });

        const salaryFields = {
          guard: guard._id,
          company: new Types.ObjectId(companyId),
          month,
          year,
          basicWage: settingToUse.basicWage || 0,
          grossWage: settingToUse.grossWage || 0,
          netWage: settingToUse.netWage || 0,
          totalWorkingDays: totalDaysInMonth,
          totalAttendanceDays: activeDays,
          totalPresentDays: 0,
          totalHolidays: 0,
          totalGrossMinutes: 0,
          totalEffectiveMinutes: 0,
          perDayWage: perDayWage,
          presentDaysWage: baseNetWage,
          hourlyWage: 0,
          overTimeWage: 1,
          overtimeMinutes: 0,
          overtimeAmount: 0,
          leaveDeductions: leaveDeduction,
          absentDeductions: absentDeduction,
          penaltyDeductions: penaltyDeductions,
          bankDetails: settingToUse.bankDetails || {},
          bonus: bonus,
          bonusNote,
          taxAmount: salaryRecord?.taxAmount || 0,
          finalSalary,
          status: salaryRecord?.status ?? SalaryStatus.PENDING,
          isSalaryGiven: salaryRecord?.isSalaryGiven ?? false,
          isEmailSent: salaryRecord?.isEmailSent ?? false,
          isUpdateOnce: false,
          isBonusUpdate: false,
          isPenaltyUpdate: false,
          isLeaveUpdate: false,
          isAttendanceUpdate: false,
          isSalaryUpdate: false,
          lastUpdatedDate: new Date(),
          isDeleted: 0,
        };

        if (salaryRecord) {
          Object.assign(salaryRecord, salaryFields);
          await salaryRecord.save();
          results.push({
            guardId: guard._id,
            status: "UPDATED",
            finalSalary: salaryRecord.finalSalary,
          });
        } else {
          salaryRecord = new Salary(salaryFields);
          await salaryRecord.save();
          results.push({
            guardId: guard._id,
            status: "CREATED",
            finalSalary: salaryRecord.finalSalary,
          });
        }
      } catch (err: any) {
        results.push({
          guardId: guard._id,
          status: "FAILED",
          message: err.message || "Internal error during guard processing",
        });
      }
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.salary_calculation_completed",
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

const getIncompleteTasksForSalaryRelease = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = Number(req.query.month);
    const year = Number(req.query.year);
    const guardIdsRaw = req.query.guardIds;
    const guardIds = Array.isArray(guardIdsRaw)
      ? guardIdsRaw.map(String)
      : String(guardIdsRaw || "")
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean);

    if (!month || !year || guardIds.length === 0) {
      return prepareErrorResponse(req, res, "validation.required", StatusCodes.BAD_REQUEST);
    }

    const tasks = await findIncompleteGuardTasksForMonth({
      companyId,
      guardIds,
      month,
      year,
      undecidedOnly: true,
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "penalty.incomplete_tasks_retrieved",
      tasks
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

const decideIncompleteTaskPenalties = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const loggedInUser = req.user as UserPayload;
    const { month, year, decisions } = req.body;
    const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));
    const results: any[] = [];

    for (const decision of decisions || []) {
      const scheduledTaskId = decision.scheduledTaskId;
      try {
        const scheduledTask: any = await ScheduledTask.findOne({
          _id: scheduledTaskId,
          isDeleted: 0,
          userType: UserType.GUARD,
        });
        if (!scheduledTask) {
          results.push({
            scheduledTaskId,
            error: req.t("task.Scheduled_Task_Not_found"),
          });
          continue;
        }

        const guardId = String(scheduledTask.guardId);
        const undecidedForGuard = await findIncompleteGuardTasksForMonth({
          companyId,
          guardIds: [guardId],
          month,
          year,
          undecidedOnly: false,
        });
        const target = undecidedForGuard.find(
          (row) => String(row._id) === String(scheduledTaskId)
        );
        if (!target) {
          results.push({
            scheduledTaskId,
            error: req.t("penalty.task_not_incomplete"),
          });
          continue;
        }

        if (!decision.applyPenalty) {
          await assertCanApplyIncompleteTaskPenalty({
            scheduledTask,
            companyId,
            timezone: companyTimezone,
          });
          await markScheduledTaskPenaltyWaived({
            scheduledTaskId: String(scheduledTask._id),
            decidedBy: String(loggedInUser._id),
          });
          results.push({ scheduledTaskId, waived: true });
          continue;
        }

        const amount = Number(decision.penaltyAmount);
        try {
          const applied = await applyIncompleteTaskPenaltyOnTask({
            scheduledTask,
            companyId,
            decidedBy: String(loggedInUser._id),
            amount,
            comments: String(decision.comments || "").trim(),
            timezone: companyTimezone,
            month,
            year,
          });
          results.push({
            scheduledTaskId,
            applied: true,
            amount: applied.amount,
            storedOnTask: true,
          });
        } catch (err: any) {
          results.push({
            scheduledTaskId,
            error: req.t(err?.message) || err?.message || "error.internal_server_error",
          });
        }
      } catch (err: any) {
        results.push({
          scheduledTaskId,
          error: req.t(err?.message) || err?.message || "error.internal_server_error",
        });
      }
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "penalty.incomplete_decisions_saved",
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
  getPayrollDashboardSummary,
  getMonthlyAttendanceSummary,
  getMonthlyAttendanceSummaryInBulk,
  getPayrollGuardList,
  updateSalary,
  releaseBulkSalary,
  sendPayslipEmail,
  updateOvertimeAndBonus,
  getSalaryList,
  downloadSalaryslip,
  getPayrollMonthlyStatus,
  updateSalaryForLeave,
  updateSalaryForAttendance,
  updateSalaryOnUpdatePayrollSetting,
  calculateSalaryForGuards,
  getIncompleteTasksForSalaryRelease,
  decideIncompleteTaskPenalties,
};
