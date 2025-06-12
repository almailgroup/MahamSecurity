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

        const policy = await LeavePolicy.findOneAndUpdate(
            { user: companyId, leaveType },
            { description },
            { new: true, upsert: true }
        );
        return prepareSuccessResponse(
            policy.isNew ? StatusCodes.CREATED : StatusCodes.OK,
            req,
            res,
            "leavePolicy.Leave_policy_updated"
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

export const getLeavePolicy = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const { leaveType } = req.query;

        if (!leaveType) {
            return throwError("leavePolicy.Missing_required_fields", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const leavePolicy = await LeavePolicy.findOne({
            user: companyId,
            leaveType: Number(leaveType),
        }).select("-user -_id -leaveType -createdAt -updatedAt -__v");

        if (!leavePolicy) {
            return prepareSuccessResponse(StatusCodes.OK, req, res, "leavePolicy.Leave_policy_retrieved", {});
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
