import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { AdminSetting } from "../../models/adminSettingModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";

const DEFAULT_REMINDER_INTERVAL = 1440;
const DEFAULT_ESCALATION_INTERVAL = 2880;
const DEFAULT_CHAT_EDIT_WINDOW_MINUTES = 15;

const getAdminSetting = async (req: Request, res: Response) => {
    try {
        const setting = await AdminSetting.findOne({})
            .select("-__v")
            .lean();

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "setting.fetched_successfully",
            setting ?? {
                supportTicketReminderInterval: DEFAULT_REMINDER_INTERVAL,
                supportTicketEscalationInterval: DEFAULT_ESCALATION_INTERVAL,
                chatMessageEditWindowMinutes: DEFAULT_CHAT_EDIT_WINDOW_MINUTES,
            }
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

const updateAdminSetting = async (req: Request, res: Response) => {
    try {
        const {
            supportTicketReminderInterval,
            supportTicketEscalationInterval,
            chatMessageEditWindowMinutes,
        } = req.body;

        const $set: Record<string, number> = {
            supportTicketReminderInterval,
            supportTicketEscalationInterval,
        };
        if (
            chatMessageEditWindowMinutes !== undefined &&
            chatMessageEditWindowMinutes !== null &&
            chatMessageEditWindowMinutes !== ""
        ) {
            $set.chatMessageEditWindowMinutes = Number(chatMessageEditWindowMinutes);
        }

        await AdminSetting.findOneAndUpdate(
            {},
            { $set },
            { upsert: true, new: true, runValidators: true }
        );

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "setting.updated_successfully"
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
    getAdminSetting,
    updateAdminSetting,
};
