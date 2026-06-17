import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import moment from "moment";
import { StatusCodes } from "http-status-codes";
import { LeavePolicyV2 } from "../../models/leavePolicyV2Model";
import { LeaveTypeV2 } from "../../models/leaveTypeV2Model";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";

const calculateFinancialYearEnd = (startDate: Date): Date =>
    moment(startDate).add(1, "year").subtract(1, "day").endOf("day").toDate();

async function createPolicy(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const { policyName, leaveYearType, financialYearStart } = req.body;

        let financialYearStartDate: Date | undefined;
        let financialYearEndDate: Date | undefined;

        if (leaveYearType === "financial") {
            if (!financialYearStart) {
                return throwError(
                    "leavePolicy1.financial_year_start_required",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );
            }
            financialYearStartDate = new Date(financialYearStart);
            if (Number.isNaN(financialYearStartDate.getTime())) {
                return throwError(
                    "leavePolicy1.financial_year_start_required",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );
            }
            financialYearEndDate = calculateFinancialYearEnd(financialYearStartDate);
        }

        const existingPolicy = await LeavePolicyV2.findOne({
            company: companyId,
            policyName: { $regex: `^${policyName}$`, $options: "i" },
        });

        if (existingPolicy) {
            return throwError(
                "leavePolicy1.policy_name_duplicate",
                StatusCodes.CONFLICT
            );
        }

        const policy = await LeavePolicyV2.create({
            company: companyId,
            policyName,
            leaveYearType,
            ...(leaveYearType === "financial"
                ? {
                      financialYearStart: financialYearStartDate,
                      financialYearEnd: financialYearEndDate,
                  }
                : {}),
        });

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "leavePolicy1.policy_created",
            { policyId: policy._id, policy }
        );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function createLeaveType(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const {
            policyId,
            leaveName,
            leaveCode,
            paidType,
            eligibleAfterMonths,
            daysPerYear,
            carryForwardDays,
            medicalDocumentRequired,
            advanceNoticeRequired,
            advanceNoticeDays,
        } = req.body;

        const policy = await LeavePolicyV2.findOne({
            _id: policyId,
            company: companyId,
        });

        if (!policy) {
            return throwError("leavePolicy1.policy_not_found", StatusCodes.NOT_FOUND);
        }

        const normalizedLeaveCode = String(leaveCode).trim().toUpperCase();
        const normalizedAdvanceNoticeDays =
            advanceNoticeRequired === true || advanceNoticeRequired === "true"
                ? advanceNoticeDays || []
                : [];

        const existingLeaveType = await LeaveTypeV2.findOne({
            policy: policyId,
            leaveCode: normalizedLeaveCode,
        });

        if (existingLeaveType) {
            return throwError(
                "leavePolicy1.leave_code_duplicate",
                StatusCodes.CONFLICT
            );
        }

        const leaveType = await LeaveTypeV2.create({
            company: companyId,
            policy: policyId,
            leaveName,
            leaveCode: normalizedLeaveCode,
            paidType,
            eligibleAfterMonths,
            daysPerYear,
            carryForwardDays: carryForwardDays ?? 0,
            medicalDocumentRequired: medicalDocumentRequired ?? false,
            advanceNoticeRequired:
                advanceNoticeRequired === true || advanceNoticeRequired === "true",
            advanceNoticeDays: normalizedAdvanceNoticeDays,
        });

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "leavePolicy1.leave_type_created",
            { leaveTypeId: leaveType._id, leaveType }
        );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function getPolicies(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();

        const query: Record<string, unknown> = { company: companyId };

        if (search) {
            query.policyName = { $regex: search, $options: "i" };
        }

        const [policies, total] = await Promise.all([
            LeavePolicyV2.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit || 0),
            LeavePolicyV2.countDocuments(query),
        ]);

        return await preparePaginationResponse(StatusCodes.OK, req, res, policies, {
            total,
            page: page || 1,
            limit: limit || total,
        });
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function getLeaveTypes(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const policyId = (req.query.policyId as string)?.trim();
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();

        const query: Record<string, unknown> = { company: companyId };

        if (policyId) {
            if (!mongoose.Types.ObjectId.isValid(policyId)) {
                return throwError("leavePolicy1.policy_id_invalid", StatusCodes.BAD_REQUEST);
            }

            const policy = await LeavePolicyV2.findOne({
                _id: new Types.ObjectId(policyId),
                company: companyId,
            });

            if (!policy) {
                return throwError("leavePolicy1.policy_not_found", StatusCodes.NOT_FOUND);
            }

            query.policy = policyId;
        }

        if (search) {
            query.$or = [
                { leaveName: { $regex: search, $options: "i" } },
                { leaveCode: { $regex: search, $options: "i" } },
            ];
        }

        const [leaveTypes, total] = await Promise.all([
            LeaveTypeV2.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit || 0),
            LeaveTypeV2.countDocuments(query),
        ]);

        return await preparePaginationResponse(StatusCodes.OK, req, res, leaveTypes, {
            total,
            page: page || 1,
            limit: limit || total,
        });
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export default {
    createPolicy,
    createLeaveType,
    getPolicies,
    getLeaveTypes,
};
