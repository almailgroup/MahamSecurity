import { Request, Response } from "express";
import { Leave, leaveModelDoc } from "../../models/leaveModel";
import mongoose, { Types } from "mongoose";
import { LeaveDurationType, LeaveStatus, LeaveType, UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { LeaveSetting } from "../../models/leaveSettingModel";
import { User } from "../../models/userModel";
import moment from "moment-timezone";
import { updateDailyAttendanceForLeave } from "../../utils/helper/dailyAttendanceHelper";
import { UserDocumentType } from "../../models/documentModel";
import { Document as UserDocument } from "../../models/documentModel";
import { Document as DocumentModel } from "../../models/documentModel";

export const applyLeave = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const {
      _id,
      leaveType,
      startDate,
      endDate,
      durationType,
      reason,
      attachments, // Expecting array of file metadata or URLs
    } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate);

    let totalDays = 0;
    const timeDiff = Math.abs(end.getTime() - start.getTime());
    const dayCount = Math.floor(timeDiff / (1000 * 3600 * 24)) + 1;

    switch (durationType) {
      case LeaveDurationType.FIRST_HALF:
      case LeaveDurationType.SECOND_HALF:
        totalDays = 0.5 * dayCount;
        break;
      case LeaveDurationType.FULL_DAY:
      default:
        totalDays = dayCount;
        break;
    }

    // Prevent duplicate leave if creating new
    if (!_id) {
      const existingLeave = await Leave.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        isDeleted: 0,
        $or: [
          {
            startDate: { $lte: end },
            endDate: { $gte: start },
          },
        ],
        status: { $in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
      });

      if (existingLeave) {
        return prepareErrorResponse(
          req,
          res,
          req.t("leave.Leave_already_applied_for_date_range"),
          StatusCodes.CONFLICT
        );
      }
    }

    const companyId = await getCompanyId(req);
    const leaveSetting = await LeaveSetting.findOne({ user: companyId });

    if (!leaveSetting) {
      return prepareErrorResponse(
        req,
        res,
        req.t("leaveSetting.Not_found"),
        StatusCodes.BAD_REQUEST
      );
    }

    let alreadyUsed = 0;
    if (leaveType !== LeaveType.UNPAID) {
      const usedLeave = await Leave.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            leaveType,
            status: { $in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
            isDeleted: 0,
            ...(!!_id && { _id: { $ne: new mongoose.Types.ObjectId(_id) } }),
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$totalDays" },
          },
        },
      ]);
      alreadyUsed = usedLeave.length > 0 ? usedLeave[0].total : 0;
    }

    let allowedLeave = Infinity;
    switch (leaveType) {
      case LeaveType.PAID:
        allowedLeave = leaveSetting.annualPaidLeave || 0;
        break;
      case LeaveType.COMP_OFFS:
        allowedLeave = leaveSetting.annualCompOffsLeave || 0;
        break;
      case LeaveType.FLOATER:
        allowedLeave = leaveSetting.annualFloaterLeave || 0;
        break;
      case LeaveType.UNPAID:
        allowedLeave = Infinity;
        break;
      default:
        allowedLeave = 0;
    }

    if (leaveType !== LeaveType.UNPAID && alreadyUsed + totalDays > allowedLeave) {
      const remaining = Math.max(allowedLeave - alreadyUsed, 0);
      return prepareErrorResponse(
        req,
        res,
        req.t("leave.Exceeds_limit", { totalDays, remaining }),
        StatusCodes.BAD_REQUEST
      );
    }

    let savedAttachments: string[] = [];

    // If attachments exist, save them similarly to how guardDocument is handled
    if (attachments?.length > 0) {
      savedAttachments = await createDocuments(attachments, userId); // You need to ensure `createDocuments` returns an array of URLs/IDs
    }

    let leave;
    let isUpdate = false;

    if (_id) {
      leave = await Leave.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(_id),
          userId: new mongoose.Types.ObjectId(userId),
          isDeleted: 0,
        },
        {
          leaveType,
          startDate: start,
          endDate: end,
          totalDays,
          durationType,
          reason,
          attachments: savedAttachments,
          status: LeaveStatus.PENDING,
        },
        { new: true }
      );
      isUpdate = true;

      if (!leave) {
        return prepareErrorResponse(
          req,
          res,
          req.t("leave.Leave_not_found"),
          StatusCodes.NOT_FOUND
        );
      }
    } else {
      leave = new Leave({
        userId: new mongoose.Types.ObjectId(userId),
        leaveType,
        startDate: start,
        endDate: end,
        totalDays,
        durationType,
        reason,
        // attachments: savedAttachments,
        status: LeaveStatus.PENDING,
      });

      await leave.save();
    }

    const remainingLeave =
      leaveType !== LeaveType.UNPAID ? allowedLeave - (alreadyUsed + totalDays) : undefined;

    const message = isUpdate
      ? req.t("leave.Leave_updated")
      : leaveType === LeaveType.UNPAID
        ? req.t("leave.Unpaid_leave_applied", { totalDays })
        : req.t("leave.Leave_applied");

    return prepareSuccessResponse(StatusCodes.OK, req, res, message);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || req.t("error.internal_server_error"),
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};


// Get leave list
export const getLeaveList = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const { status, startDate, endDate } = req.query;

    const query: any = { isDeleted: 0 };

    // Logged in user info
    const user = req.user as UserPayload;

    if (user.userType === UserType.GUARD || user.userType === UserType.SITES) {
      query.userId = new mongoose.Types.ObjectId(user._id);
    } else if (user.userType === UserType.COMPANY) {
      const companyUsers = await User.find({
        companyId: user._id,
        isDeleted: 0,
      }).select('_id');
      const companyUserIds = companyUsers.map(u => u._id);
      query.userId = { $in: companyUserIds };
    }

    if (status) {
      query.status = Number(status);
    }

    if (startDate && endDate) {
      query.startDate = { $gte: new Date(startDate as string) };
      query.endDate = { $lte: new Date(endDate as string) };
    }

    const userSearchFilter: any = {};
    if (search) {
      userSearchFilter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const leaves = await Leave.find(query)
      .populate({
        path: 'userId',
        match: userSearchFilter,
        select: 'name email',
      })
      .populate({
        path: 'approvedBy',
        select: 'name email',
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Remove leaves where user info was filtered out due to search
    const filteredLeaves = leaves.filter(l => l.userId).map(l => l.toObject());

    // Collect all attachment IDs
    const allAttachmentIds = filteredLeaves.flatMap((l): string[] => l.attachments || []);
    const documentsMap = new Map();

    if (allAttachmentIds.length > 0) {
      const documents = await DocumentModel.find({
        _id: { $in: allAttachmentIds },
      }).select('name fileUrl fileType fileSize thumbnail');

      documents.forEach(doc => {
        documentsMap.set(doc._id.toString(), doc);
      });

      // Replace each attachment ID with its document info
      filteredLeaves.forEach(leave => {
        (leave.attachments as any[]) = (leave.attachments || []).map((attId: string) => {
          return documentsMap.get(attId) || attId;
        });
      });
    }

    const totalLeaves = await Leave.countDocuments(query);

    const meta = {
      total: totalLeaves,
      page: page || 1,
      limit: limit || totalLeaves,
    };

    return preparePaginationResponse(StatusCodes.OK, req, res, filteredLeaves, meta);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || 'error.internal_server_error',
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const handleLeaveApproval = async (req: Request, res: Response) => {
  try {
    const { leaveId, status, rejectionReason } = req.body;
    const companyId: any = await getCompanyId(req);
    const approvedBy = companyId;

     // Validate leave
    const leave = await Leave.findOne({ _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 }).populate('userId',"companyId");
    if (!leave) {
      return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }
    // Validate approving user exists
    if (String((leave?.userId as any)?.companyId) !== String(approvedBy)) {
      return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    const startDate = moment(leave.startDate).utc().startOf("day").toDate();
    const endDate = moment(leave.endDate).utc().endOf("day").toDate();

    // Handle rejection
    if (rejectionReason && status === LeaveStatus.REJECTED) {
      if (leave.status === LeaveStatus.REJECTED) {
        return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_rejected");
      }

      leave.status = LeaveStatus.REJECTED;
      leave.approvedBy = approvedBy;
      leave.approvedAt = new Date();
      leave.rejectionReason = rejectionReason;
      await leave.save();

      await updateDailyAttendanceForLeave(leave.userId, leaveId, startDate, endDate, false, leave.durationType);

      return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_rejected");
    }

    // Handle approval
    if (status === LeaveStatus.APPROVED) {
      if (leave.status === LeaveStatus.APPROVED) {
        return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_approved");
      }

      leave.status = LeaveStatus.APPROVED;
      leave.approvedBy = approvedBy;
      leave.approvedAt = new Date();
      leave.rejectionReason = null;
      await leave.save();

      await updateDailyAttendanceForLeave(leave.userId, leaveId, startDate, endDate, true, leave.durationType);

      return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_approved");
    }

    return throwError("leave.Invalid_status_value", StatusCodes.BAD_REQUEST);

  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};
// Get leave details
export const getLeaveDetails = async (req: Request, res: Response) => {
  try {
    const { leaveId } = req.params;

    const leave = await Leave.findOne({ _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 })
      .populate('userId', 'name email')
      .populate('approvedBy', 'name email')
      .select('-isDeleted -__v -createdAt -updatedAt');

    if (!leave) {
      return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_details", leave);
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const leaveClose = async (req: Request, res: Response) => {
  try {
    const userId = req.user?._id;
    const leaveId = req.query.leaveId as string;

    if (!leaveId || !mongoose.Types.ObjectId.isValid(leaveId)) {
      return await prepareErrorResponse(
        req,
        res,
        "leave.Invalid_leave_id",
        StatusCodes.BAD_REQUEST
      );
    }

    const leave = await Leave.findOne({
      _id: new mongoose.Types.ObjectId(leaveId),
      userId: new mongoose.Types.ObjectId(userId),
      isDeleted: 0
    });

    if (!leave) {
      return await prepareErrorResponse(
        req,
        res,
        "leave.Leave_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    if (leave.status === LeaveStatus.CANCELED) {
      return await prepareErrorResponse(
        req,
        res,
        "leave.Leave_already_cancelled",
        StatusCodes.BAD_REQUEST
      );
    }

    leave.status = LeaveStatus.CANCELED;
    await leave.save();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_closed");

  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};



async function createDocuments(docs: any[], userId: Types.ObjectId): Promise<string[]> {
  const documentPromises = docs.map((doc) =>
    UserDocument.create({
      name: doc.name,
      fileUrl: doc.fileUrl, 
      fileType: doc.fileType,
      fileSize: doc.fileSize,
      thumbnail: doc.thumbnail,
      type: UserDocumentType.ADD_GURD,
      user: userId,
    })
  );
  const createdDocuments = await Promise.all(documentPromises);
  return createdDocuments.map((doc) => doc._id.toString());
}


export default {
  applyLeave,
  getLeaveList,
  handleLeaveApproval,
  getLeaveDetails,
  leaveClose
};