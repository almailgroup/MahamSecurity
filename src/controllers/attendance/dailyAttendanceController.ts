import { Request, Response } from "express";
import { Types, PipelineStage } from "mongoose";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { DailyAttendanceType, UserType } from "../../utils/enum";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import moment from "moment-timezone";

const getDailyAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const tz = await getCompanyAttendanceTimezone(companyId);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const guardId = req.query.guardId as string;
    const status = req.query.status as string;
    let siteId = req.query.siteId as string;
    if (req.user.userType === UserType.SITES) {
      siteId = req.user._id.toString();
    }

    const endDate = toDate
      ? moment
          .tz(moment(toDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz)
          .endOf("day")
          .toDate()
      : moment.tz(tz).endOf("day").toDate();
    const startDate = fromDate
      ? moment
          .tz(moment(fromDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz)
          .startOf("day")
          .toDate()
      : moment.tz(moment(endDate).valueOf(), tz).subtract(30, "days").startOf("day").toDate();

    const matchStage: any = {
      companyId: new Types.ObjectId(companyId),
      date: { $gte: startDate, $lte: endDate },
      isActive: 1,
      isDeleted: 0,
    };

    if (guardId && Types.ObjectId.isValid(guardId)) {
      matchStage.guardId = new Types.ObjectId(guardId);
    }

    if (status) {
      matchStage.status = Number(status);
    }

    const pipeline: PipelineStage[] = [
      { $match: matchStage },
      {
        $lookup: {
          from: "users",
          let: { attendanceGuardId: "$guardId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$attendanceGuardId"] },
                    { $eq: ["$companyId", new Types.ObjectId(companyId)] },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $match: { "guard.0": { $exists: true } } },
      { $unwind: "$guard" },
      {
        $lookup: {
          from: "leaves",
          localField: "leaveId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                leaveDate: 1,
                leaveType: 1,
                totalDays: 1,
                reason: 1,
                status: 1,
              },
            },
          ],
          as: "leave",
        },
      },
      {
        $lookup: {
          from: "holidaysettings",
          localField: "holidayId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                title: 1,
                date: 1,
              },
            },
          ],
          as: "holiday",
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "scheduleId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                fromDate: 1,
                toDate: 1,
                siteId: 1,
                shiftId: 1,
              },
            },
          ],
          as: "schedule",
        },
      },
      {
        $lookup: {
          from: "shiftings",
          localField: "schedule.shiftId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                shiftName: 1,
                startTime: 1,
                endTime: 1,
              },
            },
          ],
          as: "shifting",
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "schedule.siteId",
          foreignField: "_id",
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$userType", UserType.SITES] },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                address: 1,
              },
            },
          ],
          as: "site",
        },
      },
      ...(siteId && Types.ObjectId.isValid(siteId)
        ? [
            {
              $match: {
                "schedule.siteId": new Types.ObjectId(siteId),
              },
            },
          ]
        : []),
      {
        $lookup: {
          from: "attendances",
          let: { attendanceIds: "$attendanceIds" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $isArray: "$$attendanceIds" },
                    { $in: ["$_id", "$$attendanceIds"] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                checkIn: 1,
                checkOut: 1,
                checkInLocation: 1,
                checkOutLocation: 1,
                manualCheckIn: 1,
                manualCheckOut: 1,
                autoCheckedOut: 1,
                selfieVerifications: 1,
                checkOutSelfieVerifications: 1
              },
            },
          ],
          as: "attendances",
        },
      },
      {
        $lookup: {
          from: "guards",
          localField: "guardId",
          foreignField: "user",
          as: "guardUser",
        },
      },
      { $unwind: { path: "$guardUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "weekoffplans",
          localField: "guardUser._id",
          foreignField: "guard",
          as: "weekoffPlans",
        },
      },
      {
        $addFields: {
          isWeekoffDate: {
            $gt: [
              {
                $size: {
                  $filter: {
                    input: {
                      $reduce: {
                        input: "$weekoffPlans",
                        initialValue: [],
                        in: {
                          $concatArrays: [
                            "$$value",
                            { $ifNull: ["$$this.weekoffDates", []] },
                          ],
                        },
                      },
                    },
                    as: "weekoffDate",
                    cond: {
                      $eq: [
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$$weekoffDate",
                            timezone: "UTC",
                          },
                        },
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$date",
                            timezone: "UTC",
                          },
                        },
                      ],
                    },
                  },
                },
              },
              0,
            ],
          },
        },
      },
      {
        $project: {
          _id: 1,
          date: 1,
          status: 1,
          autoAttendanceStatus: {
            $cond: ["$isWeekoffDate", 5, "$autoAttendanceStatus"],
          },
          type: 1,
          notes: 1,
          effectiveMinutes: 1,
          grossMinutes: 1,
          guard: 1,
          leave: { $arrayElemAt: ["$leave", 0] },
          holiday: { $arrayElemAt: ["$holiday", 0] },
          schedule: { $arrayElemAt: ["$schedule", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          shifting: { $arrayElemAt: ["$shifting", 0] },
          attendances: 1,
          weekoffPlans: 1,
        },
      },
      { $sort: { date: -1 } },
      {
        $facet: {
          data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await DailyAttendance.aggregate(pipeline);
    const attendances = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, attendances, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    console.error("Get daily attendance summary error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const updateDailyAttendanceStatus = async (req: Request, res: Response) => {
  try {
    const { attendanceId } = req.params;
    const { status, notes } = req.body;

    const updateData: any = {
      status: Number(status),
      type: DailyAttendanceType.MANUAL,
    };

    if (notes) updateData.notes = notes;

    const attendance = await DailyAttendance.findByIdAndUpdate(
      attendanceId,
      { $set: updateData },
      { new: true }
    );

    if (!attendance) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Record_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Status_updated_successfully",
      attendance
    );
  } catch (error: any) {
    console.error("Update daily attendance status error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const getDailyAttendanceDetails = async (req: Request, res: Response) => {
  try {
    const { attendanceId } = req.query;
    const companyId: any = await getCompanyId(req);

    const pipeline: PipelineStage[] = [
      {
        $match: {
          _id: new Types.ObjectId(attendanceId as string),
        },
      },
      {
        $lookup: {
          from: "users",
          let: { attendanceGuardId: "$guardId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$attendanceGuardId"] },
                    { $eq: ["$companyId", new Types.ObjectId(companyId)] },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $match: { "guard.0": { $exists: true } } },
      { $unwind: "$guard" },
      {
        $lookup: {
          from: "leaves",
          localField: "leaveId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                leaveType: 1,
                leaveDate: 1,
                totalDays: 1,
                reason: 1,
                status: 1,
              },
            },
          ],
          as: "leave",
        },
      },
      {
        $lookup: {
          from: "holidaysettings",
          localField: "holidayId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                title: 1,
                date: 1,
              },
            },
          ],
          as: "holiday",
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "scheduleId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                fromDate: 1,
                toDate: 1,
                siteId: 1,
                shiftId: 1,
              },
            },
          ],
          as: "schedule",
        },
      },
      {
        $lookup: {
          from: "shiftings",
          localField: "schedule.shiftId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                shiftName: 1,
                startTime: 1,
                endTime: 1,
              },
            },
          ],
          as: "shifting",
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "schedule.siteId",
          foreignField: "_id",
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$userType", UserType.SITES] },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                address: 1,
              },
            },
          ],
          as: "site",
        },
      },
      {
        $lookup: {
          from: "attendances",
          let: { attendanceIds: "$attendanceIds" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $isArray: "$$attendanceIds" },
                    { $in: ["$_id", "$$attendanceIds"] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                checkIn: 1,
                checkOut: 1,
                checkInLocation: 1,
                checkOutLocation: 1,
                manualCheckIn: 1,
                manualCheckOut: 1,
                autoCheckedOut: 1,
              },
            },
          ],
          as: "attendances",
        },
      },
      {
        $lookup: {
          from: "guards",
          localField: "guardId",
          foreignField: "user",
          as: "guardUser",
        },
      },
      { $unwind: { path: "$guardUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "weekoffplans",
          localField: "guardUser._id",
          foreignField: "guard",
          as: "weekoffPlans",
        },
      },
      {
        $addFields: {
          isWeekoffDate: {
            $gt: [
              {
                $size: {
                  $filter: {
                    input: {
                      $reduce: {
                        input: "$weekoffPlans",
                        initialValue: [],
                        in: {
                          $concatArrays: [
                            "$$value",
                            { $ifNull: ["$$this.weekoffDates", []] },
                          ],
                        },
                      },
                    },
                    as: "weekoffDate",
                    cond: {
                      $eq: [
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$$weekoffDate",
                            timezone: "UTC",
                          },
                        },
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$date",
                            timezone: "UTC",
                          },
                        },
                      ],
                    },
                  },
                },
              },
              0,
            ],
          },
        },
      },
      {
        $project: {
          _id: 1,
          date: 1,
          status: 1,
          autoAttendanceStatus: {
            $cond: ["$isWeekoffDate", 5, "$autoAttendanceStatus"],
          },
          type: 1,
          notes: 1,
          effectiveMinutes: 1,
          grossMinutes: 1,
          guard: 1,
          leave: { $arrayElemAt: ["$leave", 0] },
          holiday: { $arrayElemAt: ["$holiday", 0] },
          schedule: { $arrayElemAt: ["$schedule", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          shifting: { $arrayElemAt: ["$shifting", 0] },
          attendances: 1,
          weekoffPlans: 1,
        },
      },
      { $sort: { date: -1 } },
    ];

    const [attendance] = await DailyAttendance.aggregate(pipeline);

    if (!attendance) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Record_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Record_found",
      attendance
    );
  } catch (error: any) {
    console.error("Get daily attendance details error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const getGuardDailyAttendance = async (req: Request, res: Response) => {
  try {
    const guardId = req.user._id.toString();
    const companyId = await getCompanyId(req);
    const tz = await getCompanyAttendanceTimezone(String(companyId));
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const status = req.query.status as string;

    const endDate = toDate
      ? moment
          .tz(moment(toDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz)
          .endOf("day")
          .toDate()
      : moment.tz(tz).endOf("day").toDate();
    const startDate = fromDate
      ? moment
          .tz(moment(fromDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz)
          .startOf("day")
          .toDate()
      : moment.tz(moment(endDate).valueOf(), tz).subtract(30, "days").startOf("day").toDate();
    const matchStage: any = {
      guardId: new Types.ObjectId(guardId),
      date: { $gte: startDate, $lte: endDate },
      isActive: 1,
      isDeleted: 0,
    };

    if (status) {
      matchStage.status = Number(status);
    }

    const pipeline: PipelineStage[] = [
      { $match: matchStage },
      {
        $lookup: {
          from: "leaves",
          localField: "leaveId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                leaveType: 1,
                leaveDate: 1,
                totalDays: 1,
                reason: 1,
                status: 1,
              },
            },
          ],
          as: "leave",
        },
      },
      {
        $lookup: {
          from: "holidaysettings",
          localField: "holidayId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                title: 1,
                date: 1,
              },
            },
          ],
          as: "holiday",
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "scheduleId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                fromDate: 1,
                toDate: 1,
                siteId: 1,
                shiftId: 1,
              },
            },
          ],
          as: "schedule",
        },
      },
      {
        $lookup: {
          from: "shiftings",
          localField: "schedule.shiftId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                shiftName: 1,
                startTime: 1,
                endTime: 1,
              },
            },
          ],
          as: "shifting",
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "schedule.siteId",
          foreignField: "_id",
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$userType", UserType.SITES] },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                address: 1,
              },
            },
          ],
          as: "site",
        },
      },
      {
        $lookup: {
          from: "attendances",
          let: { attendanceIds: "$attendanceIds" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $isArray: "$$attendanceIds" },
                    { $in: ["$_id", "$$attendanceIds"] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                checkIn: 1,
                checkOut: 1,
                checkInLocation: 1,
                checkOutLocation: 1,
                manualCheckIn: 1,
                manualCheckOut: 1,
                autoCheckedOut: 1,
              },
            },
          ],
          as: "attendances",
        },
      },
      {
        $lookup: {
          from: "guards",
          localField: "guardId",
          foreignField: "user",
          as: "guardUser",
        },
      },
      { $unwind: { path: "$guardUser", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "weekoffplans",
          localField: "guardUser._id",
          foreignField: "guard",
          as: "weekoffPlans"
        },
      },
      {
        $addFields: {
          isWeekoffDate: {
            $gt: [
              {
                $size: {
                  $filter: {
                    input: {
                      $reduce: {
                        input: "$weekoffPlans",
                        initialValue: [],
                        in: {
                          $concatArrays: [
                            "$$value",
                            { $ifNull: ["$$this.weekoffDates", []] },
                          ],
                        },
                      },
                    },
                    as: "weekoffDate",
                    cond: {
                      $eq: [
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$$weekoffDate",
                            timezone: "UTC",
                          },
                        },
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$date",
                            timezone: "UTC",
                          },
                        },
                      ],
                    },
                  },
                },
              },
              0,
            ],
          },
        },
      },
      {
        $project: {
          _id: 1,
          date: 1,
          status: 1,
          autoAttendanceStatus: {
            $cond: ["$isWeekoffDate", 5, "$autoAttendanceStatus"],
          },
          type: 1,
          checkIn: 1,
          checkOut: 1,
          effectiveMinutes: 1,
          grossMinutes: 1,
          leave: { $arrayElemAt: ["$leave", 0] },
          holiday: { $arrayElemAt: ["$holiday", 0] },
          schedule: { $arrayElemAt: ["$schedule", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          shifting: { $arrayElemAt: ["$shifting", 0] },
          attendances: 1,
          weekoffPlans: 1,
        },
      },
      { $sort: { date: -1 } },
      {
        $facet: {
          data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await DailyAttendance.aggregate(pipeline);
    const attendances = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    console.log("respnse : ",  attendances)
    return preparePaginationResponse(StatusCodes.OK, req, res, attendances, {
      total,
      page: page || 1,
      limit: limit || total,
    });

  } catch (error: any) {
    console.error("Get guard daily attendance error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  getDailyAttendanceSummary,
  updateDailyAttendanceStatus,
  getDailyAttendanceDetails,
  getGuardDailyAttendance,
};
