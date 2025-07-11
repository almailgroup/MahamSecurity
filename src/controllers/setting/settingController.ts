import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { AdminSetting } from "../../models/SettingModel";

export const createAndUpdateSetting = async (req: Request, res: Response) => {
    try {
        const { type, days } = req.body;

        // Check if setting already exists
        const existingSetting = await AdminSetting.findOne({ type, isDeleted: 0 });

        if (existingSetting) {
            // Update existing setting
            existingSetting.days = days;
            await existingSetting.save();
            return prepareSuccessResponse(StatusCodes.OK, req, res, "setting.updated_successfully");
        } else {
            // Create new setting
            const newSetting = new AdminSetting({ type, days });
            await newSetting.save();
            return prepareSuccessResponse(StatusCodes.CREATED, req, res, "setting.created_successfully");
        }

    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getSetting = async (req: Request, res: Response) => {
    try {
        const settings = await AdminSetting.find({ isDeleted: 0 });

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
                "setting.Invalid_setting_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const setting = await AdminSetting.findOne({ _id: id });

        if (!setting) {
            return prepareErrorResponse(
                req,
                res,
                "setting.not_found",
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
