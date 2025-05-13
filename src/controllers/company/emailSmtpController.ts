import { Request, Response } from "express";
import { EmailSmtpSetting } from "../../models/emailSmtpSettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { isEmpty } from "lodash";

export const createEmailSmtpSettings = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { senderName, senderEmail, smtpDriver, smtpHost, smtpUsername, smtpPassword, smtpEncryption, smptPort } = req.body;
        const findData = await EmailSmtpSetting.findOne({ company: userId });
        const update = await EmailSmtpSetting.findOneAndUpdate(
            { company: userId, isDeleted: 0 },
            { $set: { senderName, senderEmail, smtpDriver, smtpHost, smtpUsername, smtpPassword, smtpEncryption, smptPort } }, { new: true, upsert: true, runValidators: true });
        if (isEmpty(findData?.senderName)) {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "emailSettings.SMTP_add_settings_updated");

        } else {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "emailSettings.SMTP_settings_updated");

        }
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export const getEmailSmtpSettings = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;

        const smtpSetting = await EmailSmtpSetting.findOne({ company: userId, isDeleted: 0 });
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
