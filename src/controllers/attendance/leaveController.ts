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

        const start = new Date(startDate);
        const end = new Date(endDate);

        // Check for existing leave in the same date range
        const existingLeave = await Leave.findOne({
            userId: new mongoose.Types.ObjectId(userId),
            isDeleted: 0,
            $or: [
                {
                    startDate: { $lte: end },
                    endDate: { $gte: start }
                }
            ],
            status: { $in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] }
        });

        if (existingLeave) {
            return prepareErrorResponse(
                req,
                res,
                "leave.Leave_already_applied_for_date_range",
                StatusCodes.CONFLICT
            );
        }

        // Create new leave request
        const leave = new Leave({
            userId: new mongoose.Types.ObjectId(userId),
            leaveType,
            startDate: start,
            endDate: end,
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
        const leaves = await Leave.find(query)
            .populate('userId', 'name email')
            .populate('approvedBy', 'name email')
            .sort({ createdAt: -1 });
        if (!leaves) {
            return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_list", leaves);

    } catch (error: any) {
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

        // Step 1: Fetch the leave first
        const leave = await Leave.findOne({ _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 });

        // Step 2: Check if leave exists
        if (!leave) {
            return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
        }

        // Step 3: Check if it's already approved
        if (leave.status === LeaveStatus.APPROVED) {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_approved");
        }

        // Step 4: Approve the leave
        leave.status = LeaveStatus.APPROVED;
        leave.approvedBy = approvedBy;
        leave.approvedAt = new Date();
        await leave.save();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_approved", leave);

    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};


// Reject leave
export const rejectLeave = async (req: Request, res: Response) => {
    try {
        const { leaveId, approvedBy, rejectionReason } = req.body;

        // Step 1: Fetch the leave first
        const leave = await Leave.findOne({ _id: new mongoose.Types.ObjectId(leaveId), isDeleted: 0 });

        // Step 2: Check if leave exists
        if (!leave) {
            return throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
        }

        // Step 3: Check if it's already rejected or approved
        if (leave.status === LeaveStatus.REJECTED) {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_already_rejected")
        }

        // Step 4: Reject the leave
        leave.status = LeaveStatus.REJECTED;
        leave.approvedBy = approvedBy;
        leave.approvedAt = new Date();
        leave.rejectionReason = rejectionReason;
        await leave.save();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "leave.Leave_rejected", leave);

    } catch (error: any) {
        return await prepareErrorResponse(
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
    approveLeave,
    rejectLeave,
    getLeaveDetails
};