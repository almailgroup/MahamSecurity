import { Request, Response } from "express";
import { Leave } from "../../models/leaveModel";
import mongoose from "mongoose";
import { LeaveDurationType, LeaveStatus, LeaveType, UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { LeaveSetting } from "../../models/leaveSettingModel";
import { User } from "../../models/userModel";
import { ObjectId } from 'mongoose';

export const applyLeave = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const {
      leaveType,
      startDate,
      endDate,
      durationType,
      reason,
    } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate);

    let totalDays = 0;

    // Handle totalDays based on durationType
    switch (durationType) {
      case LeaveDurationType.FIRST_HALF:
      case LeaveDurationType.SECOND_HALF: {
        const timeDiff = Math.abs(end.getTime() - start.getTime());
        const dayCount = Math.floor(timeDiff / (1000 * 3600 * 24)) + 1;
        totalDays = 0.5 * dayCount;
        break;
      }

      case LeaveDurationType.FULL_DAY:
      default:
        const timeDiff = Math.abs(end.getTime() - start.getTime());
        totalDays = Math.floor(timeDiff / (1000 * 3600 * 24)) + 1;
        break;
    }

    // 1. Check for existing overlapping leave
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
        "leave.Leave_already_applied_for_date_range",
        StatusCodes.CONFLICT
      );
    }

    // 2. Get company leave settings
    const companyId = await getCompanyId(req);
    const leaveSetting = await LeaveSetting.findOne({ user: companyId });

    if (!leaveSetting) {
      return prepareErrorResponse(
        req,
        res,
        "leaveSetting.Not_found",
        StatusCodes.BAD_REQUEST
      );
    }

    // 3. Calculate already used leave (pending + approved)
    let alreadyUsed = 0;
    if (leaveType !== LeaveType.UNPAID) {
      const usedLeave = await Leave.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            leaveType,
            status: { $in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
            isDeleted: 0,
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

    // 4. Determine allowed leave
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

    // 5. Validate leave limit
    if (leaveType !== LeaveType.UNPAID && alreadyUsed + totalDays > allowedLeave) {
      const remaining = Math.max(allowedLeave - alreadyUsed, 0);
      return prepareErrorResponse(
        req,
        res,
        `You are requesting ${totalDays} day(s) of leave, but only ${remaining} day(s) are available.`,
        StatusCodes.BAD_REQUEST
      );
    }

    // 6. Save leave application
    const leave = new Leave({
      userId: new mongoose.Types.ObjectId(userId),
      leaveType,
      startDate: start,
      endDate: end,
      totalDays,
      durationType,
      reason,
      status: LeaveStatus.PENDING,
    });

    await leave.save();

    // 7. Success response
    const remainingLeave =
      leaveType !== LeaveType.UNPAID ? allowedLeave - (alreadyUsed + totalDays) : undefined;

    const message =
      leaveType === LeaveType.UNPAID
        ? `You are requesting ${totalDays} day(s) of unpaid leave.`
        : "leave.Leave_applied";

    return prepareSuccessResponse(StatusCodes.OK, req, res, message, {
      leave,
      remainingLeave,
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







// Get leave list
export const getLeaveList = async (req: Request, res: Response) => {
  try {
    const pageNumber = parseInt(req.query.page as string) || 1;
    const limitNumber = parseInt(req.query.limit as string) || 10;
    const search = (req.query.search as string)?.trim();
    const { status, startDate, endDate } = req.query;

    const query: any = { isDeleted: 0 };

    // Restrict data visibility based on user role
    const user = req.user as UserPayload;
    if (user.userType === UserType.GUARD || user.userType === UserType.SITES) {
      query.userId = new mongoose.Types.ObjectId(user._id);
    }

    if (status) {
      query.status = Number(status);
    }

    if (startDate && endDate) {
      query.startDate = { $gte: new Date(startDate as string) };
      query.endDate = { $lte: new Date(endDate as string) };
    }

    // Optional user name/email search (for company role)
    const userSearchFilter: any = {};
    if (search) {
      userSearchFilter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } }
      ];
    }

    // Main query with population
    const leaves = await Leave.find(query)
      .populate({
        path: 'userId',
        match: userSearchFilter,
        select: 'name email'
      })
      .populate('approvedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);

    // Remove null user records when search doesn't match
    const filteredLeaves = leaves.filter(l => l.userId);

    const totalLeaves = await Leave.countDocuments(query);

    const meta = {
      total: totalLeaves,
      page: pageNumber,
      limit: limitNumber
    };

    return preparePaginationResponse(StatusCodes.OK, req, res, filteredLeaves, meta);

  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};


// // Approve leave
// export const approveLeave = async (req: Request, res: Response) => {
//     try {
//         const { leaveId, approvedBy } = req.body;

//         // Step 1: Validate that the approving user exists
//         const approvingUser = await User.findOne({ 
//             _id: new mongoose.Types.ObjectId(approvedBy),
//             isDeleted: 0
//         });

//         if (!approvingUser) {
//             return throwError("leave.Approving_user_not_found", StatusCodes.NOT_FOUND, "approveBy Id not found");
//         }

//         // Step 2: Fetch the leave
//         const leave = await Leave.findOne({ 
//             _id: new mongoose.Types.ObjectId(leaveId), 
//             isDeleted: 0 
//         });

//         // Step 3: Check if leave exists
//         if (!leave) {
//             return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
//         }

//         // Step 4: Check if it's already approved
//         if (leave.status === LeaveStatus.APPROVED) {
//             return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_approved");
//         }

//         // Step 5: Approve the leave
//         leave.status = LeaveStatus.APPROVED;
//         leave.approvedBy = approvedBy;
//         leave.approvedAt = new Date();
//         await leave.save();

//         // Step 6: Prepare response
//         const response = {
//             message: "Leave approved successfully.",
//             data: {
//                 ...leave.toObject(),
//                 approvedBy: approvedBy 
//             }
//         };

//         return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_approved", response);

//     } catch (error: any) {
//         return await prepareErrorResponse(
//             req,
//             res,
//             error?.message || "error.internal_server_error",
//             error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
//         );
//     }
// };


// // Reject leave
// export const rejectLeave = async (req: Request, res: Response) => {
//     try {
//         const { leaveId, approvedBy, rejectionReason } = req.body;

//         // Step 1: Validate that the approving user exists
//         const approvingUser = await User.findOne({ 
//             _id: new mongoose.Types.ObjectId(approvedBy),
//             isDeleted: 0
//         });

//         if (!approvingUser) {
//             return throwError("leave.Approving_user_not_found", StatusCodes.NOT_FOUND, "approveBy Id not found");
//         }

//         // Step 2: Fetch the leave first
//         const leave = await Leave.findOne({ _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 });

//         // Step 3: Check if leave exists
//         if (!leave) {
//             return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
//         }

//         // Step 4: Check if it's already rejected or approved
//         if (leave.status === LeaveStatus.REJECTED) {
//             return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_rejected")
//         }

//         // Step 5: Reject the leave
//         leave.status = LeaveStatus.REJECTED;
//         leave.approvedBy = approvedBy;
//         leave.approvedAt = new Date();
//         leave.rejectionReason = rejectionReason;
//         await leave.save();

//         return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_rejected", leave);

//     } catch (error: any) {
//         return await prepareErrorResponse(
//             req,
//             res,
//             error?.message || "error.internal_server_error",
//             error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
//         );
//     }
// };
export const handleLeaveApproval = async (req: Request, res: Response) => {
  try {
    const { leaveId, rejectionReason } = req.body;

    // Use logged-in user as approver
    const user = req.user as UserPayload;
    const approvedBy = user._id;

    // Validate user exists
    const approvingUser = await User.findOne({ _id: new mongoose.Types.ObjectId(approvedBy), isDeleted: 0 });
    if (!approvingUser) {
      return throwError("leave.Approving_user_not_found", StatusCodes.NOT_FOUND, "Logged-in user not found");
    }

    // Validate leave
    const leave = await Leave.findOne({ _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 });
    if (!leave) {
      return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    // If rejectionReason is present, reject the leave
    if (rejectionReason) {
      if (leave.status === LeaveStatus.REJECTED) {
        return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_rejected");
      }

      leave.status = LeaveStatus.REJECTED;
      leave.approvedBy = approvedBy;
      leave.approvedAt = new Date();
      leave.rejectionReason = rejectionReason;
      await leave.save();

      return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_rejected", leave);
    }

    // Otherwise approve the leave
    if (leave.status === LeaveStatus.APPROVED) {
      return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_approved");
    }

    leave.status = LeaveStatus.APPROVED;
    leave.approvedBy = approvedBy;
    leave.approvedAt = new Date();
    leave.rejectionReason = null; // Clear any previous rejection reason
    await leave.save();

    return prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_approved", leave);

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
      .populate('approvedBy', 'name email');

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


export default {
  applyLeave,
  getLeaveList,
  // approveLeave,
  // rejectLeave,
  handleLeaveApproval,
  getLeaveDetails
};