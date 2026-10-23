import { Request, Response } from "express";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { PayrollHistory } from "../../models/payrollHistoryModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import {
  hasPayrollChanged,
  createPayrollHistoryEntry,
} from "../../utils/helper/payrollHistoryHelper";
import { getCompanyId } from "../../utils/helper/userHelper";
import { SettingType, UserType } from "../../utils/enum";
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType } from "../../models/documentModel";
import { Salary } from "../../models/salaryModel";
import newPayrollController from "./newPayrollController";
import moment from "moment";
import { getPayrollMinDateLimit } from "../../utils/validations/payroll/payrollSettingValidator";
import { User } from "../../models/userModel";
import { UserPayload } from "../../utils/interface/user";
import {
  findPayrollSubjectUser,
  PAYROLL_SUBJECT_USER_TYPES,
  payrollProfileCoalesceStages,
} from "../../utils/helper/payrollEmployeeHelper";

// Create payroll setting
async function createPayrollSetting(req: Request, res: Response) {
  try {
    const companyIdFromUser: any = await getCompanyId(req);
    const { guardId, attachments } = req.body;

    const guard = await findPayrollSubjectUser(guardId, companyIdFromUser, { activeOnly: true });
    if (!guard) throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

    // Check if payroll setting already exists for this guard
    const existingPayrollSetting = await PayrollSetting.findOne({
      assigneeId: guardId,
      company: companyIdFromUser,
    });

    if (existingPayrollSetting) {
      return throwError("payroll.Payroll_setting_already_exists", StatusCodes.CONFLICT);
    }

    // Create documents if attachments array exists
    const documentIds =
      attachments?.length > 0
        ? await uploadHelper.createDocuments(attachments, guardId, UserDocumentType.PAYROLL)
        : [];

    let effectedDate = new Date();
    if (req.body.effectedDate && typeof req.body.effectedDate === "string") {
      const [year, month] = req.body.effectedDate.split("-").map(Number);
      effectedDate = new Date(Date.UTC(year, month - 1, 1));
    }

    const payrollSetting = new PayrollSetting({
      ...req.body,
      effectedDate,
      bankDetails: {
        accountNumber: req.body.accountNumber,
        accountHolderName: req.body.accountHolderName,
        bankName: req.body.bankName,
        swiftCode: req.body.swiftCode,
      },
      assigneeId: guardId,
      company: companyIdFromUser,
    });
    await payrollSetting.save();

    return await prepareSuccessResponse(
      StatusCodes.CREATED,
      req,
      res,
      "payroll.Payroll_setting_created"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get all payroll settings
async function getAllPayrollSettings(req: Request, res: Response) {
  try {
    const companyIdFromUser = await getCompanyId(req);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const assigneeUserTypeRaw = req.query.assigneeUserType as string;
    let subjectUserTypes: UserType[] = PAYROLL_SUBJECT_USER_TYPES;
    if (
      assigneeUserTypeRaw !== undefined &&
      assigneeUserTypeRaw !== null &&
      String(assigneeUserTypeRaw).trim() !== "" &&
      !isNaN(parseInt(String(assigneeUserTypeRaw), 10))
    ) {
      const assigneeUserType = parseInt(String(assigneeUserTypeRaw), 10);
      if (assigneeUserType === UserType.SITE_SUPERVISOR) {
        subjectUserTypes = [UserType.SITE_SUPERVISOR];
      } else if (assigneeUserType === UserType.GUARD) {
        subjectUserTypes = [UserType.GUARD];
      }
    }

    const matchStage: any = {
      company: companyIdFromUser,
    };

    if (search) {
      const searchRegex = { $regex: search, $options: "i" };
      matchStage["$or"] = [
        { "bankDetails.accountHolderName": searchRegex },
        { "bankDetails.bankName": searchRegex },
        { "bankDetails.accountNumber": searchRegex },
        { "guardDetails.name": searchRegex },
        { "guardDetails.email": searchRegex },
        { "guardDetails.mobile": searchRegex },
      ];
    }

    const pipeline: any[] = [
      // Legacy payrollsettings used `guard`; newer docs use `assigneeId`.
      {
        $addFields: {
          assigneeId: { $ifNull: ["$assigneeId", "$guard"] },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "assigneeId",
          foreignField: "_id",
          as: "guardDetails",
        },
      },
      {
        $unwind: {
          path: "$guardDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      ...payrollProfileCoalesceStages({ userIdField: "$assigneeId", as: "guardExtraDetails" }),
      {
        $addFields: {
          joinDate: "$guardExtraDetails.joinDate",
          employeeUserType: "$guardDetails.userType",
        },
      },
      {
        $match: {
          ...matchStage,
          "guardDetails.userType": { $in: subjectUserTypes },
        },
      },
      {
        $lookup: {
          from: "salaries",
          let: {
            guardId: "$assigneeId",
            joinDate: "$joinDate",
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$assigneeId", "$$guardId"],
                },
              },
            },
            {
              $project: {
                year: 1,
                month: 1,
                isSalaryGiven: 1,
              },
            },
          ],
          as: "monthlySalaries",
        },
      },
      {
        $lookup: {
          from: "compnaysettings",
          let: {},
          pipeline: [
            {
              $match: {
                companyId: companyIdFromUser,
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
                $and: [{ $ne: ["$guardDetails.deletedAt", null] }, { $ne: ["$joinDate", null] }],
              },
              {
                $cond: [
                  {
                    $and: [
                      { $eq: [{ $month: "$guardDetails.deletedAt" }, { $month: "$joinDate" }] },
                      { $eq: [{ $year: "$guardDetails.deletedAt" }, { $year: "$joinDate" }] },
                    ],
                  },
                  {
                    $max: [
                      1,
                      {
                        $ceil: {
                          $divide: [
                            { $subtract: ["$guardDetails.deletedAt", "$joinDate"] },
                            1000 * 60 * 60 * 24,
                          ],
                        },
                      },
                    ],
                  },
                  { $dayOfMonth: "$guardDetails.deletedAt" },
                ],
              },
              null,
            ],
          },
        },
      },
      // Replace the $addFields for expectedMonths with this safe version:
      {
        $addFields: {
          expectedMonths: {
            $cond: [
              // ✅ Guard: if joinDate is null, skip the whole range calculation
              { $eq: ["$joinDate", null] },
              [],
              {
                $let: {
                  vars: {
                    monthsArray: {
                      $map: {
                        input: {
                          $range: [
                            {
                              $add: [
                                { $multiply: [{ $year: { $ifNull: ["$joinDate", new Date()] } }, 12] },
                                { $month: { $ifNull: ["$joinDate", new Date()] } },
                              ],
                            },
                            {
                              $let: {
                                vars: {
                                  endDate: {
                                    $cond: [
                                      {
                                        $and: [
                                          { $ifNull: ["$guardDetails.deletedAt", false] },
                                          {
                                            $lt: [
                                              "$guardDetails.deletedAt",
                                              { $ifNull: ["$joinDate", new Date()] },
                                            ],
                                          },
                                        ],
                                      },
                                      { $ifNull: ["$joinDate", new Date()] },
                                      { $ifNull: ["$guardDetails.deletedAt", "$$NOW"] },
                                    ],
                                  },
                                },
                                in: {
                                  $add: [
                                    { $multiply: [{ $year: "$$endDate" }, 12] },
                                    { $month: "$$endDate" },
                                    1,
                                  ],
                                },
                              },
                            },
                          ],
                        },
                        as: "m",
                        in: {
                          year: { $floor: { $divide: ["$$m", 12] } },
                          month: {
                            $let: {
                              vars: { mod: { $mod: ["$$m", 12] } },
                              in: { $cond: [{ $eq: ["$$mod", 0] }, 12, "$$mod"] },
                            },
                          },
                        },
                      },
                    },
                  },
                  in: "$$monthsArray",
                },
              },
            ],
          },
        },
      },
      {
        $addFields: {
          isReleasedAllMonthSalary: {
            $eq: [
              { $size: "$expectedMonths" },
              {
                $size: {
                  $filter: {
                    input: "$expectedMonths",
                    as: "expected",
                    cond: {
                      $gt: [
                        {
                          $size: {
                            $filter: {
                              input: "$monthlySalaries",
                              as: "actual",
                              cond: {
                                $and: [
                                  { $eq: ["$$actual.year", "$$expected.year"] },
                                  { $eq: ["$$actual.month", "$$expected.month"] },
                                  { $eq: ["$$actual.isSalaryGiven", true] },
                                ],
                              },
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                },
              },
            ],
          },
        },
      },
      {
        $addFields: {
          hasValidWorkPeriod: {
            $cond: [
              { $eq: ["$guardDetails.isDeleted", 0] },
              true,
              {
                $gt: ["$guardDetails.deletedAt", "$joinDate"],
              },
            ],
          },
        },
      },

      // Lookup documents associated with the user
      {
        $lookup: {
          from: "documents",
          localField: "assigneeId",
          foreignField: "user",
          as: "attachments",
          pipeline: [
            {
              $match: {
                type: UserDocumentType.PAYROLL,
                isDeleted: 0,
              },
            },
            {
              $project: {
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
        },
      },

      {
        $facet: {
          data: [
            { $sort: { "guardDetails.deletedAt": 1, createdAt: -1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $project: {
                assigneeId: 1,
                guard: "$assigneeId",
                isReleasedAllMonthSalary: 1,
                expectedMonths: 1,
                deletedDayOfMonth: 1,
                monthlySalaries: 1,
                hasValidWorkPeriod: 1,
                employeeUserType: 1,
                "guardDetails.name": 1,
                "guardDetails.email": 1,
                "guardDetails.profileImage": 1,
                "guardDetails.isDeleted": 1,
                "guardDetails.deletedAt": 1,
                "guardDetails.userType": 1,
                "guardDetails._id": 1,
                salarySetting: 1,
                joinDate: 1,
                basicWage: 1,
                grossWage: 1,
                netWage: 1,
                effectedDate: {
                  $dateToString: { format: "%Y-%m", date: "$effectedDate" },
                },
                taxDeductions: 1,
                taxDeductionsType: 1,
                pfContribution: 1,
                pfContributionType: 1,
                bankDetails: 1,
                notes: 1,
                attachments: 1,
                createdAt: 1,
                updatedAt: 1,
              },
            },
          ],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await PayrollSetting.aggregate(pipeline);
    const payrollSettings = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, payrollSettings, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get payroll setting by ID
async function getPayrollSettingById(req: Request, res: Response) {
  try {
    const companyIdFromUser = await getCompanyId(req);
    const payrollSettingId = req.query.payrollSettingId as string;

    if (!payrollSettingId || !mongoose.Types.ObjectId.isValid(payrollSettingId)) {
      return throwError("payroll.Invalid_payroll_setting_id", StatusCodes.BAD_REQUEST);
    }

    const [payrollSetting] = await PayrollSetting.aggregate([
      {
        $match: {
          _id: new mongoose.Types.ObjectId(payrollSettingId),
          company: companyIdFromUser,
        },
      },
      {
        $addFields: {
          assigneeId: { $ifNull: ["$assigneeId", "$guard"] },
        },
      },
      {
        $lookup: {
          from: "documents",
          localField: "assigneeId",
          foreignField: "user",
          as: "attachments",
          pipeline: [
            {
              $match: {
                type: UserDocumentType.PAYROLL,
                isDeleted: 0,
              },
            },
            {
              $project: {
                name: 1,
                fileUrl: 1,
                fileType: 1,
                fileSize: 1,
                thumbnail: 1,
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "assigneeId",
          foreignField: "_id",
          as: "guardDetails",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                userType: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: "$guardDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
    ]);

    if (!payrollSetting) {
      return throwError("payroll.Payroll_setting_not_found", StatusCodes.NOT_FOUND);
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.Payroll_setting_fetched",
      payrollSetting ? payrollSetting : {}
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Update payroll setting
async function updatePayrollSetting(req: Request, res: Response) {
  try {
    const companyIdFromUser = await getCompanyId(req);
    const { payrollSettingId, attachments, removeDocument, ...updateData } = req.body;

    if (updateData.effectedDate && typeof updateData.effectedDate === "string") {
      const [year, month] = updateData.effectedDate.split("-").map(Number);
      updateData.effectedDate = new Date(Date.UTC(year, month - 1, 1));
    }

    const payrollSetting = await PayrollSetting.findOne({
      _id: payrollSettingId,
      company: companyIdFromUser,
    });

    if (!payrollSetting) {
      return throwError("payroll.Payroll_setting_not_found", StatusCodes.NOT_FOUND);
    }
    const bankDetails = {
      accountNumber: updateData?.accountNumber || payrollSetting?.bankDetails?.accountNumber,
      accountHolderName:
        updateData?.accountHolderName || payrollSetting?.bankDetails?.accountHolderName,
      bankName: updateData?.bankName || payrollSetting?.bankDetails?.bankName,
      swiftCode: updateData?.swiftCode || payrollSetting?.bankDetails?.swiftCode,
    };

    // Create documents if guardDocument array exists
    // const newDocs =
    //   attachments?.length > 0
    //     ? await uploadHelper.createDocuments(
    //       attachments,
    //       payrollSetting.assigneeId,
    //       UserDocumentType.PAYROLL
    //     )
    //     : [];

    // Handle document removal if removeDocument array is provided
    // if (
    //   removeDocument &&
    //   Array.isArray(removeDocument) &&
    //   removeDocument.length > 0
    // ) {
    //   await uploadHelper.removeDocuments(
    //     removeDocument,
    //     payrollSetting.assigneeId.toString(),
    //     UserDocumentType.PAYROLL
    //   );
    // }

    // Filter out undefined values
    const filteredUpdateData = Object.fromEntries(
      Object.entries(updateData).filter(([_, v]) => v !== undefined && v !== null && v !== "")
    );

    // Save previous state to history if any field changes
    const changed = hasPayrollChanged(payrollSetting, updateData, bankDetails);
    if (changed) {
      await createPayrollHistoryEntry(payrollSetting);
    }

    if (Object.keys(filteredUpdateData).length || changed) {
      await PayrollSetting.findByIdAndUpdate(payrollSettingId, {
        $set: { ...filteredUpdateData, bankDetails },
      });
    }
    const currentMonth = moment(payrollSetting.effectedDate).month() + 1;
    const currentYear = moment(payrollSetting.effectedDate).year();

    const currentSalary = await Salary.findOne({
      assigneeId: payrollSetting.assigneeId,
      company: payrollSetting.company,
      month: currentMonth,
      year: currentYear,
      isDeleted: 0,
    });
    if (currentSalary) {
      currentSalary.isSalaryUpdate = true;
      await currentSalary.save();
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.Payroll_setting_updated"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete payroll setting
async function deletePayrollSetting(req: Request, res: Response) {
  try {
    const companyIdFromUser = await getCompanyId(req);
    const payrollSettingId = req.query.payrollSettingId as string;

    if (!payrollSettingId || !mongoose.Types.ObjectId.isValid(payrollSettingId)) {
      return throwError("payroll.Invalid_payroll_setting_id", StatusCodes.BAD_REQUEST);
    }

    const payrollSetting = await PayrollSetting.findOne({
      _id: payrollSettingId,
      company: companyIdFromUser,
    });

    if (!payrollSetting) {
      return throwError("payroll.Payroll_setting_not_found", StatusCodes.NOT_FOUND);
    }

    // payrollSetting.isDeleted = 1;
    await payrollSetting.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.Payroll_setting_deleted"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Update bank details for multiple guards
async function updateMultipleBankDetails(req: Request, res: Response) {
  try {
    const companyIdFromUser: any = await getCompanyId(req);
    const { guards, month, year } = req.body;
    const results = [];

    for (const guard of guards) {
      const { guardId, accountNumber, accountHolderName, bankName, swiftCode } = guard;
      try {
        const guardDetails = await findPayrollSubjectUser(guardId, companyIdFromUser);

        if (!guardDetails) {
          results.push({
            guardId,
            name: undefined,
            error: req.t("guard.Guard_not_found"),
          });
          continue;
        }

        let payrollSetting = await PayrollSetting.findOne({
          assigneeId: guardId,
          company: companyIdFromUser,
        });

        if (!payrollSetting) {
          // Create new payroll setting with bank details
          payrollSetting = new PayrollSetting({
            assigneeId: guardId,
            company: companyIdFromUser,
            bankDetails: {
              accountNumber: accountNumber || "",
              accountHolderName: accountHolderName || "",
              bankName: bankName || "",
              swiftCode: swiftCode || "",
            },
            effectedDate: new Date(Date.UTC(year, month - 1, 1)),
          });
          await payrollSetting.save();
          results.push({
            guardId,
            name: guardDetails?.name,
            message: req.t("payroll.Payroll_setting_created_with_bank_details"),
          });
        } else {
          // Update existing payroll setting bank details
          const oldBank: any = payrollSetting.bankDetails || {};
          const newBank = {
            accountNumber: payrollSetting?.bankDetails?.accountNumber || accountNumber,
            accountHolderName: payrollSetting?.bankDetails?.accountHolderName || accountHolderName,
            bankName: payrollSetting?.bankDetails?.bankName || bankName,
            swiftCode: payrollSetting?.bankDetails?.swiftCode || swiftCode,
          };

          const isBankChanged =
            String(newBank.accountNumber || "") !== String(oldBank.accountNumber || "") ||
            String(newBank.accountHolderName || "") !== String(oldBank.accountHolderName || "") ||
            String(newBank.bankName || "") !== String(oldBank.bankName || "") ||
            String(newBank.swiftCode || "") !== String(oldBank.swiftCode || "");

          if (isBankChanged) {
            await createPayrollHistoryEntry(payrollSetting);
          }

          payrollSetting.bankDetails = newBank;
          await payrollSetting.save();
          results.push({
            guardId,
            name: guardDetails?.name,
            message: req.t("payroll.Bank_details_updated"),
          });
        }

        let existingSalary = await Salary.findOne({
          assigneeId: guardId,
          company: companyIdFromUser,
          month,
          year,
          isDeleted: 0,
        });

        // if (!existingSalary) {
        //   existingSalary = new Salary({
        //     assigneeId: guardId,
        //     company: companyIdFromUser,
        //     bankDetails: {
        //       accountNumber: accountNumber || "",
        //       accountHolderName: accountHolderName || "",
        //       bankName: bankName || "",
        //       swiftCode: swiftCode || "",
        //     },
        //   });
        //   await existingSalary.save();
        // } else {
        // Update existing payroll setting bank details
        existingSalary.bankDetails = {
          accountNumber: accountNumber || existingSalary?.bankDetails?.accountNumber,
          accountHolderName: accountHolderName || existingSalary?.bankDetails?.accountHolderName,
          bankName: bankName || existingSalary?.bankDetails?.bankName,
          swiftCode: swiftCode || existingSalary?.bankDetails?.swiftCode,
        };
        await existingSalary.save();
        // }
      } catch (err: any) {
        results.push({ guardId, error: req.t("payroll.Bank_details_not_updated") });
      }
    }
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.Bank_details_updated",
      results
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

async function getPayrollSettingDateLimit(req: Request, res: Response) {
  try {
    const { guardId } = req.params;
    const companyId = await getCompanyId(req);
    const minDate = await getPayrollMinDateLimit(guardId as string, companyId.toString());
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.min_date_fetched",
      { minDate }
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

/**
 * Combined current payroll setting + historical snapshots for an employee,
 * newest first. Current setting is always marked isCurrent.
 */
async function getPayrollSalaryHistory(req: Request, res: Response) {
  try {
    const { userType } = req.user as UserPayload;
    let guardId = (req.query.guardId as string)?.trim();

    if (userType === UserType.GUARD || userType === UserType.SITE_SUPERVISOR) {
      guardId = req.user._id.toString();
    }

    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
      return throwError("validation.guard_id_required", StatusCodes.BAD_REQUEST);
    }

    let companyIdFromUser: any;

    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      const companyQueryId = (req.query.companyId as string)?.trim();
      if (companyQueryId && mongoose.Types.ObjectId.isValid(companyQueryId)) {
        companyIdFromUser = new mongoose.Types.ObjectId(companyQueryId);
      } else {
        const guardUser = await User.findOne({
          _id: guardId,
          userType: { $in: PAYROLL_SUBJECT_USER_TYPES },
        })
          .select("companyId")
          .lean();
        if (!guardUser?.companyId) {
          return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }
        companyIdFromUser = guardUser.companyId;
      }
    } else {
      companyIdFromUser = await getCompanyId(req);
    }

    const guard = await findPayrollSubjectUser(guardId, companyIdFromUser.toString());
    if (!guard) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    const employee = await User.findOne({
      _id: guardId,
      companyId: companyIdFromUser,
    })
      .select("_id name email mobile profileImage")
      .lean();

    if (!employee) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    const currentSetting = await PayrollSetting.findOne({
      assigneeId: new mongoose.Types.ObjectId(guardId),
      company: companyIdFromUser,
    })
      .select(
        "_id basicWage grossWage netWage effectedDate createdAt updatedAt"
      )
      .lean();

    const historyDocs = await PayrollHistory.find({
      assigneeId: new mongoose.Types.ObjectId(guardId),
      company: companyIdFromUser,
    })
      .select(
        "_id payrollSetting basicWage grossWage netWage effectedDate createdAt updatedAt"
      )
      .sort({ effectedDate: -1, createdAt: -1 })
      .lean();

    const mapRecord = (doc: any, isCurrent: boolean) => ({
      _id: doc._id,
      payrollSettingId: isCurrent ? doc._id : doc.payrollSetting,
      basicWage: doc.basicWage ?? 0,
      grossWage: doc.grossWage ?? 0,
      netWage: doc.netWage ?? 0,
      effectedDate: doc.effectedDate ?? null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      isCurrent,
    });

    const allRecords = [
      ...(currentSetting ? [mapRecord(currentSetting, true)] : []),
      ...historyDocs.map((doc) => mapRecord(doc, false)),
    ];

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "payroll.salary_history_fetched",
      {
        employee: {
          _id: employee._id,
          name: employee.name,
          email: employee.email,
          mobile: employee.mobile,
          profileImage: employee.profileImage,
        },
        records: allRecords,
      }
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default {
  createPayrollSetting,
  getAllPayrollSettings,
  getPayrollSettingById,
  updatePayrollSetting,
  deletePayrollSetting,
  updateMultipleBankDetails,
  getPayrollSettingDateLimit,
  getPayrollSalaryHistory,
};
