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

        // Check if same title and same date exist
        const sameTitleAndDate = await HolidaySetting.findOne({ user: userId, title, date });

        if (sameTitleAndDate) {
            return throwError("holidaySetting.Holiday_setting_title_and_date_exist", StatusCodes.BAD_REQUEST);
        }

        // Check if the title exists with a different date → update
        const titleExists = await HolidaySetting.findOne({ user: userId, title });

        if (titleExists) {
            titleExists.date = date;
            await titleExists.save();
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "holidaySetting.Holiday_setting_updated")
        }

        // Create a new setting
        const newSetting = new HolidaySetting({ user: userId, title, date });
        await newSetting.save();

        return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "holidaySetting.Holiday_setting_created");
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
        const setting = await HolidaySetting.findOne({ user: userId }).select("-createdAt -updatedAt -__v");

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
