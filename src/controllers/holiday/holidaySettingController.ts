// controllers/holiday/holidaySettingController.ts

import { Request, Response } from "express";
import { UserPayload } from "../../utils/interface/user";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";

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

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();

    const filter: any = { user: userId };

    if (search) {
      filter.title = { $regex: search, $options: "i" }; // Case-insensitive search
    }

    const [settings, total] = await Promise.all([
      HolidaySetting.find(filter)
        .select("-__v -createdAt -updatedAt")
        .skip(skip)
        .limit(limit)
        .sort({ date: -1 }),

      HolidaySetting.countDocuments(filter),
    ]);

    if (!settings.length) {
      return throwError("holidaySetting.Holiday_setting_not_found", StatusCodes.NOT_FOUND);
    }

    return await preparePaginationResponse(StatusCodes.OK, req, res, settings, {
      page,
      limit,
      total,
    });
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
