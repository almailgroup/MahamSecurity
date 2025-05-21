import { StatusCodes } from "http-status-codes";
import {
    prepareErrorResponse,
    prepareSuccessResponse
} from "../../utils/handler/responseHandler";
import { Request, Response } from "express";
import { LeavePolicy } from "../../models/leavePolicyModel";
import { getCompanyId } from "../../utils/helper/userHelper";
import { throwError } from "../../utils/handler/errorHandler";

export const createLeavePolicy = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const { leaveType, description } = req.body;

        if (leaveType === undefined) {
            return throwError("leavePolicy.Missing_required_fields", StatusCodes.BAD_REQUEST);
        }

        const existing = await LeavePolicy.findOne({ user: companyId, leaveType });

        if (existing) {
            if (existing.description === description) {
                return throwError("leavePolicy.Leave_policy_already_updated", StatusCodes.BAD_REQUEST);
            }

            existing.description = description || existing.description;
            await existing.save();

            return prepareSuccessResponse(StatusCodes.OK, req, res, "leavePolicy.Leave_policy_updated", existing)
        }

        const newPolicy = new LeavePolicy({ user: companyId, leaveType, description });
        await newPolicy.save();

        return prepareSuccessResponse(StatusCodes.CREATED, req, res, "leavePolicy.Leave_policy_created", newPolicy);

    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getLeavePolicy = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const { leaveType } = req.query;

        if (!leaveType) {
            return throwError("leavePolicy.Missing_required_fields", StatusCodes.BAD_REQUEST);
        }

        const leavePolicy = await LeavePolicy.findOne({
            user: companyId,
            leaveType: Number(leaveType),
        }).select("-createdAt -updatedAt -__v");

        if (!leavePolicy) {
            return throwError("leavePolicy.Leave_policy_not_found", StatusCodes.NOT_FOUND);
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "leavePolicy.Leave_policy_retrieved", leavePolicy);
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
    createLeavePolicy,
    getLeavePolicy
};
