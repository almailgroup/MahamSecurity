import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  UserType,
} from "../../utils/enum";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import {
  markDailyAttendanceAbsentForDate,
  updateDailyAttendanceForCheckIn,
  updateDailyAttendanceForCheckOut,
} from "../../utils/helper/dailyAttendanceHelper";
import { sendAttendanceApprovalGrantedNotification } from "../../utils/helper/notificationHelper";
import newPayrollController from "../payroll/newPayrollController";
import { UserPayload } from "../../utils/interface/user";

const listAttendanceApprovals = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user as UserPayload;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const status = req.query.status
      ? parseInt(req.query.status as string)
      : AttendanceApprovalStatus.PENDING;

    const match: Record<string, unknown> = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      status,
      isDeleted: 0,
    };

    if (userType === UserType.SITES) {
      match.siteId = new mongoose.Types.ObjectId(String(userId));
    }

    const [rows, total] = await Promise.all([
      AttendanceApproval.aggregate([
        { $match: match },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: "users",
            localField: "guardId",
            foreignField: "_id",
            as: "guard",
          },
        },
        { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            attendanceId: 1,
            guardId: 1,
            siteId: 1,
            schedulingId: 1,
            type: 1,
            status: 1,
            scheduledTime: 1,
            actualTime: 1,
            graceMinutes: 1,
            minutesDeviation: 1,
            siteApprovedBy: 1,
            siteApprovedAt: 1,
            companyApprovedBy: 1,
            companyApprovedAt: 1,
            rejectedBy: 1,
            rejectionReason: 1,
            rejectedAt: 1,
            createdAt: 1,
            "guard.name": 1,
            "guard.email": 1,
            "guard.profileImage": 1,
          },
        },
      ]),
      AttendanceApproval.countDocuments(match),
    ]);

    return preparePaginationResponse(StatusCodes.OK, req, res, rows, {
      total,
      page,
      limit,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const getAttendanceApprovalDetail = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user as UserPayload;
    const approvalRequestId = req.query.approvalRequestId as string;

    if (!approvalRequestId || !mongoose.Types.ObjectId.isValid(approvalRequestId)) {
      return prepareErrorResponse(req, res, "attendance.Invalid_approval_request_id", StatusCodes.BAD_REQUEST);
    }

    const match: Record<string, unknown> = {
      _id: new mongoose.Types.ObjectId(approvalRequestId),
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    };
    if (userType === UserType.SITES) {
      match.siteId = new mongoose.Types.ObjectId(String(userId));
    }

    const [approval] = await AttendanceApproval.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          attendanceId: 1,
          guardId: 1,
          siteId: 1,
          schedulingId: 1,
          type: 1,
          status: 1,
          scheduledTime: 1,
          actualTime: 1,
          graceMinutes: 1,
          minutesDeviation: 1,
          siteApprovedBy: 1,
          siteApprovedAt: 1,
          companyApprovedBy: 1,
          companyApprovedAt: 1,
          rejectedBy: 1,
          rejectionReason: 1,
          rejectedAt: 1,
          createdAt: 1,
          "guard.name": 1,
          "guard.email": 1,
          "guard.profileImage": 1,
        },
      },
    ]);

    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_detail_fetched", approval);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const finalizeApprovedRequest = async (
  approval: mongoose.HydratedDocument<any>,
  attendance: mongoose.HydratedDocument<any>
) => {
  const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
  const zone = resolveAttendanceZone(companyTz);
  const refInstant = approval.type === AttendanceApprovalType.LATE_CHECK_IN
    ? attendance.checkIn
    : attendance.checkOut;
  const startOfDay = moment.tz(moment(refInstant).valueOf(), zone).startOf("day").toDate();
  const endOfDay = moment.tz(moment(refInstant).valueOf(), zone).endOf("day").toDate();

  approval.status = AttendanceApprovalStatus.APPROVED;
  await approval.save();

  attendance.isAttendanceCounted = true;

  if (approval.type === AttendanceApprovalType.LATE_CHECK_IN) {
    attendance.checkInApprovalStatus = AttendanceApprovalStatus.APPROVED;
    await attendance.save();
    await updateDailyAttendanceForCheckIn(
      approval.guardId.toString(),
      approval.schedulingId.toString(),
      approval.companyId,
      attendance._id,
      startOfDay,
      endOfDay
    );
  } else {
    attendance.checkOutApprovalStatus = AttendanceApprovalStatus.APPROVED;
    await attendance.save();
    await updateDailyAttendanceForCheckOut(attendance._id, startOfDay, endOfDay);
    await newPayrollController.updateSalaryForAttendance(attendance);
  }
};

const approveAttendanceApproval = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: approverId } = req.user as UserPayload;
    const { approvalRequestId } = req.body;

    if (![UserType.SITES, UserType.COMPANY].includes(userType)) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const approval = await AttendanceApproval.findOne({
      _id: approvalRequestId,
      companyId,
      status: AttendanceApprovalStatus.PENDING,
      isDeleted: 0,
    });

    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    if (userType === UserType.SITES && approval.siteId.toString() !== approverId.toString()) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const now = moment.utc().toDate();

    const approverObjectId = new mongoose.Types.ObjectId(String(approverId));

    if (userType === UserType.SITES) {
      if (approval.siteApprovedBy) {
        return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_already_recorded");
      }
      approval.siteApprovedBy = approverObjectId;
      approval.siteApprovedAt = now;
    } else {
      if (approval.companyApprovedBy) {
        return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_already_recorded");
      }
      approval.companyApprovedBy = approverObjectId;
      approval.companyApprovedAt = now;
    }

    await approval.save();

    const bothApproved = !!approval.siteApprovedBy && !!approval.companyApprovedBy;
    if (!bothApproved) {
      return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_step_recorded", approval);
    }

    const attendance = await Attendance.findOne({
      _id: approval.attendanceId,
      isDeleted: 0,
    });
    if (!attendance) {
      return prepareErrorResponse(req, res, "attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }

    await finalizeApprovedRequest(approval, attendance);

    await sendAttendanceApprovalGrantedNotification({
      guardId: String(approval.guardId),
      senderId: String(approverId),
      attendanceId: String(attendance._id),
      schedulingId: String(approval.schedulingId),
      approvalType: approval.type,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_granted", {
      approval,
      attendance,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

/** Reject: only mark daily attendance absent — no payroll or other side effects. */
const rejectAttendanceApproval = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: approverId } = req.user as UserPayload;
    const { approvalRequestId, rejectionReason } = req.body;

    if (![UserType.SITES, UserType.COMPANY].includes(userType)) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const approval = await AttendanceApproval.findOne({
      _id: approvalRequestId,
      companyId,
      status: AttendanceApprovalStatus.PENDING,
      isDeleted: 0,
    });

    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    if (userType === UserType.SITES && approval.siteId.toString() !== approverId.toString()) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const attendance = await Attendance.findOne({
      _id: approval.attendanceId,
      isDeleted: 0,
    });
    if (!attendance) {
      return prepareErrorResponse(req, res, "attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }

    const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
    const zone = resolveAttendanceZone(companyTz);
    const refInstant = approval.type === AttendanceApprovalType.LATE_CHECK_IN
      ? attendance.checkIn
      : attendance.checkOut;
    const startOfDay = moment.tz(moment(refInstant).valueOf(), zone).startOf("day").toDate();
    const endOfDay = moment.tz(moment(refInstant).valueOf(), zone).endOf("day").toDate();

    approval.status = AttendanceApprovalStatus.REJECTED;
    approval.rejectedBy = new mongoose.Types.ObjectId(String(approverId));
    approval.rejectionReason = rejectionReason?.trim();
    approval.rejectedAt = moment.utc().toDate();
    await approval.save();

    if (approval.type === AttendanceApprovalType.LATE_CHECK_IN) {
      attendance.checkInApprovalStatus = AttendanceApprovalStatus.REJECTED;
    } else {
      attendance.checkOutApprovalStatus = AttendanceApprovalStatus.REJECTED;
    }
    attendance.isAttendanceCounted = false;
    await attendance.save();

    await markDailyAttendanceAbsentForDate(
      String(approval.guardId),
      String(approval.companyId),
      startOfDay,
      endOfDay,
      String(approval.schedulingId)
    );

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_rejected", {
      approval,
      attendance,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  listAttendanceApprovals,
  getAttendanceApprovalDetail,
  approveAttendanceApproval,
  rejectAttendanceApproval,
};
