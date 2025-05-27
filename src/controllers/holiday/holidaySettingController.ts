import { Request, Response } from "express";
import { UserPayload } from "../../utils/interface/user";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserType } from "../../utils/enum";

export const upsertHolidaySettings = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const holidays: { id?: string; title: string; date: string }[] = req.body;
    
    if (!Array.isArray(holidays) || !holidays.length) {
      return throwError("validation.invalid_input_array", StatusCodes.BAD_REQUEST);
    }

    const dateSeen = new Set<string>(); // Track ISO dates only
    const result: any[] = [];

    for (const { id, title, date } of holidays) {
      const titleTrimmed = title?.trim();
      const parsedDate = new Date(date);
      const dateKey = parsedDate.toISOString().split("T")[0]; // YYYY-MM-DD

      if (!titleTrimmed || isNaN(parsedDate.getTime()) || dateSeen.has(dateKey)) {
        continue;
      }

      dateSeen.add(dateKey);

      const exists = await HolidaySetting.findOne({
        user: userId,
        date: parsedDate,
        ...(id && { _id: { $ne: id } }), // if updating, exclude self
      });

      if (exists) continue;

      try {
        const record = id
          ? await HolidaySetting.findOneAndUpdate(
              { _id: id, user: userId },
              { title: titleTrimmed, date: parsedDate },
              { new: true }
            )
          : await new HolidaySetting({ user: userId, title: titleTrimmed, date: parsedDate }).save();

        if (record) {
          result.push({ id: record._id, title: record.title, date: record.date });
        }
      } catch {
        continue;
      }
    }

    if (!result.length) {
      return throwError("holidaySetting.Holiday_setting_not_created_or_updated", StatusCodes.BAD_REQUEST);
    }

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "holidaySetting.Holiday_setting_created");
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
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    const query: Record<string, any> = { isDeleted: 0 };
    const filter: any = { user: userId };

    // Filter by user type
    if ([UserType.SITES].includes(req.user.userType)) {
      query.site = userId;
    } else {
      query.company = userId;
    }

    // Search by title
    if (search) {
      filter.title = { $regex: search, $options: "i" };
    }

    // Date range filter
    if (startDate || endDate) {
      filter.date = {};
      if (startDate && !isNaN(Date.parse(startDate))) {
        filter.date.$gte = new Date(startDate);
      }
      if (endDate && !isNaN(Date.parse(endDate))) {
        filter.date.$lte = new Date(endDate);
      }
    }

    const [settings, total] = await Promise.all([
      HolidaySetting.find(filter)
        .select("-__v -createdAt -updatedAt -isDeleted")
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

export const deleteHolidaySetting = async (req: Request, res: Response) => {
  try {
    const _id = req.query.id as string;
    const userId = (req.user as UserPayload)._id;

    if (!_id) {
      return throwError("validation.invalid_input", StatusCodes.BAD_REQUEST);
    }

    const setting = await HolidaySetting.findOne({ _id, user: userId });

    if (!setting || setting.isDeleted === 1) {
      const message = !setting
        ? "holidaySetting.Holiday_setting_not_found"
        : "holidaySetting.Holiday_setting_already_deleted";
      const status = !setting ? StatusCodes.NOT_FOUND : StatusCodes.BAD_REQUEST;

      return await prepareErrorResponse(req, res, message, status);
    }

    setting.isDeleted = 1;
    await setting.save();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "holidaySetting.Holiday_setting_deleted");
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
    upsertHolidaySettings,
    getHolidaySetting,
    deleteHolidaySetting
};
