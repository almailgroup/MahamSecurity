import { Request, Response } from "express";
import { UserPayload } from "../../utils/interface/user";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";

export const createHolidaySetting = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const { title, date } = req.body;

    // Check if the same title and date already exist for the user
    // const duplicate = await HolidaySetting.findOne({ user: userId, title, date });

    // if (duplicate) {
    //   return throwError("holidaySetting.Holiday_setting_title_and_date_exist", StatusCodes.BAD_REQUEST);
    // }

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

    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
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
      total,
      page: page || 1,
      limit: limit || total,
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

export const updateHolidaySetting = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const { id, title, date } = req.body;

    const setting = await HolidaySetting.findOne({ _id: id, user: userId });
    if (!setting) {
      return throwError("holidaySetting.Holiday_setting_not_found", StatusCodes.NOT_FOUND);
    }

    // If already has same title and date, return already updated message
    if (setting.title === title && setting.date.toISOString().split('T')[0] === date) {
      return await prepareSuccessResponse(StatusCodes.OK, req, res, "holidaySetting.Holiday_setting_already_updated");
    }

    // Check for duplication (same title and date but different record)
    const duplicate = await HolidaySetting.findOne({
      _id: { $ne: id },
      user: userId,
      title,
      date
    });

    if (duplicate) {
      return throwError("holidaySetting.Holiday_setting_title_and_date_exist", StatusCodes.BAD_REQUEST);
    }

    // Perform update
    await HolidaySetting.updateOne(
      { _id: id, user: userId },
      { $set: { title, date } }
    );

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "holidaySetting.Holiday_setting_updated");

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
    createHolidaySetting,
    getHolidaySetting,
    updateHolidaySetting
};
