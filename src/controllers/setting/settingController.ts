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

        const result = await CompnaySetting.updateOne(
            { companyId, type, isDeleted: 0 },
            {
                $set: {
                    companyId,
                    type,
                    days,
                    isDeleted: 0,
                    updatedAt: new Date()
                }
            },
            { upsert: true }
        );

        const message =
            result.upsertedCount > 0
                ? "setting.created_successfully"
                : "setting.updated_successfully";

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            message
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



export default {
    createAndUpdateSetting,
    getSetting
};
