import { Request, Response } from "express";
import { EmailSmtpSetting } from "../../models/emailSmtpSettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { getSuperAdminId } from "../../utils/helper/userHelper";

export const createEmailSmtpSettings = async (req: Request, res: Response) => {
    try {
        const adminId = await getSuperAdminId(req);
        const {
            senderName,
            senderEmail,
            smtpDriver,
            smtpHost,
            smtpUsername,
            smtpPassword,
            smtpEncryption,
            smtpPort,
        } = req.body;

        const existingSetting = await EmailSmtpSetting.findOne({ isDeleted: 0, company: adminId });

        await EmailSmtpSetting.findOneAndUpdate(
            { isDeleted: 0, company: adminId },
            {
                $set: {
                    company: adminId,
                    senderName,
                    senderEmail,
                    smtpDriver,
                    smtpHost,
                    smtpUsername,
                    smtpPassword,
                    smtpEncryption,
                    smtpPort,
                },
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
        const adminId = await getSuperAdminId(req);

        const smtpSetting = await EmailSmtpSetting.findOne({ isDeleted: 0, company: adminId }).select(
            "-__v -isDeleted"
        );
        if (!smtpSetting) {
            return throwError("emailSettings.SMTP_settings_not_found", StatusCodes.NOT_FOUND);
        }

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "emailSettings.SMTP_settings_fetched",
            smtpSetting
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
    createEmailSmtpSettings,
    getEmailSmtpSettings,
};
