import { Request, Response } from "express";
import { PayrollSetting } from "../../models/payrollSettingModel";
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
import {
  findUserByCompany,
  findActiveUserByCompany,
  getCompanyId,
} from "../../utils/helper/userHelper";
import { SettingType, UserType } from "../../utils/enum";
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType } from "../../models/documentModel";
import { Salary } from "../../models/salaryModel";
import newPayrollController from "./newPayrollController";
import moment from "moment";
import { getPayrollMinDateLimit } from "../../utils/validations/payroll/payrollSettingValidator";

// Create payroll setting
async function createPayrollSetting(req: Request, res: Response) {
  try {
    const companyIdFromUser: any = await getCompanyId(req);
    const { guardId, attachments } = req.body;

    const guard = await findActiveUserByCompany(guardId, companyIdFromUser, UserType.GUARD);
    if (!guard) throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

    // Check if payroll setting already exists for this guard
    const existingPayrollSetting = await PayrollSetting.findOne({
      guard: guardId,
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
      guard: guardId,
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
      {
        $lookup: {
          from: "users",
          localField: "guard",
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
      {
        $lookup: {
          from: "guards",
          localField: "guard",
          foreignField: "user",
          as: "guardExtraDetails",
        },
      },
      {
        $unwind: {
          path: "$guardExtraDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          joinDate: "$guardExtraDetails.joinDate",
        },
      },
      { $match: matchStage },
      {
        $lookup: {
          from: "salaries",
          let: {
            guardId: "$guard",
            joinDate: "$joinDate",
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$guard", "$$guardId"],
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
                  in: {
                    $let: {
                      vars: {
                        lastMonthObj: {
                          $arrayElemAt: [
                            "$$monthsArray",
                            { $subtract: [{ $size: "$$monthsArray" }, 1] },
                          ],
                        },
                      },
                      in: {
                        $cond: [
                          {
                            $and: [
                              { $eq: ["$guardDetails.isDeleted", 1] },
                              { $ne: ["$deletedDayOfMonth", null] },
                              { $ne: ["$salarySetting.days", null] },
                              { $lt: ["$deletedDayOfMonth", "$salarySetting.days"] },
                              {
                                $eq: [
                                  { $year: "$guardDetails.deletedAt" },
                                  "$$lastMonthObj.year",
                                ],
                              },
                              {
                                $eq: [
                                  { $month: "$guardDetails.deletedAt" },
                                  "$$lastMonthObj.month",
                                ],
                              },
                            ],
                          },
                          {
                            $cond: [
                              { $gt: [{ $size: "$$monthsArray" }, 1] },
                              {
                                $slice: [
                                  "$$monthsArray",
                                  0,
                                  { $subtract: [{ $size: "$$monthsArray" }, 1] },
                                ],
                              },
                              [],
                            ],
                          },
                          "$$monthsArray",
                        ],
                      },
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
                $cond: [
                  {
                    $and: [
                      { $gt: ["$guardDetails.deletedAt", "$joinDate"] },
                      { $ne: ["$deletedDayOfMonth", null] },
                      { $ne: ["$salarySetting.days", null] },
                      {
                        $or: [
                          // Deleted month is not in expectedMonths → it was filtered already (worked < 10 days)
                          {
                            $not: {
                              $in: [
                                {
                                  $map: {
                                    input: ["$guardDetails.deletedAt"],
                                    as: "del",
                                    in: {
                                      year: { $year: "$$del" },
                                      month: { $month: "$$del" },
                                    },
                                  },
                                },
                                "$expectedMonths",
                              ],
                            },
                          },
                          // OR deleted month is included in expectedMonths and worked enough
                          {
                            $gte: ["$deletedDayOfMonth", "$salarySetting.days"],
                          },
                        ],
                      },
                    ],
                  },
                  true,
                  false,
                ],
              },
            ],
          },
        },
      },

      // Lookup documents associated with the user
      {
        $lookup: {
          from: "documents",
          localField: "guard",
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
                guard: 1,
                isReleasedAllMonthSalary: 1,
                expectedMonths: 1,
                deletedDayOfMonth: 1,
                monthlySalaries: 1,
                hasValidWorkPeriod: 1,
                "guardDetails.name": 1,
                "guardDetails.email": 1,
                "guardDetails.profileImage": 1,
                "guardDetails.isDeleted": 1,
                "guardDetails.deletedAt": 1,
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
        $lookup: {
          from: "documents",
          localField: "guard",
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
          localField: "guard",
          foreignField: "_id",
          as: "guardDetails",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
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
    //       payrollSetting.guard,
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
    //     payrollSetting.guard.toString(),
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
      guard: payrollSetting.guard,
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
        const guardDetails = await findUserByCompany(guardId, companyIdFromUser, UserType.GUARD);

        if (!guardDetails) {
          results.push({
            guardId,
            name: guardDetails?.name,
            error: req.t("guard.Guard_not_found"),
          });
          continue;
        }

        let payrollSetting = await PayrollSetting.findOne({
          guard: guardId,
          company: companyIdFromUser,
        });

        if (!payrollSetting) {
          // Create new payroll setting with bank details
          payrollSetting = new PayrollSetting({
            guard: guardId,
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
          guard: guardId,
          company: companyIdFromUser,
          month,
          year,
          isDeleted: 0,
        });

        // if (!existingSalary) {
        //   existingSalary = new Salary({
        //     guard: guardId,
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

export default {
  createPayrollSetting,
  getAllPayrollSettings,
  getPayrollSettingById,
  updatePayrollSetting,
  deletePayrollSetting,
  updateMultipleBankDetails,
  getPayrollSettingDateLimit,
};
