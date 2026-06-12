import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { ApplyToOption, UserType } from "../../utils/enum";
import { CompnaySetting } from "../../models/SettingModel";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import mongoose from "mongoose";
import redisClient from "../../utils/helper/redisHelper";

export const createAndUpdateSetting = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const {
            type,
            days,
            selfieReminderInterval,
            applyTo,
            lateCheckInTime,
            earlyCheckInTime,
            earlyCheckOutTime,
            autoCheckoutAfterShiftMinutes,
            profileUpdateThreshold,
        } = req.body;

        const result = await CompnaySetting.updateOne(
            { companyId, type, isDeleted: 0 },
            {
                $set: {
                    companyId,
                    type,
                    days,
                    selfieReminderInterval,
                    lateCheckInTime,
                    earlyCheckInTime,
                    earlyCheckOutTime,
                    autoCheckoutAfterShiftMinutes,
                    profileUpdateThreshold,
                    isDeleted: 0,
                    updatedAt: new Date(),
                },
            },
            { upsert: true }
        );

        // Update employee records if applyTo is 'ALL'
        if (applyTo === ApplyToOption.ALL && selfieReminderInterval !== undefined) {
            const users = await User.find({ companyId: new mongoose.Types.ObjectId(companyId), isDeleted: 0, userType: UserType.GUARD }).select('_id');
            const userIds = users.map((u) => u._id);
            await Guard.updateMany(
                { user: { $in: userIds } },
                { $set: { selfieReminderInterval } }
            );
        }

        const message =
            result.upsertedCount > 0 ? "setting.created_successfully" : "setting.updated_successfully";

        // Update Redis Cache with the latest company settings
        const freshSettings = await CompnaySetting.find({ companyId, isDeleted: 0 }).lean();
        await redisClient.set(`setting:company:${companyId}`, JSON.stringify(freshSettings));

        return prepareSuccessResponse(StatusCodes.OK, req, res, message);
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
                    isDeleted: 0,
                },
            },
            {
                $lookup: {
                    from: "users",
                    localField: "companyId",
                    foreignField: "_id",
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
                    type: 1,
                    days: 1,
                    selfieReminderInterval: 1,
                    lateCheckInTime: 1,
                    earlyCheckInTime: 1,
                    earlyCheckOutTime: 1,
                    autoCheckoutAfterShiftMinutes: 1,
                    profileUpdateThreshold: 1,
                    isDeleted: 1,
                    createdAt: 1,
                    updatedAt: 1,
                    companyId: 1,
                    "companyDetails.name": 1,
                    "companyDetails.email": 1,
                },
            },
        ]);

        if (!settings) {
            return prepareErrorResponse(req, res, "setting.fetched_successfully", StatusCodes.OK);
        }

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "setting.fetched_successfully",
            settings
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

export const v2GetSetting = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const cacheKey = `setting:company:${companyId}`;

        // 1. Check Redis cache first
        const cachedSettings = await redisClient.get(cacheKey);
        // console.log("cachedSettings", cachedSettings);
        if (cachedSettings) {
            const settings = JSON.parse(cachedSettings);
            return prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "setting.fetched_successfully",
                settings
            );
        }

        // 2. Fetch from database if cache miss
        const settings = await CompnaySetting.find({
            companyId: new mongoose.Types.ObjectId(companyId),
            isDeleted: 0,
        }).lean();
        // console.log("settings", settings);

        // 3. Store in Redis
        if (settings && settings.length > 0) {
            await redisClient.set(cacheKey, JSON.stringify(settings));
        }

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "setting.fetched_successfully",
            settings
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
    v2GetSetting,
};
