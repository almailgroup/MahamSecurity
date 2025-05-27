import { Request, Response } from "express";
import { UserPayload } from "../../utils/interface/user";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { throwError } from "../../utils/handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserType } from "../../utils/enum";
import { getCompanyId } from "../../utils/helper/userHelper";

export const upsertHolidaySettings = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { holidays, removeHolidays } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const upcomingEvents = holidays?.filter((event: { date: string }) => event.date >= today);
    if (removeHolidays?.length != 0) {
      await HolidaySetting.deleteMany({ _id: { $in: removeHolidays } });
    }
    if (upcomingEvents?.length != 0) {
      const dates = upcomingEvents.map((event: { date: string }) => event.date);
      const existingHolidays = await HolidaySetting.find({
        user: companyId,
        date: { $in: dates },
        isDeleted: 0
      });

      const existingDates = existingHolidays.map(holiday =>
        new Date(holiday.date).toISOString().split('T')[0]
      );
      const newEvents = upcomingEvents.filter((event: { date: string }) => !existingDates.includes(event.date));

      if (newEvents.length > 0) {
        await HolidaySetting.insertMany(newEvents.map((event: { date: string; title: string; id?: string }) => ({ ...event, user: companyId })))
      }
    }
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

export const getHolidaySetting = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    const query: Record<string, any> = {
      isDeleted: 0,
    };

    // Always use company ID from getCompanyId helper
    const companyId: any = await getCompanyId(req);
    query.user = companyId;

    // Optional: filter by title
    if (search) {
      query.title = { $regex: search, $options: "i" };
    }

    // Optional: filter by date range
    if (startDate || endDate) {
      query.date = {};
      if (startDate && !isNaN(Date.parse(startDate))) {
        query.date.$gte = new Date(startDate);
      }
      if (endDate && !isNaN(Date.parse(endDate))) {
        query.date.$lte = new Date(endDate);
      }
    }

    const [settings, total] = await Promise.all([
      HolidaySetting.find(query)
        .select("-__v -user -createdAt -updatedAt -isDeleted")
        .skip(skip)
        .limit(limit)
        .sort({ date: -1 }),
      HolidaySetting.countDocuments(query),
    ]);

    return await preparePaginationResponse(StatusCodes.OK, req, res, settings, {
      total,
      page : page || 1,
      limit : limit || total,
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
  upsertHolidaySettings,
  getHolidaySetting,
};
