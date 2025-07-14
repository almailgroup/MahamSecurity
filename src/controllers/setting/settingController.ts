import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { CompnaySetting } from "../../models/SettingModel";
import mongoose from "mongoose";

export const createAndUpdateSetting = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const { type, days } = req.body;
        // Check if setting already exists for the company
        const existingSetting = await CompnaySetting.findOne({
            type,
            companyId,
            isDeleted: 0,
        });

        if (existingSetting) {
            // Update existing setting
            existingSetting.days = days;
            await existingSetting.save();

            return prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "setting.updated_successfully"
            );
        } else {
            // Create new setting
            const newSetting = new CompnaySetting({
                type,
                days,
                companyId,
                isDeleted: 0
            });

            await newSetting.save();

            return prepareSuccessResponse(
                StatusCodes.CREATED,
                req,
                res,
                "setting.created_successfully"
            );
        }
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getSetting = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const settings = await CompnaySetting.aggregate([
            {
                $match: {
                    companyId: new mongoose.Types.ObjectId(companyId),
                    isDeleted: 0
                }
            },
            {
                $lookup: {
                    from: "users",
                    localField: "companyId",
                    foreignField: "_id",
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
                    type: 1,
                    days: 1,
                    isDeleted: 1,
                    createdAt: 1,
                    updatedAt: 1,
                    companyId: 1,
                    "companyDetails.name": 1,
                    "companyDetails.email": 1
                }
            }
        ]);

        if (!settings) {
            return prepareErrorResponse(
                req,
                res,
                "setting.fetched_successfully",
                StatusCodes.OK
            );
        }

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "setting.fetched_successfully",
            settings,
        );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const deleteSetting = async (req: Request, res: Response) => {
    try {
        const id = req.query._id as string;

        if (!id) {
            return prepareErrorResponse(
                req,
                res,
                "setting.invalid_setting_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const companyId: any = await getCompanyId(req);

        const setting = await CompnaySetting.findOne({ _id: id, companyId });

        if (!setting) {
            return prepareErrorResponse(
                req,
                res,
                "setting.not_found_or_unauthorized",
                StatusCodes.BAD_REQUEST
            );
        }

        if (setting.isDeleted === 1) {
            return prepareErrorResponse(
                req,
                res,
                "setting.already_deleted",
                StatusCodes.BAD_REQUEST
            );
        }

        setting.isDeleted = 1;
        await setting.save();

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "setting.deleted_successfully",
        );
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
    createAndUpdateSetting,
    getSetting,
    deleteSetting
};
