import { Request, Response } from "express";
import { EmailSmtpSetting } from "../../models/emailSmtpSettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";

export const saveEmailSmtpSettings = async (req: Request, res: Response) => {
    try {
        const { senderName, senderEmail, smtpDriver, smtpHost, smtpUsername, smtpPassword, smtpEncryption, smptPort } = req.body;

        // Check if a record already exists
        const existingSetting = await EmailSmtpSetting.findOne();
        if (existingSetting) {
            return res.status(400).json({
                message: "SMTP settings already exist. Cannot create another."
            });
        }

        // Create new SMTP settings
        const newSmtpSetting = new EmailSmtpSetting({
            senderName,
            senderEmail,
            smtpDriver,
            smtpHost,
            smtpUsername,
            smtpPassword,
            smtpEncryption,
            smptPort
        });

        await newSmtpSetting.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "emailSettings.SMTP_settings_created", newSmtpSetting);


    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getEmailSmtpSettings = async (req: Request, res: Response) => {
    try {
        const smtpSetting = await EmailSmtpSetting.findOne();

        if (!smtpSetting) {
            return throwError("emailSettings.SMTP_settings_not_found", StatusCodes.NOT_FOUND);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "emailSettings.SMTP_settings_fetched", smtpSetting);

    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const updateEmailSmtpSettings = async (req: Request, res: Response) => {
    try {
        const { _id, senderName, senderEmail, smtpDriver, smtpHost, smtpUsername, smtpPassword, smtpEncryption, smptPort } = req.body;

        if (!_id) {
            return throwError("emailSettings._id_required_to_update_settings", StatusCodes.BAD_REQUEST);
        }

        const updatedSetting = await EmailSmtpSetting.findByIdAndUpdate(_id, { senderName, senderEmail, smtpDriver, smtpHost, smtpUsername, smtpPassword, smtpEncryption, smptPort }, { new: true });

        if (!updatedSetting) {
            return throwError("emailSettings.SMTP_settings_not_found", StatusCodes.NOT_FOUND);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "emailSettings.SMTP_settings_updated", updatedSetting);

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
    saveEmailSmtpSettings,
    getEmailSmtpSettings,
    updateEmailSmtpSettings
}
