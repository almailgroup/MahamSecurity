import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { Request, Response } from "express";
import { LeavePolicy } from "../../models/leavePolicyModel";
import { getCompanyId } from "../../utils/helper/userHelper";
import { throwError } from "../../utils/handler/errorHandler";

export const createLeavePolicy = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const { leaveType, description, lang } = req.body;
        const languageField = { [lang]: { description } };

        const policy = await LeavePolicy.findOneAndUpdate(
            { user: companyId, leaveType },
            { $set: { ...languageField } },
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
        const { leaveType, lang } = req.query;

        if (!leaveType) {
            return throwError("leavePolicy.Missing_required_fields", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const leavePolicy = await LeavePolicy.findOne({
            user: companyId,
            leaveType: Number(leaveType),
        }).select("-user -_id -leaveType -createdAt -updatedAt -__v");

        if (!leavePolicy) {
            return prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "leavePolicy.Leave_policy_retrieved",
                {}
            );
        }
        const langKey = Array.isArray(lang) ? lang[0] : lang;
        if (typeof langKey === "string" && ["en", "ar", "hi", "ur"].includes(langKey)) {
            const langData = (leavePolicy as any)[langKey] || {};
            return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Cms_retrieved", {
                description: langData.description || leavePolicy.description,
            });
        }

        return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "leavePolicy.Leave_policy_retrieved",
            leavePolicy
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

export default {
    createLeavePolicy,
    getLeavePolicy,
};
