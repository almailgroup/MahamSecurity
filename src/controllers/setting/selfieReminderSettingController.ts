import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import mongoose from "mongoose";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { CompnaySetting } from "../../models/SettingModel";
import { User } from "../../models/userModel";
import { UserType } from "../../utils/enum";
import redisClient from "../../utils/helper/redisHelper";

export const getSelfieReminderSettings = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const companyObjectId = new mongoose.Types.ObjectId(companyId);

        const companySetting = await CompnaySetting.findOne({
            companyId: companyObjectId,
            isDeleted: 0,
        })
            .select(
                "selfieReminderEnabled selfieReminderCount selfieActionTimeoutMinutes selfieWarningUploadMinutes selfieReminderResendCooldownMinutes"
            )
            .lean();

        const siteOverrides = await User.find({
            companyId: companyObjectId,
            userType: UserType.SITE_MANAGEMENT,
            isDeleted: 0,
            $or: [
                { selfieReminderEnabled: { $ne: null } },
                { selfieReminderCount: { $ne: null } },
                { selfieActionTimeoutMinutes: { $ne: null } },
                { selfieWarningUploadMinutes: { $ne: null } },
                { selfieReminderResendCooldownMinutes: { $ne: null } },
            ],
        })
            .select(
                "_id name selfieReminderEnabled selfieReminderCount selfieActionTimeoutMinutes selfieWarningUploadMinutes selfieReminderResendCooldownMinutes"
            )
            .lean();

        const allSites = await User.find({
            companyId: companyObjectId,
            userType: UserType.SITE_MANAGEMENT,
            isDeleted: 0,
            isActive: 1,
        })
            .select("_id name")
            .sort({ name: 1 })
            .lean();

        return prepareSuccessResponse(StatusCodes.OK, req, res, "setting.fetched_successfully", {
            companyDefaults: {
                selfieReminderEnabled: companySetting?.selfieReminderEnabled ?? false,
                selfieReminderCount: companySetting?.selfieReminderCount ?? 0,
                selfieActionTimeoutMinutes: companySetting?.selfieActionTimeoutMinutes ?? 15,
                selfieWarningUploadMinutes: companySetting?.selfieWarningUploadMinutes ?? 15,
                selfieReminderResendCooldownMinutes:
                    companySetting?.selfieReminderResendCooldownMinutes ?? 30,
            },
            siteOverrides: siteOverrides.map((site) => ({
                siteId: site._id,
                siteName: site.name,
                selfieReminderEnabled: site.selfieReminderEnabled,
                selfieReminderCount: site.selfieReminderCount,
                selfieActionTimeoutMinutes: site.selfieActionTimeoutMinutes,
                selfieWarningUploadMinutes: site.selfieWarningUploadMinutes,
                selfieReminderResendCooldownMinutes: site.selfieReminderResendCooldownMinutes,
            })),
            sites: allSites,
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

export const updateSelfieReminderSettings = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const companyObjectId = new mongoose.Types.ObjectId(companyId);
        const {
            selfieReminderEnabled,
            selfieReminderCount,
            selfieActionTimeoutMinutes,
            selfieWarningUploadMinutes,
            selfieReminderResendCooldownMinutes,
            siteOverrides,
        } = req.body;

        await CompnaySetting.updateOne(
            { companyId: companyObjectId, isDeleted: 0 },
            {
                $set: {
                    selfieReminderEnabled,
                    selfieReminderCount,
                    selfieActionTimeoutMinutes,
                    selfieWarningUploadMinutes,
                    selfieReminderResendCooldownMinutes,
                },
            },
            { upsert: true }
        );

        const freshSetting = await CompnaySetting.findOne({ companyId: companyObjectId, isDeleted: 0 }).lean();
        await redisClient.set(`setting:company:${companyId}`, JSON.stringify(freshSetting));

        const existingOverrides = await User.find({
            companyId: companyObjectId,
            userType: UserType.SITE_MANAGEMENT,
            isDeleted: 0,
            $or: [
                { selfieReminderEnabled: { $ne: null } },
                { selfieReminderCount: { $ne: null } },
                { selfieActionTimeoutMinutes: { $ne: null } },
                { selfieWarningUploadMinutes: { $ne: null } },
                { selfieReminderResendCooldownMinutes: { $ne: null } },
            ],
        })
            .select("_id")
            .lean();

        const incomingSiteIds = new Set(
            (siteOverrides || []).map((o: any) => String(o.siteId))
        );

        const sitesToClear = existingOverrides.filter(
            (site) => !incomingSiteIds.has(String(site._id))
        );

        if (sitesToClear.length > 0) {
            await User.updateMany(
                { _id: { $in: sitesToClear.map((s) => s._id) } },
                {
                    $set: {
                        selfieReminderEnabled: null,
                        selfieReminderCount: null,
                        selfieActionTimeoutMinutes: null,
                        selfieWarningUploadMinutes: null,
                        selfieReminderResendCooldownMinutes: null,
                    },
                }
            );
        }

        if (siteOverrides && siteOverrides.length > 0) {
            const bulkOps = siteOverrides.map((override: any) => ({
                updateOne: {
                    filter: {
                        _id: new mongoose.Types.ObjectId(override.siteId),
                        companyId: companyObjectId,
                        userType: UserType.SITE_MANAGEMENT,
                        isDeleted: 0,
                    },
                    update: {
                        $set: {
                            selfieReminderEnabled: override.selfieReminderEnabled ?? null,
                            selfieReminderCount: override.selfieReminderCount ?? null,
                            selfieActionTimeoutMinutes: override.selfieActionTimeoutMinutes ?? null,
                            selfieWarningUploadMinutes: override.selfieWarningUploadMinutes ?? null,
                            selfieReminderResendCooldownMinutes:
                                override.selfieReminderResendCooldownMinutes ?? null,
                        },
                    },
                },
            }));
            await User.bulkWrite(bulkOps);
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "setting.updated_successfully");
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
    getSelfieReminderSettings,
    updateSelfieReminderSettings,
};
