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
import { findUserByCompany, getCompanyId } from "../../utils/helper/userHelper";
import { UserType } from "../../utils/enum";

// Create payroll setting
async function createPayrollSetting(req: Request, res: Response) {
    try {
        const companyIdFromUser: any = await getCompanyId(req);
        const { guardId } = req.body;

        const guard = await findUserByCompany(
            guardId,
            companyIdFromUser,
            UserType.GUARD
        );
        if (!guard) throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

        // Check if payroll setting already exists for this guard
        const existingPayrollSetting = await PayrollSetting.findOne({
            guard: guardId,
            company: companyIdFromUser,
            isDeleted: 0,
        });

        if (existingPayrollSetting) {
            return throwError(
                "payroll.Payroll_setting_already_exists",
                StatusCodes.CONFLICT
            );
        }

        const payrollSetting = new PayrollSetting({
            ...req.body,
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
            isDeleted: 0,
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
            { $unwind: "$guardDetails" },
            { $match: matchStage },
            {
                $facet: {
                    data: [
                        { $sort: { createdAt: -1 } },
                        ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
                        {
                            $project: {
                                guard: 1,
                                "guardDetails.name": 1,
                                "guardDetails.email": 1,
                                basicWage: 1,
                                grossWage: 1,
                                netWage: 1,
                                hourlyWage: 1,
                                overTimeWage: 1,
                                bonus: 1,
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

        return await preparePaginationResponse(
            StatusCodes.OK,
            req,
            res,
            payrollSettings,
            {
                total,
                page: page || 1,
                limit: limit || total,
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

// Get payroll setting by ID
async function getPayrollSettingById(req: Request, res: Response) {
    try {
        const companyIdFromUser = await getCompanyId(req);
        const payrollSettingId = req.query.payrollSettingId as string;

        if (
            !payrollSettingId ||
            !mongoose.Types.ObjectId.isValid(payrollSettingId)
        ) {
            return throwError(
                "payroll.Invalid_payroll_setting_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const payrollSetting = await PayrollSetting.findOne({
            _id: payrollSettingId,
            company: companyIdFromUser,
            isDeleted: 0,
        }).populate("guard", "name email");

        if (!payrollSetting) {
            return throwError(
                "payroll.Payroll_setting_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "payroll.Payroll_setting_fetched",
            payrollSetting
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
        const { payrollSettingId, ...updateData } = req.body;

        const payrollSetting = await PayrollSetting.findOne({
            _id: payrollSettingId,
            company: companyIdFromUser,
            isDeleted: 0,
        });

        if (!payrollSetting) {
            return throwError(
                "payroll.Payroll_setting_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        // Filter out undefined values
        const filteredUpdateData = Object.fromEntries(
            Object.entries(updateData).filter(
                ([_, v]) => v !== undefined && v !== null && v !== ""
            )
        );

        if (Object.keys(filteredUpdateData).length) {
            await PayrollSetting.findByIdAndUpdate(payrollSettingId, {
                $set: filteredUpdateData,
            });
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

        if (
            !payrollSettingId ||
            !mongoose.Types.ObjectId.isValid(payrollSettingId)
        ) {
            return throwError(
                "payroll.Invalid_payroll_setting_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const payrollSetting = await PayrollSetting.findOne({
            _id: payrollSettingId,
            company: companyIdFromUser,
            isDeleted: 0,
        });

        if (!payrollSetting) {
            return throwError(
                "payroll.Payroll_setting_not_found",
                StatusCodes.NOT_FOUND
            );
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

export default {
    createPayrollSetting,
    getAllPayrollSettings,
    getPayrollSettingById,
    updatePayrollSetting,
    deletePayrollSetting,
};
