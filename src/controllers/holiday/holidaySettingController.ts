// controllers/holiday/holidaySettingController.ts

import { Request, Response } from "express";
import { UserPayload } from "../../utils/interface/user";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";

export const createOrUpdateHolidaySetting = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { title, date } = req.body;

        // Check if the same title already exists for the user
        const existingWithSameTitle = await HolidaySetting.findOne({ user: userId, title });

        if (existingWithSameTitle) {
            if (existingWithSameTitle.title === title) {
                return throwError("holidaySetting.Holiday_setting_title_exist", StatusCodes.BAD_REQUEST);
            }
            existingWithSameTitle.title = title || existingWithSameTitle.title;
            existingWithSameTitle.date = date || existingWithSameTitle.date;
            await existingWithSameTitle.save();

            return await prepareSuccessResponse(StatusCodes.OK, req, res, "holidaySetting.Holiday_setting_updated", existingWithSameTitle)
        }

        // If different title, create a new entry
        const newSetting = new HolidaySetting({ user: userId, title, date });

        await newSetting.save();

        return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "holidaySetting.Holiday_setting_created", newSetting);

    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};


export const getHolidaySetting = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const setting = await HolidaySetting.findOne({ user: userId });

        if (!setting) {
            return throwError("holidaySetting.Holiday_setting_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "holidaySetting.Holiday_setting_fetched", setting);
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
    createOrUpdateHolidaySetting,
    getHolidaySetting
};
