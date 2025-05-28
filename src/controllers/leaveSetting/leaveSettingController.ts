import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { Request, Response } from "express";
import { LeaveSetting } from "../../models/leaveSettingModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { LeaveStatus, LeaveType, UserType } from "../../utils/enum";
import { Leave } from "../../models/leaveModel";
import mongoose from "mongoose";
import { UserPayload } from "../../utils/interface/user";


export const createLeaveSetting = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const { annualPaidLeave, annualCompOffsLeave, annualFloaterLeave } = req.body;

        if (!annualPaidLeave || !annualCompOffsLeave || !annualFloaterLeave) {
            return throwError("leaveSetting.Missing_required_fields", StatusCodes.BAD_REQUEST);
        }

        const leaveData = { annualPaidLeave, annualCompOffsLeave, annualFloaterLeave };
        const existing = await LeaveSetting.findOneAndUpdate(
            { user: companyId },
            leaveData,
            { new: true, upsert: true }
        );

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "leaveSetting.Leave_setting_updated"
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

export const getLeaveSetting = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const companyId = await getCompanyId(req);

    const leaveSetting = await LeaveSetting.findOne({ user: companyId }).select("-_id -user -createdAt -updatedAt -__v");

    if (!leaveSetting) {
      return await prepareSuccessResponse(StatusCodes.OK, req, res, "leaveSetting.Leave_setting_not_found", {});
    }

    // GUARD user: show both allowed & remaining
    if (user.userType === UserType.GUARD) {
      const userId = new mongoose.Types.ObjectId(user._id);

      const usedLeaves = await Leave.aggregate([
        {
          $match: {
            userId,
            status: { $in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
            isDeleted: 0,
          },
        },
        {
          $group: {
            _id: "$leaveType",
            total: { $sum: "$totalDays" },
          },
        },
      ]);

      const usedMap: Record<number, number> = {};
      for (const item of usedLeaves) {
        usedMap[item._id] = item.total;
      }

      const allowed = {
        annualPaidLeave: leaveSetting.annualPaidLeave || 0,
        annualCompOffsLeave: leaveSetting.annualCompOffsLeave || 0,
        annualFloaterLeave: leaveSetting.annualFloaterLeave || 0,
      };

      const remaining = {
        annualPaidLeave: Math.max(allowed.annualPaidLeave - (usedMap[LeaveType.PAID] || 0), 0),
        annualCompOffsLeave: Math.max(allowed.annualCompOffsLeave - (usedMap[LeaveType.COMP_OFFS] || 0), 0),
        annualFloaterLeave: Math.max(allowed.annualFloaterLeave - (usedMap[LeaveType.FLOATER] || 0), 0),
      };

      return prepareSuccessResponse(StatusCodes.OK, req, res, "leaveSetting.Leave_setting_retrieved", {
        allowed,
        remaining,
      });
    }

    // Other users: return only static config
    return prepareSuccessResponse(StatusCodes.OK, req, res, "leaveSetting.Leave_setting_retrieved", leaveSetting);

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
    createLeaveSetting,
    getLeaveSetting
};
