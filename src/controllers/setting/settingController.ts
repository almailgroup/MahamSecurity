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
            applyTo,
            profileUpdateThreshold,
            accountDeleteThreshold,
            leaveEscalationThreshold,
            attendanceApprovalEscalationThreshold,
            supportTicketReminderInterval,
            supportTicketEscalationInterval,
            complaintReminderMinutes,
            complaintEscalationMinutes,
            leavePendingReminderIntervalMinutes,
            autoCheckoutAfterShiftMinutes,
            earlyCheckInTime,
            guardOneTimeTaskReminderMinutes,
            guardDailyTaskReminderMinutes,
            guardWeeklyTaskReminderMinutes,
            siteOneTimeTaskReminderMinutes,
            siteDailyTaskReminderMinutes,
            siteWeeklyTaskReminderMinutes,
            incidentReminderMinutes,
            incidentAutoUnassignMinutes,
            guardAssetReturnEnabled,
            guardLeavePolicyVisible,
        } = req.body;

        const result = await CompnaySetting.updateOne(
            { companyId, type, isDeleted: 0 },
            {
                $set: {
                    companyId,
                    type,
                    earlyCheckInTime,
                    autoCheckoutAfterShiftMinutes,
                    profileUpdateThreshold,
                    accountDeleteThreshold,
                    leaveEscalationThreshold,
                    attendanceApprovalEscalationThreshold,
                    supportTicketReminderInterval,
                    supportTicketEscalationInterval,
                    complaintReminderMinutes,
                    complaintEscalationMinutes,
                    leavePendingReminderIntervalMinutes,
                    guardOneTimeTaskReminderMinutes,
                    guardDailyTaskReminderMinutes,
                    guardWeeklyTaskReminderMinutes,
                    siteOneTimeTaskReminderMinutes,
                    siteDailyTaskReminderMinutes,
                    siteWeeklyTaskReminderMinutes,
                    incidentReminderMinutes,
                    incidentAutoUnassignMinutes,
                    ...(guardAssetReturnEnabled !== undefined
                        ? { guardAssetReturnEnabled: Boolean(guardAssetReturnEnabled) }
                        : {}),
                    ...(guardLeavePolicyVisible !== undefined
                        ? { guardLeavePolicyVisible: Boolean(guardLeavePolicyVisible) }
                        : {}),
                    isDeleted: 0,
                    updatedAt: new Date(),
                },
            },
            { upsert: true }
        );

        if (Number(applyTo) === ApplyToOption.ALL) {
            const activeGuardUsers = await User.find({
                companyId,
                userType: UserType.GUARD,
                isDeleted: 0,
            })
                .select("_id")
                .lean();
            const guardUserIds = activeGuardUsers.map((u) => u._id);
            if (guardUserIds.length) {
                const guardBulkSet: Record<string, boolean> = {};
                if (guardAssetReturnEnabled !== undefined) {
                    guardBulkSet.assetReturnEnabled = Boolean(guardAssetReturnEnabled);
                }
                if (Object.keys(guardBulkSet).length) {
                    await Guard.updateMany(
                        { user: { $in: guardUserIds } },
                        { $set: guardBulkSet }
                    );
                }
            }
        }

        const message =
            result.upsertedCount > 0 ? "setting.created_successfully" : "setting.updated_successfully";

        // Update Redis Cache with the latest company settings
        const freshSetting = await CompnaySetting.findOne({ companyId, isDeleted: 0 }).lean();
        await redisClient.set(`setting:company:${companyId}`, JSON.stringify(freshSetting));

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
                    from: "companies",
                    localField: "companyId",
                    foreignField: "_id",
                    as: "companyDetails",
                },
            },
            { $unwind: { path: "$companyDetails", preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    type: 1,
                    earlyCheckInTime: 1,
                    autoCheckoutAfterShiftMinutes: 1,
                    profileUpdateThreshold: 1,
                    accountDeleteThreshold: 1,
                    leaveEscalationThreshold: 1,
                    attendanceApprovalEscalationThreshold: 1,
                    supportTicketReminderInterval: 1,
                    supportTicketEscalationInterval: 1,
                    complaintReminderMinutes: 1,
                    complaintEscalationMinutes: 1,
                    leavePendingReminderIntervalMinutes: 1,
                    guardOneTimeTaskReminderMinutes: 1,
                    guardDailyTaskReminderMinutes: 1,
                    guardWeeklyTaskReminderMinutes: 1,
                    siteOneTimeTaskReminderMinutes: 1,
                    siteDailyTaskReminderMinutes: 1,
                    siteWeeklyTaskReminderMinutes: 1,
                    incidentReminderMinutes: 1,
                    incidentAutoUnassignMinutes: 1,
                    guardAssetReturnEnabled: 1,
                    guardLeavePolicyVisible: 1,
                    selfieReminderCount: 1,
                    selfieActionTimeoutMinutes: 1,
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
        return prepareErrorResponse(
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
        const cachedSetting = await redisClient.get(cacheKey);
        // console.log("cachedSetting", cachedSetting);
        if (cachedSetting) {
            const setting = JSON.parse(cachedSetting);
            return res.status(StatusCodes.OK).json(setting);
        }

        // 2. Fetch from database if cache miss
        const setting = await CompnaySetting.findOne({
            companyId: new mongoose.Types.ObjectId(companyId),
            isDeleted: 0,
        }).lean();
        // console.log("setting", setting);

        // 3. Store in Redis
        if (setting) {
            await redisClient.set(cacheKey, JSON.stringify(setting));
        }

        return res.status(StatusCodes.OK).json(setting || {});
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
