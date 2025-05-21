import { Request, Response } from "express";
import { EmailSmtpSetting } from "../../models/emailSmtpSettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";

export const createEmailSmtpSettings = async (req: Request, res: Response) => {
    try {
        const {
            senderName,
            senderEmail,
            smtpDriver,
            smtpHost,
            smtpUsername,
            smtpPassword,
            smtpEncryption,
            smtpPort
        } = req.body;

        // Try to find existing settings
        const existingSetting = await EmailSmtpSetting.findOne({ isDeleted: 0 });

        // Update if exists, otherwise create (upsert: true)
        await EmailSmtpSetting.findOneAndUpdate(
            { isDeleted: 0 },
            {
                $set: {
                    senderName,
                    senderEmail,
                    smtpDriver,
                    smtpHost,
                    smtpUsername,
                    smtpPassword,
                    smtpEncryption,
                    smtpPort
                }
            },
            { new: true, upsert: true, runValidators: true }
        );

        const messageKey = existingSetting
            ? "emailSettings.SMTP_settings_updated"
            : "emailSettings.SMTP_add_settings_updated";

        return prepareSuccessResponse(StatusCodes.OK, req, res, messageKey);
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};


export const getEmailSmtpSettings = async (req: Request, res: Response) => {
    try {

        const smtpSetting = await EmailSmtpSetting.findOne({ isDeleted: 0 });
        if (!smtpSetting) {
            return throwError("emailSettings.SMTP_settings_not_found", StatusCodes.NOT_FOUND);
        }
        const { company, isDeleted, __v, createdAt, updatedAt, isActive, ...filteredSettings } = smtpSetting.toObject() as any;

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "emailSettings.SMTP_settings_fetched", filteredSettings);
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
    createEmailSmtpSettings,
    getEmailSmtpSettings
}
