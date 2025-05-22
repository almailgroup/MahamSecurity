import { Request, Response } from "express";
import { Attendance } from "../../models/attendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { StatusCodes } from "http-status-codes";
import {
  prepareErrorResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";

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
    console.log({ userId });

    // Check if guard has active scheduling
    const scheduling = await Scheduling.findOne({
      _id: schedulingId,
      guardId: userId,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: new Date() },
      toDate: { $gte: new Date() },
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
      checkIn: new Date(),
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

    // Update attendance record with check-out details
    attendance.checkOut = new Date();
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

export default {
  checkIn,
  checkOut,
};
