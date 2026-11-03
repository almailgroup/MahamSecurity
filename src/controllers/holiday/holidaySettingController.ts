import { Request, Response } from "express";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { syncPendingScheduledTasksForCompanyDate } from "../../utils/helper/taskSkipReasonHelper";
import moment from "moment";

export const upsertHolidaySettings = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { holidays, removeHolidays } = req.body;
    const attendanceTz = await getCompanyAttendanceTimezone(companyId);
    const today = moment.tz(attendanceTz).startOf("day").utc().format("YYYY-MM-DD");

    const parseHolidayDate = (dateStr: string) =>
      moment.tz(dateStr, "YYYY-MM-DD", true, attendanceTz).startOf("day").utc().toDate();

    const upcomingEvents = holidays?.filter((event: { date: string }) => {
      const eventDate = parseHolidayDate(event.date);
      return moment.utc(eventDate).format("YYYY-MM-DD") >= today;
    });

    const syncDates: Date[] = [];

    if (removeHolidays?.length != 0) {
      const removed = await HolidaySetting.find({
        _id: { $in: removeHolidays },
        isDeleted: 0,
        user: companyId,
      })
        .select("date")
        .lean();
      for (const row of removed) {
        if (row.date) syncDates.push(row.date);
      }
      await HolidaySetting.deleteMany({
        _id: { $in: removeHolidays },
        isDeleted: 0,
        user: companyId,
      });
    }

    if (upcomingEvents?.length != 0) {
      const dates = upcomingEvents.map((event: { date: string }) => parseHolidayDate(event.date));

      const existingHolidays = await HolidaySetting.find({
        user: companyId,
        date: { $in: dates },
        isDeleted: 0,
      });

      const existingDates = existingHolidays.map((holiday) =>
        moment.utc(holiday.date).format("YYYY-MM-DD")
      );

      const newEvents = upcomingEvents.filter((event: { date: string }) => {
        const eventDateKey = moment.utc(parseHolidayDate(event.date)).format("YYYY-MM-DD");
        return !existingDates.includes(eventDateKey);
      });

      if (newEvents.length > 0) {
        await HolidaySetting.insertMany(
          newEvents.map((event: { date: string; title: string; id?: string }) => ({
            ...event,
            date: parseHolidayDate(event.date),
            user: companyId,
          }))
        );
        for (const event of newEvents) {
          syncDates.push(parseHolidayDate(event.date));
        }
      }
    }

    const seen = new Set<string>();
    for (const date of syncDates) {
      const key = moment.utc(date).format("YYYY-MM-DD");
      if (seen.has(key)) continue;
      seen.add(key);
      await syncPendingScheduledTasksForCompanyDate({
        companyUserId: companyId,
        date,
        timezone: attendanceTz,
      });
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "holidaySetting.Holiday_setting_updated"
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
      const attendanceTz = await getCompanyAttendanceTimezone(companyId);
      query.date = {};
      if (startDate && !isNaN(Date.parse(startDate))) {
        query.date.$gte = moment.tz(startDate, "YYYY-MM-DD", true, attendanceTz).startOf("day").utc().toDate();
      }
      if (endDate && !isNaN(Date.parse(endDate))) {
        query.date.$lte = moment.tz(endDate, "YYYY-MM-DD", true, attendanceTz).endOf("day").utc().toDate();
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

    const attendanceTz = await getCompanyAttendanceTimezone(companyId);

    return await preparePaginationResponse(StatusCodes.OK, req, res, settings, {
      total,
      page: page || 1,
      limit: limit || total,
      attendanceTimezone: attendanceTz,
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
