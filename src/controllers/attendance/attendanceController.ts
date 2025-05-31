import { Request, Response } from "express";
import { Attendance } from "../../models/attendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { findUserByCompany, getCompanyId } from "../../utils/helper/userHelper";
import { Types, PipelineStage } from "mongoose";
import mongoose from "mongoose";
import { LeaveStatus, LeaveType, UserType } from "../../utils/enum";
import { User } from "../../models/userModel";
import moment from "moment-timezone";
import {
  updateDailyAttendanceForCheckIn,
  updateDailyAttendanceForCheckOut,
} from "../../utils/helper/dailyAttendanceHelper";
import { throwError } from "../../utils/handler/errorHandler";

// Check in guard
const checkIn = async (req: Request, res: Response) => {
  try {
    const {
      schedulingId,
      deviceInfo,
      address,
      city,
      state,
      country,
      street,
      zipcode,
      countryId,
      stateId,
      cityId,
      coordinates,
    } = req.body;
    const userId = req.user._id.toString();
    const ipAddress = req.ip.split(":").pop();

    // Get current time in UTC
    const now = moment().utc();
    const startOfDay = now.clone().startOf("day").toDate();
    const endOfDay = now.clone().endOf("day").toDate();

    const scheduling = await Scheduling.findOne({
      _id: schedulingId,
      guardId: userId,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: endOfDay },
      toDate: { $gte: startOfDay },
    });

    if (!scheduling) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.No_active_scheduling",
        StatusCodes.BAD_REQUEST
      );
    }

    // Check if user already has an active check-in
    const existingAttendance = await Attendance.findOne({
      schedulingId: schedulingId,
      userId: userId,
      checkOut: null,
      autoCheckedOut: false,
      isDeleted: 0,
    });

    if (existingAttendance) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Already_checked_in",
        StatusCodes.BAD_REQUEST
      );
    }

    // Create new attendance record
    const attendance = new Attendance({
      userId: userId,
      schedulingId: schedulingId,
      checkIn: now.toDate(), // Use UTC time
      ipAddress,
      deviceInfo,
      checkInLocation: {
        address: {
          fullAddress: address,
          country,
          state,
          city,
          street,
          zipCode: zipcode,
        },
        countryId: countryId || null,
        stateId: stateId || null,
        cityId: cityId || null,
        location: coordinates
          ? {
            type: "Point",
            coordinates,
          }
          : undefined,
      },
      isDeleted: 0,
    });

    await attendance.save();

    // Create or update daily attendance record
    await updateDailyAttendanceForCheckIn(
      userId,
      schedulingId,
      scheduling.companyId,
      attendance._id,
      startOfDay
    );

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Check_in_successful",
      attendance
    );
  } catch (error: any) {
    console.error("Check-in error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Check out guard
const checkOut = async (req: Request, res: Response) => {
  try {
    const {
      attendanceId,
      deviceInfo,
      address,
      city,
      state,
      country,
      street,
      zipcode,
      countryId,
      stateId,
      cityId,
      coordinates,
    } = req.body;
    const userId = req.user._id.toString();
    const ipAddress = req.ip.split(":").pop();

    // Find active attendance record
    const attendance = await Attendance.findOne({
      _id: attendanceId,
      userId: userId,
      autoCheckedOut: false,
      checkOut: null,
      isDeleted: 0,
    });

    if (!attendance) {
      return await prepareErrorResponse(
        req,
        res,
        "attendance.No_active_check_in",
        StatusCodes.NOT_FOUND
      );
    }

    // Update attendance record with UTC check-out time
    attendance.checkOut = moment().utc().toDate();
    attendance.ipAddress = ipAddress || attendance.ipAddress;
    attendance.deviceInfo = deviceInfo || attendance.deviceInfo;
    attendance.checkOutLocation = {
      address: {
        fullAddress: address,
        country,
        state,
        city,
        street,
        zipCode: zipcode,
      },
      countryId: countryId || null,
      stateId: stateId || null,
      cityId: cityId || null,
      location: coordinates
        ? {
          type: "Point",
          coordinates,
        }
        : undefined,
    };

    await attendance.save();

    //Update daily attendance record if exists
    await updateDailyAttendanceForCheckOut(attendanceId);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Check_out_successful",
      attendance
    );
  } catch (error: any) {
    console.error("Check-out error:", error);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Manual attendance update (check-in/check-out)
const manualAttendance = async (req: Request, res: Response) => {
  try {
    const {
      type, // 1 for check-in, 2 for check-out
      attendanceId,
      time, // check-in or check-out time
    } = req.body;
    const companyId: any = await getCompanyId(req);
    const ipAddress = req.ip.split(":").pop();
    const userId: any = req.user._id.toString();

    // Find attendance record
    const attendance = await Attendance.findOne({
      _id: attendanceId,
      isDeleted: 0,
    });

    if (!attendance) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Record_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    // Verify guard belongs to company
    const guard = await User.findOne({
      _id: attendance.userId,
      companyId,
      userType: UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      return prepareErrorResponse(
        req,
        res,
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    if (type === 1) {
      // Update check-in
      const checkInTime = time
        ? moment(time).utc().toDate()
        : moment().utc().toDate();

      attendance.checkIn = checkInTime;
      attendance.ipAddress = ipAddress || attendance.ipAddress;
      attendance.manualCheckIn = true;
      attendance.manualCheckInBy = userId;

      await attendance.save();
      const startOfDay = moment(attendance.checkIn)
        .utc()
        .startOf("day")
        .toDate();

      // Update daily attendance
      await updateDailyAttendanceForCheckIn(
        guard._id.toString(),
        attendance.schedulingId.toString(),
        companyId,
        attendance._id.toString(),
        startOfDay
      );
      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_check_in_successful",
        attendance
      );
    } else if (type === 2) {
      // Update check-out
      const checkOutTime = time
        ? moment(time).utc().toDate()
        : moment().utc().toDate();

      attendance.checkOut = checkOutTime;
      attendance.ipAddress = ipAddress || attendance.ipAddress;
      attendance.manualCheckOut = true;
      attendance.manualCheckOutBy = userId;

      await attendance.save();

      // Update daily attendance
      await updateDailyAttendanceForCheckOut(attendanceId);

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_check_out_successful",
        attendance
      );
    }
  } catch (error: any) {
    console.error("Manual attendance update error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Helper function to check for time conflicts in attendance records
const checkAttendanceTimeConflict = async (
  guardId: string,
  checkInTime: Date,
  checkOutTime?: Date
): Promise<{ hasConflict: boolean }> => {
  try {
    const timeConflictQuery = {
      userId: guardId,
      isDeleted: 0,
      $or: [] as any[],
    };

    if (checkOutTime) {
      // If check-out time is provided, check for all possible conflicts
      timeConflictQuery.$or = [
        // Case 1: New check-in falls between existing check-in and check-out
        {
          $and: [
            { checkIn: { $lte: checkInTime } },
            {
              $or: [{ checkOut: { $gte: checkInTime } }, { checkOut: null }],
            },
          ],
        },
        // Case 2: New check-out falls between existing check-in and check-out
        {
          $and: [
            { checkIn: { $lte: checkOutTime } },
            {
              $or: [{ checkOut: { $gte: checkOutTime } }, { checkOut: null }],
            },
          ],
        },
        // Case 3: New attendance completely encompasses existing attendance
        {
          $and: [
            { checkIn: { $gte: checkInTime } },
            { checkIn: { $lte: checkOutTime } },
          ],
        },
      ];
    } else {
      // If only check-in time is provided, only check for check-in conflicts
      timeConflictQuery.$or = [
        {
          $and: [
            { checkIn: { $lte: checkInTime } },
            {
              $or: [{ checkOut: { $gte: checkInTime } }, { checkOut: null }],
            },
          ],
        },
      ];
    }

    const existingAttendance = await Attendance.findOne(timeConflictQuery).sort(
      { createdAt: -1 }
    );

    return {
      hasConflict: !!existingAttendance,
    };
  } catch (error) {
    console.error("Error checking attendance time conflict:", error);
    throw error;
  }
};

// Update createManualAttendance to use the new helper function
const createManualAttendance = async (req: Request, res: Response) => {
  try {
    const { guardId, schedulingId, checkInTime, checkOutTime } = req.body;
    const companyId: any = await getCompanyId(req);
    const ipAddress = req.ip.split(":").pop();
    const userId: any = req.user._id.toString();

    // Verify guard belongs to company
    const guard = await User.findOne({
      _id: guardId,
      companyId,
      userType: UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      return prepareErrorResponse(
        req,
        res,
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    // Convert input time to UTC or use current UTC time
    const startOfDay = moment(checkInTime).utc().startOf("day").toDate();
    const endOfDay = moment(checkInTime).utc().endOf("day").toDate();

    const scheduling = await Scheduling.findOne({
      _id: schedulingId,
      guardId: guardId,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: endOfDay },
      toDate: { $gte: startOfDay },
    });

    if (!scheduling) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.No_active_scheduling",
        StatusCodes.BAD_REQUEST
      );
    }

    // Check for time conflicts
    const { hasConflict } = await checkAttendanceTimeConflict(
      guardId,
      checkInTime,
      checkOutTime
    );

    if (hasConflict) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Time_conflict_exists",
        StatusCodes.BAD_REQUEST
      );
    }

    // Create new attendance record
    const attendance = new Attendance({
      userId: guardId,
      schedulingId: schedulingId,
      checkIn: checkInTime,
      checkOut: checkOutTime || null,
      ipAddress,
      isDeleted: 0,
      manualCheckIn: true,
      manualCheckInBy: userId,
      ...(checkOutTime && {
        manualCheckOut: true,
        manualCheckOutBy: userId,
      }),
    });

    await attendance.save();

    // Update daily attendance
    await updateDailyAttendanceForCheckIn(
      guardId,
      schedulingId,
      companyId,
      attendance._id,
      startOfDay
    );

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Manual_attendance_created_successfully",
      attendance
    );
  } catch (error: any) {
    console.error("Create manual attendance error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get attendance list
const getAttendanceList = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const guardId = req.query.guardId as string;
    let siteId;
    siteId = req.query.siteId as string;
    if (req.user.userType == UserType.SITES) {
      siteId = req.user._id;
    }

    interface MatchStage {
      isDeleted: number;
      checkIn?: {
        $gte?: Date;
        $lte?: Date;
      };
      userId?: mongoose.Types.ObjectId;
    }

    const matchStage: MatchStage = {
      isDeleted: 0,
    };

    // Add date range filter if provided
    if (fromDate || toDate) {
      matchStage.checkIn = {};
      if (fromDate) {
        const startDate = new Date(fromDate);
        startDate.setHours(0, 0, 0, 0);
        matchStage.checkIn.$gte = startDate;
      }
      if (toDate) {
        const endDate = new Date(toDate);
        endDate.setHours(23, 59, 59, 999);
        matchStage.checkIn.$lte = endDate;
      }
    }

    // Add guard filter if provided
    if (guardId && Types.ObjectId.isValid(guardId)) {
      matchStage.userId = new mongoose.Types.ObjectId(guardId);
    }

    const pipeline: PipelineStage[] = [
      // First lookup to get company's guards
      {
        $lookup: {
          from: "users",
          let: { attendanceUserId: "$userId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$attendanceUserId"] },
                    {
                      $eq: [
                        "$companyId",
                        new mongoose.Types.ObjectId(companyId),
                      ],
                    },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
          ],
          as: "guard",
        },
      },
      // Only keep records where guard exists (belongs to company)
      { $match: { "guard.0": { $exists: true } } },
      { $unwind: "$guard" },

      // Match stage for other filters
      { $match: matchStage },

      // Lookup scheduling details
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          as: "scheduling",
        },
      },
      { $unwind: { path: "$scheduling", preserveNullAndEmptyArrays: true } },
      // Add shift lookup
      {
        $lookup: {
          from: "shiftings",
          localField: "scheduling.shiftId",
          foreignField: "_id",
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      // Add site lookup
      {
        $lookup: {
          from: "users",
          localField: "scheduling.siteId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      ...(siteId && Types.ObjectId.isValid(siteId)
        ? [
          {
            $match: {
              "scheduling.siteId": new mongoose.Types.ObjectId(siteId),
            },
          },
        ]
        : []),

      // Add search filter if search term exists
      ...(search
        ? [
          {
            $match: {
              $or: [
                { "guard.name": { $regex: search, $options: "i" } },
                { "guard.email": { $regex: search, $options: "i" } },
                { "guard.mobile": { $regex: search, $options: "i" } },
                // { "scheduling.site.name": { $regex: search, $options: "i" } },
              ],
            },
          },
        ]
        : []),
      // Group by date and user
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$checkIn" } },
            userId: "$userId",
            schedulingId: "$schedulingId",
          },
          attendances: {
            $push: {
              _id: "$_id",
              checkIn: "$checkIn",
              checkOut: "$checkOut",
              ipAddress: "$ipAddress",
              deviceInfo: "$deviceInfo",
              autoCheckedOut: "$autoCheckedOut",
              manualCheckIn: "$manualCheckIn",
              manualCheckInBy: "$manualCheckInBy",
              manualCheckOut: "$manualCheckOut",
              manualCheckOutBy: "$manualCheckOutBy",
              checkInLocation: "$checkInLocation",
              checkOutLocation: "$checkOutLocation",
              createdAt: "$createdAt",
              updatedAt: "$updatedAt",
            },
          },
          guard: { $first: "$guard" },
          scheduling: { $first: "$scheduling" },
          shift: { $first: "$shift" },
          site: { $first: "$site" },
        },
      },
      {
        $project: {
          _id: 0,
          date: "$_id.date",
          userId: "$_id.userId",
          schedulingId: "$_id.schedulingId",
          attendances: 1,
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
            profileImage: "$guard.profileImage",
          },
          scheduling: {
            _id: "$scheduling._id",
            fromDate: "$scheduling.fromDate",
            toDate: "$scheduling.toDate",
            shiftId: "$scheduling.shiftId",
            siteId: "$scheduling.siteId",
          },
          shift: {
            _id: "$shift._id",
            shiftName: "$shift.shiftName",
            startTime: "$shift.startTime",
            endTime: "$shift.endTime",
          },
          site: {
            _id: "$site._id",
            name: "$site.name",
            address: "$site.address",
          },
        },
      },
      { $sort: { date: -1 } },
      {
        $facet: {
          data: [
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await Attendance.aggregate(pipeline);
    const groupedAttendances = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      groupedAttendances,
      {
        total,
        page: page || 1,
        limit: limit || total,
      }
    );
  } catch (error: any) {
    console.error("Get attendance list error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get my attendance list (guard)
const getGuardAttendanceList = async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();
    const companyId: any = await getCompanyId(req);
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    interface MatchStage {
      isDeleted: number;
      checkIn?: {
        $gte?: Date;
        $lte?: Date;
      };
      userId?: mongoose.Types.ObjectId;
    }

    const matchStage: MatchStage = {
      isDeleted: 0,
      userId: new mongoose.Types.ObjectId(userId),
    };

    // Add date range filter if provided
    if (fromDate || toDate) {
      matchStage.checkIn = {};
      if (fromDate) {
        const startDate = new Date(fromDate);
        startDate.setHours(0, 0, 0, 0);
        matchStage.checkIn.$gte = startDate;
      }
      if (toDate) {
        const endDate = new Date(toDate);
        endDate.setHours(23, 59, 59, 999);
        matchStage.checkIn.$lte = endDate;
      }
    }

    const pipeline: PipelineStage[] = [
      // First lookup to get company's guards
      {
        $lookup: {
          from: "users",
          let: { attendanceUserId: "$userId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$attendanceUserId"] },
                    {
                      $eq: [
                        "$companyId",
                        new mongoose.Types.ObjectId(companyId),
                      ],
                    },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
          ],
          as: "guard",
        },
      },
      // Only keep records where guard exists (belongs to company)
      { $match: { "guard.0": { $exists: true } } },
      { $unwind: "$guard" },

      // Match stage for other filters
      { $match: matchStage },

      // Lookup scheduling details
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          as: "scheduling",
        },
      },
      { $unwind: { path: "$scheduling", preserveNullAndEmptyArrays: true } },
      // Add shift lookup
      {
        $lookup: {
          from: "shiftings",
          localField: "scheduling.shiftId",
          foreignField: "_id",
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      // Add site lookup
      {
        $lookup: {
          from: "users",
          localField: "scheduling.siteId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      ...(search
        ? [
          {
            $match: {
              $or: [
                { "guard.name": { $regex: search, $options: "i" } },
                { "guard.email": { $regex: search, $options: "i" } },
                { "guard.mobile": { $regex: search, $options: "i" } },
                { "site.name": { $regex: search, $options: "i" } },
              ],
            },
          },
        ]
        : []),
      // Group by date and user
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$checkIn" } },
            userId: "$userId",
            schedulingId: "$schedulingId",
          },
          attendances: {
            $push: {
              _id: "$_id",
              checkIn: "$checkIn",
              checkOut: "$checkOut",
              ipAddress: "$ipAddress",
              deviceInfo: "$deviceInfo",
              autoCheckedOut: "$autoCheckedOut",
              manualCheckIn: "$manualCheckIn",
              manualCheckInBy: "$manualCheckInBy",
              manualCheckOut: "$manualCheckOut",
              manualCheckOutBy: "$manualCheckOutBy",
              checkInLocation: "$checkInLocation",
              checkOutLocation: "$checkOutLocation",
              createdAt: "$createdAt",
              updatedAt: "$updatedAt",
            },
          },
          guard: { $first: "$guard" },
          scheduling: { $first: "$scheduling" },
          shift: { $first: "$shift" },
          site: { $first: "$site" },
        },
      },
      {
        $project: {
          _id: 0,
          date: "$_id.date",
          userId: "$_id.userId",
          schedulingId: "$_id.schedulingId",
          attendances: 1,
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
            profileImage: "$guard.profileImage",
          },
          scheduling: {
            _id: "$scheduling._id",
            fromDate: "$scheduling.fromDate",
            toDate: "$scheduling.toDate",
            shiftId: "$scheduling.shiftId",
            siteId: "$scheduling.siteId",
          },
          shift: {
            _id: "$shift._id",
            shiftName: "$shift.shiftName",
            startTime: "$shift.startTime",
            endTime: "$shift.endTime",
          },
          site: {
            _id: "$site._id",
            name: "$site.name",
            address: "$site.address",
          },
        },
      },
      { $sort: { date: -1 } },
      {
        $facet: {
          data: [
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await Attendance.aggregate(pipeline);
    const groupedAttendances = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      groupedAttendances,
      {
        total,
        page: page || 1,
        limit: limit || total,
      }
    );
  } catch (error: any) {
    console.error("Get my attendance list error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get attendance summary
const getAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const guardId = req.query.guardId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    // Default to last 30 days if no date range provided
    const endDate = toDate ? new Date(toDate) : new Date();
    const startDate = fromDate
      ? new Date(fromDate)
      : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Set time to start and end of day
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    // Generate array of dates
    const dates = [];
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      dates.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }

    const pipeline: PipelineStage[] = [
      // First get all guards
      {
        $lookup: {
          from: "users",
          let: { companyId: new mongoose.Types.ObjectId(companyId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$companyId", "$$companyId"] },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                    ...(guardId && Types.ObjectId.isValid(guardId)
                      ? [
                        {
                          $eq: ["$_id", new mongoose.Types.ObjectId(guardId)],
                        },
                      ]
                      : []),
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
              },
            },
          ],
          as: "guards",
        },
      },
      { $unwind: "$guards" },

      // Get attendance records for each guard
      {
        $lookup: {
          from: "attendances",
          let: { guardId: "$guards._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$guardId"] },
                    { $eq: ["$isDeleted", 0] },
                    {
                      $and: [
                        { $gte: ["$checkIn", startDate] },
                        { $lte: ["$checkIn", endDate] },
                      ],
                    },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "schedulings",
                localField: "schedulingId",
                foreignField: "_id",
                as: "scheduling",
              },
            },
            {
              $unwind: {
                path: "$scheduling",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "shiftings",
                localField: "scheduling.shiftId",
                foreignField: "_id",
                as: "shift",
              },
            },
            { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
          ],
          as: "attendances",
        },
      },

      // Get leave records for each guard
      {
        $lookup: {
          from: "leaves",
          let: { guardId: "$guards._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$guardId"] },
                    { $eq: ["$status", 1] }, // Approved leaves
                    { $eq: ["$isDeleted", 0] },
                    {
                      $and: [
                        { $lte: ["$startDate", endDate] },
                        { $gte: ["$endDate", startDate] },
                      ],
                    },
                  ],
                },
              },
            },
          ],
          as: "leaves",
        },
      },

      // Get holiday records
      {
        $lookup: {
          from: "holidaysettings",
          let: { companyId: new mongoose.Types.ObjectId(companyId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$user", "$$companyId"] },
                    {
                      $and: [
                        { $gte: ["$date", startDate] },
                        { $lte: ["$date", endDate] },
                      ],
                    },
                  ],
                },
              },
            },
          ],
          as: "holidays",
        },
      },

      // Add dates array
      {
        $addFields: {
          dates: dates.map((date) => ({
            $dateToString: {
              format: "%Y-%m-%d",
              date: date,
            },
          })),
        },
      },

      // Unwind dates to create one record per date
      { $unwind: "$dates" },

      // Group by date and guard to get unique records
      {
        $group: {
          _id: {
            date: "$dates",
            userId: "$guards._id",
          },
          guard: { $first: "$guards" },
          attendances: {
            $push: {
              $filter: {
                input: "$attendances",
                as: "attendance",
                cond: {
                  $eq: [
                    {
                      $dateToString: {
                        format: "%Y-%m-%d",
                        date: "$$attendance.checkIn",
                      },
                    },
                    "$dates",
                  ],
                },
              },
            },
          },
          leaves: { $first: "$leaves" },
          holidays: { $first: "$holidays" },
        },
      },

      // Project final output
      {
        $project: {
          _id: 0,
          date: "$_id.date",
          userId: "$_id.userId",
          guard: {
            _id: "$guard._id",
            name: "$guard.name",
            email: "$guard.email",
            mobile: "$guard.mobile",
          },
          attendances: {
            $filter: {
              input: { $arrayElemAt: ["$attendances", 0] },
              as: "attendance",
              cond: { $ne: ["$$attendance", null] },
            },
          },
          leave: {
            $cond: {
              if: {
                $anyElementTrue: {
                  $map: {
                    input: "$leaves",
                    as: "leave",
                    in: {
                      $and: [
                        {
                          $lte: [
                            {
                              $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$$leave.startDate",
                              },
                            },
                            "$_id.date",
                          ],
                        },
                        {
                          $gte: [
                            {
                              $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$$leave.endDate",
                              },
                            },
                            "$_id.date",
                          ],
                        },
                      ],
                    },
                  },
                },
              },
              then: {
                $let: {
                  vars: {
                    matchedLeave: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$leaves",
                            as: "leave",
                            cond: {
                              $and: [
                                {
                                  $lte: [
                                    {
                                      $dateToString: {
                                        format: "%Y-%m-%d",
                                        date: "$$leave.startDate",
                                      },
                                    },
                                    "$_id.date",
                                  ],
                                },
                                {
                                  $gte: [
                                    {
                                      $dateToString: {
                                        format: "%Y-%m-%d",
                                        date: "$$leave.endDate",
                                      },
                                    },
                                    "$_id.date",
                                  ],
                                },
                              ],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: {
                    leaveType: "$$matchedLeave.leaveType",
                    startDate: "$$matchedLeave.startDate",
                    endDate: "$$matchedLeave.endDate",
                    durationType: "$$matchedLeave.durationType",
                    reason: "$$matchedLeave.reason",
                  },
                },
              },
              else: null,
            },
          },
          holiday: {
            $cond: {
              if: {
                $anyElementTrue: {
                  $map: {
                    input: "$holidays",
                    as: "holiday",
                    in: {
                      $eq: [
                        {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$$holiday.date",
                          },
                        },
                        "$_id.date",
                      ],
                    },
                  },
                },
              },
              then: {
                $let: {
                  vars: {
                    matchedHoliday: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: "$holidays",
                            as: "holiday",
                            cond: {
                              $eq: [
                                {
                                  $dateToString: {
                                    format: "%Y-%m-%d",
                                    date: "$$holiday.date",
                                  },
                                },
                                "$_id.date",
                              ],
                            },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: {
                    title: "$$matchedHoliday.title",
                    date: "$$matchedHoliday.date",
                  },
                },
              },
              else: null,
            },
          },
        },
      },
      { $sort: { date: -1, "guard.name": 1 } },
    ];

    const result = await Attendance.aggregate(pipeline);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Summary_fetched_successfully",
      result
    );
  } catch (error: any) {
    console.error("Get attendance summary error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get running attendance (active check-in without check-out)
const getRunningAttendance = async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();

    const pipeline: PipelineStage[] = [
      // Match active attendance
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          checkOut: null,
          autoCheckedOut: false,
          isDeleted: 0,
        },
      },
      // Lookup scheduling details
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          as: "scheduling",
        },
      },
      { $unwind: { path: "$scheduling", preserveNullAndEmptyArrays: true } },
      // Add shift lookup
      {
        $lookup: {
          from: "shiftings",
          localField: "scheduling.shiftId",
          foreignField: "_id",
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      // Add site lookup
      {
        $lookup: {
          from: "users",
          localField: "scheduling.siteId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      // Project final output
      {
        $project: {
          _id: 1,
          checkIn: 1,
          checkInLocation: 1,
          deviceInfo: 1,
          ipAddress: 1,
          manualCheckIn: 1,
          manualCheckInBy: 1,
          scheduling: {
            _id: "$scheduling._id",
            fromDate: "$scheduling.fromDate",
            toDate: "$scheduling.toDate",
            shiftId: "$scheduling.shiftId",
            siteId: "$scheduling.siteId",
          },
          shift: {
            _id: "$shift._id",
            shiftName: "$shift.shiftName",
            startTime: "$shift.startTime",
            endTime: "$shift.endTime",
          },
          site: {
            _id: "$site._id",
            name: "$site.name",
            address: "$site.address",
          },
        },
      },
    ];

    const [result] = await Attendance.aggregate(pipeline);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Running_attendance_fetched_successfully",
      result ? result : {}
    );
  } catch (error: any) {
    console.error("Get running attendance error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Get monthly attendance summary for payslip generation
const getMonthlyAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const month = parseInt(req.query.month as string);
    const year = parseInt(req.query.year as string);
    const guardId = req.query.guardId as string;

    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
      return throwError(
        "guard.Invalid_guard_id",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }

    const guard = await findUserByCompany(guardId, companyId, UserType.GUARD);
    if (!guard) throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

    // Validate month and year
    if (!month || !year || month < 1 || month > 12) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Invalid_month_or_year",
        StatusCodes.BAD_REQUEST
      );
    }

    // Calculate start and end dates for the month
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    const pipeline: PipelineStage[] = [
      // First get all guards
      {
        $lookup: {
          from: "users",
          let: { companyId: new mongoose.Types.ObjectId(companyId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$companyId", "$$companyId"] },
                    { $eq: ["$userType", UserType.GUARD] },
                    { $eq: ["$isDeleted", 0] },
                    ...(guardId && Types.ObjectId.isValid(guardId)
                      ? [
                        {
                          $eq: ["$_id", new mongoose.Types.ObjectId(guardId)],
                        },
                      ]
                      : []),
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
              },
            },
          ],
          as: "guards",
        },
      },
      { $unwind: "$guards" },

      // Get company availability settings
      {
        $lookup: {
          from: "availabilitysettings",
          let: { companyId: new mongoose.Types.ObjectId(companyId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [{ $eq: ["$user", "$$companyId"] }],
                },
              },
            },
          ],
          as: "availabilitySettings",
        },
      },
      { $unwind: "$availabilitySettings" },

      // Get daily attendance records
      {
        $lookup: {
          from: "dailyattendances",
          let: { guardId: "$guards._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$guardId", "$$guardId"] },
                    { $eq: ["$isDeleted", 0] },
                    { $gte: ["$date", startDate] },
                    { $lte: ["$date", endDate] },
                  ],
                },
              },
            },
          ],
          as: "dailyAttendances",
        },
      },

      // Get leave records
      {
        $lookup: {
          from: "leaves",
          let: { guardId: "$guards._id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$guardId"] },
                    { $eq: ["$status", LeaveStatus.APPROVED] },
                    { $eq: ["$isDeleted", 0] },
                    { $lte: ["$startDate", endDate] },
                    { $gte: ["$endDate", startDate] },
                  ],
                },
              },
            },
          ],
          as: "leaves",
        },
      },

      // Get holiday records
      {
        $lookup: {
          from: "holidaysettings",
          let: { companyId: new mongoose.Types.ObjectId(companyId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$user", "$$companyId"] },
                    { $gte: ["$date", startDate] },
                    { $lte: ["$date", endDate] },
                  ],
                },
              },
            },
          ],
          as: "holidays",
        },
      },

      // Group by guard ID to avoid duplicates
      {
        $group: {
          _id: "$guards._id",
          guard: { $first: "$guards" },
          availabilitySettings: { $first: "$availabilitySettings" },
          dailyAttendances: { $first: "$dailyAttendances" },
          leaves: { $first: "$leaves" },
          holidays: { $first: "$holidays" },
        },
      },

      // Get payroll settings
      {
        $lookup: {
          from: "payrollsettings",
          let: {
            guardId: "$guard._id",
            companyId: new mongoose.Types.ObjectId(companyId),
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$guard", "$$guardId"] },
                    { $eq: ["$company", "$$companyId"] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                basicWage: 1,
                grossWage: 1,
                netWage: 1,
                hourlyWage: 1,
                overTimeWage: 1,
                bankDetails: 1,
                attachments: 1,
              },
            },
          ],
          as: "payrollSetting",
        },
      },
      {
        $unwind: { path: "$payrollSetting", preserveNullAndEmptyArrays: true },
      },

      // Get scheduling details for overtime
      // {
      //   $lookup: {
      //     from: "schedulings",
      //     let: { guardId: "$guard._id" },
      //     pipeline: [
      //       {
      //         $match: {
      //           $expr: {
      //             $and: [
      //               { $eq: ["$guardId", "$$guardId"] },
      //               { $eq: ["$isCancel", 1] },
      //               { $eq: ["$isDeleted", 0] },
      //               { $lte: ["$fromDate", endDate] },
      //               { $gte: ["$toDate", startDate] },
      //             ],
      //           },
      //         },
      //       },
      //       {
      //         $lookup: {
      //           from: "shiftings",
      //           localField: "shiftId",
      //           foreignField: "_id",
      //           as: "shift",
      //         },
      //       },
      //       { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      //       {
      //         $lookup: {
      //           from: "users",
      //           localField: "siteId",
      //           foreignField: "_id",
      //           as: "site",
      //         },
      //       },
      //       { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      //     ],
      //     as: "schedulingRecords",
      //   },
      // },

      // Calculate summary
      {
        $addFields: {
          summary: {
            // total working days calculation
            totalWorkingDays: {
              $let: {
                vars: {
                  daysInMonth: {
                    $dayOfMonth: endDate,
                  },
                  workingDays: {
                    $reduce: {
                      input: { $range: [0, { $dayOfMonth: endDate }] },
                      initialValue: 0,
                      in: {
                        $add: [
                          "$$value",
                          {
                            $cond: {
                              if: {
                                $and: [
                                  {
                                    $in: [
                                      {
                                        $subtract: [
                                          {
                                            $dayOfWeek: {
                                              $dateAdd: {
                                                startDate: startDate,
                                                unit: "day",
                                                amount: "$$this",
                                              },
                                            },
                                          },
                                          1,
                                        ],
                                      },
                                      "$availabilitySettings.days",
                                    ],
                                  },
                                  {
                                    $not: {
                                      $in: [
                                        {
                                          $dateAdd: {
                                            startDate: startDate,
                                            unit: "day",
                                            amount: "$$this",
                                          },
                                        },
                                        {
                                          $map: {
                                            input: "$holidays",
                                            as: "holiday",
                                            in: "$$holiday.date",
                                          },
                                        },
                                      ],
                                    },
                                  },
                                ],
                              },
                              then: 1,
                              else: 0,
                            },
                          },
                        ],
                      },
                    },
                  },
                },
                in: "$$workingDays",
              },
            },
            // total present days calculation
            totalPresentDays: {
              $size: {
                $filter: {
                  input: "$dailyAttendances",
                  as: "attendance",
                  cond: { $eq: ["$$attendance.status", 1] }, // Present days
                },
              },
            },
            // All leaves calculation
            leaves: {
              $let: {
                vars: {
                  filteredLeaves: {
                    $filter: {
                      input: "$leaves",
                      as: "leave",
                      cond: {
                        $and: [
                          { $eq: ["$$leave.isDeleted", 0] },
                          { $eq: ["$$leave.status", LeaveStatus.APPROVED] },
                          { $lte: ["$$leave.startDate", endDate] },
                          { $gte: ["$$leave.endDate", startDate] },
                        ],
                      },
                    },
                  },
                },
                in: {
                  paid: {
                    $sum: {
                      $map: {
                        input: {
                          $filter: {
                            input: "$$filteredLeaves",
                            as: "l",
                            cond: { $eq: ["$$l.leaveType", LeaveType.PAID] },
                          },
                        },
                        as: "l",
                        in: "$$l.totalDays",
                      },
                    },
                  },
                  unpaid: {
                    $sum: {
                      $map: {
                        input: {
                          $filter: {
                            input: "$$filteredLeaves",
                            as: "l",
                            cond: { $eq: ["$$l.leaveType", LeaveType.UNPAID] },
                          },
                        },
                        as: "l",
                        in: "$$l.totalDays",
                      },
                    },
                  },
                  compOffs: {
                    $sum: {
                      $map: {
                        input: {
                          $filter: {
                            input: "$$filteredLeaves",
                            as: "l",
                            cond: {
                              $eq: ["$$l.leaveType", LeaveType.COMP_OFFS],
                            },
                          },
                        },
                        as: "l",
                        in: "$$l.totalDays",
                      },
                    },
                  },
                  floater: {
                    $sum: {
                      $map: {
                        input: {
                          $filter: {
                            input: "$$filteredLeaves",
                            as: "l",
                            cond: { $eq: ["$$l.leaveType", LeaveType.FLOATER] },
                          },
                        },
                        as: "l",
                        in: "$$l.totalDays",
                      },
                    },
                  },
                },
              },
            },
            // total holidays calculation
            totalLeaves: {
              $sum: {
                $map: {
                  input: {
                    $filter: {
                      input: "$leaves",
                      as: "leave",
                      cond: {
                        $and: [
                          { $eq: ["$$leave.isDeleted", 0] },
                          { $eq: ["$$leave.status", LeaveStatus.APPROVED] }, // Only approved leaves
                          { $lte: ["$$leave.startDate", endDate] },
                          { $gte: ["$$leave.endDate", startDate] },
                        ],
                      },
                    },
                  },
                  as: "leave",
                  in: "$$leave.totalDays",
                },
              },
            },
            // total holidays calculation
            totalHolidays: { $size: "$holidays" },
            // total gross minutes calculation
            totalGrossMinutes: {
              $sum: "$dailyAttendances.grossMinutes",
            },
            // total effective minutes calculation
            totalEffectiveMinutes: {
              $sum: "$dailyAttendances.effectiveMinutes",
            },
            // total overtime minutes calculation
            overtimeMinutes: {
              $sum: {
                $map: {
                  input: "$dailyAttendances",
                  as: "attendance",
                  in: {
                    $cond: {
                      if: {
                        $gt: [
                          "$$attendance.effectiveMinutes",
                          "$$attendance.grossMinutes",
                        ],
                      },
                      then: {
                        $subtract: [
                          "$$attendance.effectiveMinutes",
                          "$$attendance.grossMinutes",
                        ],
                      },
                      else: 0,
                    },
                  },
                },
              },
            },
            // overtimeDetails: {
            //   $filter: {
            //     input: {
            //       $map: {
            //         input: "$dailyAttendances",
            //         as: "attendance",
            //         in: {
            //           $let: {
            //             vars: {
            //               matchedSchedule: {
            //                 $first: {
            //                   $filter: {
            //                     input: "$schedulingRecords",
            //                     as: "schedule",
            //                     cond: {
            //                       $and: [
            //                         { $lte: ["$$schedule.fromDate", "$$attendance.date"] },
            //                         { $gte: ["$$schedule.toDate", "$$attendance.date"] }
            //                       ]
            //                     },
            //                   },
            //                 },
            //               },
            //               overtime: {
            //                 $cond: {
            //                   if: {
            //                     $gt: [
            //                       "$$attendance.effectiveMinutes",
            //                       "$$attendance.grossMinutes",
            //                     ],
            //                   },
            //                   then: {
            //                     $subtract: [
            //                       "$$attendance.effectiveMinutes",
            //                       "$$attendance.grossMinutes",
            //                     ],
            //                   },
            //                   else: 0,
            //                 },
            //               },
            //             },
            //             in: {
            //               $cond: {
            //                 if: { $gt: ["$$overtime", 0] },
            //                 then: {
            //                   date: "$$attendance.date",
            //                   overtimeMinutes: "$$overtime",
            //                   scheduling: {
            //                     _id: "$$matchedSchedule._id",
            //                     shift: {
            //                       _id: "$$matchedSchedule.shift._id",
            //                       shiftName: "$$matchedSchedule.shift.shiftName",
            //                       startTime: "$$matchedSchedule.shift.startTime",
            //                       endTime: "$$matchedSchedule.shift.endTime",
            //                       duration: "$$matchedSchedule.shift.duration"
            //                     },
            //                     site: {
            //                       _id: "$$matchedSchedule.site._id",
            //                       name: "$$matchedSchedule.site.name",
            //                       address: "$$matchedSchedule.site.address"
            //                     },
            //                     fromDate: "$$matchedSchedule.fromDate",
            //                     toDate: "$$matchedSchedule.toDate",
            //                   },
            //                   attendance: {
            //                     status: "$$attendance.status",
            //                     type: "$$attendance.type",
            //                     grossMinutes: "$$attendance.grossMinutes",
            //                     effectiveMinutes: "$$attendance.effectiveMinutes",
            //                     notes: "$$attendance.notes",
            //                   }
            //                 },
            //                 else: null,
            //               },
            //             },
            //           },
            //         },
            //       },
            //     },
            //     as: "ot",
            //     cond: { $ne: ["$$ot", null] },
            //   },
            // },
          },
        },
      },

      {
        $addFields: {
          payrollSummary: {
            // total wage calculation
            totalWage: {
              $round: [
                {
                  $add: [
                    { $ifNull: ["$payrollSetting.basicWage", 0] },
                    { $ifNull: ["$payrollSetting.grossWage", 0] },
                    { $ifNull: ["$payrollSetting.netWage", 0] },
                  ],
                },
                2,
              ],
            },
            // per day wage calculation
            perDayWage: {
              $round: [
                {
                  $cond: [
                    { $gt: ["$summary.totalWorkingDays", 0] },
                    {
                      $divide: [
                        {
                          $add: [
                            { $ifNull: ["$payrollSetting.basicWage", 0] },
                            { $ifNull: ["$payrollSetting.grossWage", 0] },
                            { $ifNull: ["$payrollSetting.netWage", 0] },
                          ],
                        },
                        "$summary.totalWorkingDays",
                      ],
                    },
                    0,
                  ],
                },
                2,
              ],
            },
            // per hour wage calculation
            unpaidLeaveCut: {
              $round: [
                {
                  $cond: [
                    {
                      $and: [
                        "$summary.leaves.unpaid",
                        { $gt: ["$summary.totalWorkingDays", 0] },
                      ],
                    },
                    {
                      $multiply: [
                        "$summary.leaves.unpaid",
                        {
                          $divide: [
                            {
                              $add: [
                                { $ifNull: ["$payrollSetting.basicWage", 0] },
                                { $ifNull: ["$payrollSetting.grossWage", 0] },
                                { $ifNull: ["$payrollSetting.netWage", 0] },
                              ],
                            },
                            "$summary.totalWorkingDays",
                          ],
                        },
                      ],
                    },
                    0,
                  ],
                },
                2,
              ],
            },
            // overtime amount calculation
            overTimeAmount: {
              $round: [
                {
                  $divide: [
                    {
                      $multiply: [
                        { $ifNull: ["$summary.overtimeMinutes", 0] },
                        {
                          $multiply: [
                            { $ifNull: ["$payrollSetting.hourlyWage", 0] },
                            { $ifNull: ["$payrollSetting.overTimeWage", 1] },
                          ],
                        },
                      ],
                    },
                    60,
                  ],
                },
                2,
              ],
            },
          },
        },
      },
      {
        $addFields: {
          "payrollSummary.finalPay": {
            $round: [
              {
                $subtract: [
                  {
                    $add: [
                      { $ifNull: ["$payrollSummary.totalWage", 0] },
                      { $ifNull: ["$payrollSummary.overTimeAmount", 0] },
                    ],
                  },
                  { $ifNull: ["$payrollSummary.unpaidLeaveCut", 0] },
                ],
              },
              2,
            ],
          },
        },
      },

      // Project final output
      {
        $project: {
          _id: 0,
          guard: 1,
          summary: 1,
          payrollSetting: 1,
          payrollSummary: 1,
          // dailyAttendances: {
          //   $map: {
          //     input: "$dailyAttendances",
          //     as: "attendance",
          //     in: {
          //       date: "$$attendance.date",
          //       status: "$$attendance.status",
          //       type: "$$attendance.type",
          //       grossMinutes: "$$attendance.grossMinutes",
          //       effectiveMinutes: "$$attendance.effectiveMinutes",
          //       notes: "$$attendance.notes",
          //     },
          //   },
          // },
        },
      },
      { $sort: { "guard.name": 1 } },
    ];

    const [result] = await Attendance.aggregate(pipeline);

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Monthly_summary_fetched_successfully",
      result ? result : {}
    );
  } catch (error: any) {
    console.error("Get monthly attendance summary error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  checkIn,
  checkOut,
  manualAttendance,
  createManualAttendance,
  getAttendanceList,
  getGuardAttendanceList,
  getAttendanceSummary,
  getRunningAttendance,
  getMonthlyAttendanceSummary,
};
