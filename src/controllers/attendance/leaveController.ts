import { Request, Response } from "express";
import { Leave } from "../../models/leaveModel";
import mongoose from "mongoose";
import { LeaveStatus } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";

// Apply for leave
export const applyLeave = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { leaveType, startDate, endDate, totalDays, durationType, reason } = req.body;

        // Create new leave request
        const leave = new Leave({
            userId: new mongoose.Types.ObjectId(userId),
            leaveType,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            totalDays,
            durationType,
            reason,
            status: LeaveStatus.PENDING
        });

        await leave.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_applied", leave);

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
        const { status, startDate, endDate } = req.query;
        const query: any = { isDeleted: 0 };

        if (status) query.status = status;
        if (startDate && endDate) {
            query.startDate = { $gte: new Date(startDate as string) };
            query.endDate = { $lte: new Date(endDate as string) };
        }
        console.log("Final query:", query);
        const leaves = await Leave.find(query)
            .populate('userId', 'name email')
            .populate('approvedBy', 'name email')
            .sort({ createdAt: -1 });
        console.log("Found leaves:", leaves);
        if (!leaves) {
            return throwError("leave.Leave_not_found",StatusCodes.NOT_FOUND);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_list", leaves);

    }  catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// Approve leave
export const approveLeave = async (req: Request, res: Response) => {
    try {
        const { leaveId, approvedBy } = req.body;

        if (!leaveId || !approvedBy) {
            return res.status(400).json({
                success: false,
                message: "Leave ID and approver ID are required"
            });
        }

        const leave = await Leave.findOneAndUpdate(
            { _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 },
            {
                status: LeaveStatus.APPROVED,
                approvedBy: new mongoose.Types.ObjectId(approvedBy),
                approvedAt: new Date()
            },
            { new: true }
        );

        if (!leave) {
            return res.status(404).json({
                success: false,
                message: "Leave request not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Leave request approved successfully",
            data: leave
        });

    } catch (error) {
        console.error("Approve leave error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error instanceof Error ? error.message : "Unknown error"
        });
    }
};

// Reject leave
export const rejectLeave = async (req: Request, res: Response) => {
    try {
        const { leaveId, approvedBy, rejectionReason } = req.body;

        if (!leaveId || !approvedBy || !rejectionReason) {
            return res.status(400).json({
                success: false,
                message: "Leave ID, approver ID, and rejection reason are required"
            });
        }

        const leave = await Leave.findOneAndUpdate(
            { _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 },
            {
                status: LeaveStatus.REJECTED,
                approvedBy: new mongoose.Types.ObjectId(approvedBy),
                approvedAt: new Date(),
                rejectionReason
            },
            { new: true }
        );

        if (!leave) {
            return res.status(404).json({
                success: false,
                message: "Leave request not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Leave request rejected successfully",
            data: leave
        });

    } catch (error) {
        console.error("Reject leave error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error instanceof Error ? error.message : "Unknown error"
        });
    }
};

// Get leave details
export const getLeaveDetails = async (req: Request, res: Response) => {
    try {
        const { leaveId } = req.params;

        const leave = await Leave.findOne({
            _id: new mongoose.Types.ObjectId(leaveId),
            isDeleted: 0
        })
        .populate('userId', 'name email')
        .populate('approvedBy', 'name email');

        if (!leave) {
            return res.status(404).json({
                success: false,
                message: "Leave request not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: leave
        });

    } catch (error) {
        console.error("Get leave details error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error instanceof Error ? error.message : "Unknown error"
        });
    }
}; 


export default {
    applyLeave,
    getLeaveList,
    approveLeave,
    rejectLeave,
    getLeaveDetails
};