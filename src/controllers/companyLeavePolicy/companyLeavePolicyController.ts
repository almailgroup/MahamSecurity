import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import moment from "moment";
import { StatusCodes } from "http-status-codes";
import { CompanyLeavePolicy } from "../../models/companyLeavePolicyModel";
import { CompanyLeaveType } from "../../models/companyLeaveTypeModel";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import AppStatic from "../../utils/common/AppStatic";
import { CompanyLeavePaidType, CompanyLeaveTypeStatus, CompanyLeaveYearType } from "../../utils/enum";

const calculateFinancialYearEnd = (startDate: Date): Date =>
    moment(startDate).add(1, "year").subtract(1, "day").endOf("day").toDate();

const parseCompanyLeaveTypeStatusFilter = (status: string): CompanyLeaveTypeStatus | undefined => {
    if (status === "active" || status === "1") return CompanyLeaveTypeStatus.ACTIVE;
    if (status === "inactive" || status === "0") return CompanyLeaveTypeStatus.INACTIVE;
    return undefined;
};

const parseCompanyLeavePaidTypeFilter = (value: string): CompanyLeavePaidType | undefined => {
    if (value === "paid" || value === "1") return CompanyLeavePaidType.PAID;
    if (value === "unpaid" || value === "0") return CompanyLeavePaidType.UNPAID;
    return undefined;
};

async function createPolicy(req: Request, res: Response) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const companyId = await getCompanyId(req);
        const companyObjectId = new Types.ObjectId(String(companyId));
        const { policyName, leaveYearType, financialYearStart, leaveTypes } = req.body as {
            policyName: string;
            leaveYearType: CompanyLeaveYearType;
            financialYearStart?: string;
            leaveTypes: Record<string, unknown>[];
        };

        let financialYearStartDate: Date | undefined;
        let financialYearEndDate: Date | undefined;

        if (leaveYearType === CompanyLeaveYearType.FINANCIAL) {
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

        const existingPolicy = await CompanyLeavePolicy.findOne({
            companyId: companyObjectId,
            policyName: { $regex: `^${policyName}$`, $options: "i" },
        }).session(session);

        if (existingPolicy) {
            if (session.inTransaction()) await session.abortTransaction();
            return throwError(
                "leavePolicy1.policy_name_duplicate",
                StatusCodes.CONFLICT
            );
        }

        const existingYearTypePolicy = await CompanyLeavePolicy.findOne({
            companyId: companyObjectId,
            leaveYearType,
        }).session(session);

        if (existingYearTypePolicy) {
            if (session.inTransaction()) await session.abortTransaction();
            return throwError(
                "leavePolicy1.year_type_already_exists",
                StatusCodes.CONFLICT
            );
        }

        const seenLeaveNames = new Set<string>();
        const seenLeaveCodes = new Set<string>();
        for (const leaveType of leaveTypes) {
            const normalizedLeaveName = String(leaveType.leaveName ?? "").trim().toLowerCase();
            const normalizedLeaveCode = String(leaveType.leaveCode ?? "").trim().toUpperCase();

            if (seenLeaveNames.has(normalizedLeaveName)) {
                if (session.inTransaction()) await session.abortTransaction();
                return throwError(
                    "leavePolicy1.leave_name_duplicate",
                    StatusCodes.CONFLICT
                );
            }
            if (seenLeaveCodes.has(normalizedLeaveCode)) {
                if (session.inTransaction()) await session.abortTransaction();
                return throwError(
                    "leavePolicy1.leave_code_duplicate",
                    StatusCodes.CONFLICT
                );
            }
            seenLeaveNames.add(normalizedLeaveName);
            seenLeaveCodes.add(normalizedLeaveCode);
        }

        const [policy] = await CompanyLeavePolicy.create(
            [
                {
                    companyId: companyObjectId,
                    policyName,
                    leaveYearType,
                    ...(leaveYearType === CompanyLeaveYearType.FINANCIAL
                        ? {
                              financialYearStart: financialYearStartDate,
                              financialYearEnd: financialYearEndDate,
                          }
                        : {}),
                },
            ],
            { session }
        );

        const createdLeaveTypes = await CompanyLeaveType.insertMany(
            leaveTypes.map((leaveType) => {
                const isAdvanceNoticeRequired =
                    leaveType.advanceNoticeRequired === true ||
                    leaveType.advanceNoticeRequired === "true";
                return {
                    companyId: companyObjectId,
                    policyId: policy._id,
                    leaveName: String(leaveType.leaveName).trim(),
                    leaveCode: String(leaveType.leaveCode).trim().toUpperCase(),
                    leaveType: Number(leaveType.leaveType),
                    status: CompanyLeaveTypeStatus.ACTIVE,
                    eligibleAfterDays: Number(
                        leaveType.eligibleAfterDays ?? leaveType.eligibleAfterMonths
                    ),
                    numberOfDaysPerYear: Number(
                        leaveType.numberOfDaysPerYear ?? leaveType.daysPerYear
                    ),
                    carryForwardDays:
                        leaveType.carryForwardDays !== undefined
                            ? Number(leaveType.carryForwardDays)
                            : 0,
                    medicalDocumentRequired:
                        leaveType.medicalDocumentRequired === true ||
                        leaveType.medicalDocumentRequired === "true",
                    advanceNoticeRequired: isAdvanceNoticeRequired,
                    advanceNoticeDays: isAdvanceNoticeRequired
                        ? (leaveType.advanceNoticeDays as unknown[]) || []
                        : [],
                };
            }),
            { session }
        );

        await session.commitTransaction();

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "leavePolicy1.policy_created",
            {
                policyId: policy._id,
                _id: policy._id,
                policy,
                leaveTypes: createdLeaveTypes,
            }
        );
    } catch (error: any) {
        if (session.inTransaction()) await session.abortTransaction();
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    } finally {
        session.endSession();
    }
}

async function getPolicies(req: Request, res: Response) {
    try {
        const policyId =
            (req.query.policyId as string)?.trim() ||
            (req.query.id as string)?.trim();

        if (policyId) {
            return await getPolicyById(req, res);
        }

        const companyId = await getCompanyId(req);
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const leaveYearTypeRaw = (req.query.leaveYearType as string)?.trim();
        const leaveYearType = leaveYearTypeRaw ? parseInt(leaveYearTypeRaw, 10) : undefined;

        const matchQuery: Record<string, unknown> = {
            companyId: new Types.ObjectId(String(companyId)),
        };

        if (search) {
            matchQuery.policyName = { $regex: search, $options: "i" };
        }

        if (
            leaveYearType !== undefined &&
            !Number.isNaN(leaveYearType) &&
            (Object.values(CompanyLeaveYearType) as number[]).includes(leaveYearType)
        ) {
            matchQuery.leaveYearType = leaveYearType;
        }

        const countQuery: Record<string, unknown> = { companyId: companyId };
        if (search) {
            countQuery.policyName = { $regex: search, $options: "i" };
        }
        if (
            leaveYearType !== undefined &&
            !Number.isNaN(leaveYearType) &&
            (Object.values(CompanyLeaveYearType) as number[]).includes(leaveYearType)
        ) {
            countQuery.leaveYearType = leaveYearType;
        }

        const [total, policies] = await Promise.all([
            CompanyLeavePolicy.countDocuments(countQuery),
            CompanyLeavePolicy.aggregate([
                { $match: matchQuery },
                { $sort: { createdAt: -1 } },
                ...(skip ? [{ $skip: skip }] : []),
                ...(limit ? [{ $limit: limit }] : []),
                {
                    $lookup: {
                        from: AppStatic.modelConstants.CompanyLeaveTypeModel,
                        localField: "_id",
                        foreignField: "policyId",
                        as: "leaveTypes",
                    },
                },
                {
                    $addFields: {
                        totalLeaves: {
                            $sum: {
                                $map: {
                                    input: "$leaveTypes",
                                    as: "leaveType",
                                    in: {
                                        $ifNull: [
                                            "$$leaveType.numberOfDaysPerYear",
                                            "$$leaveType.daysPerYear",
                                        ],
                                    },
                                },
                            },
                        },
                    },
                },
                {
                    $addFields: {
                        totalDaysPerYear: "$totalLeaves",
                    },
                },
                {
                    $project: {
                        leaveTypes: 0,
                    },
                },
            ]),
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

async function getPolicyById(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const policyId =
            (req.query.policyId as string)?.trim() ||
            (req.query.id as string)?.trim();

        if (!policyId || !mongoose.Types.ObjectId.isValid(policyId)) {
            return throwError("leavePolicy1.policy_id_invalid", StatusCodes.BAD_REQUEST);
        }

        const policy = await CompanyLeavePolicy.findOne({
            _id: new Types.ObjectId(policyId),
            companyId: companyId,
        }).lean();

        if (!policy) {
            return throwError("leavePolicy1.policy_not_found", StatusCodes.NOT_FOUND);
        }

        const leaveTypes = await CompanyLeaveType.find({
            policyId: new Types.ObjectId(policyId),
            companyId: companyId,
        })
            .sort({ createdAt: -1 })
            .lean();

        const policyRecord = policy as typeof policy & {
            createdAt?: Date;
            updatedAt?: Date;
        };

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "leavePolicy1.leave_policy_details",
            {
                policy: policyRecord,
                leaveTypes,
                policyName: policyRecord.policyName,
                leaveYearType: policyRecord.leaveYearType,
                createdAt: policyRecord.createdAt ?? null,
                financialYearStart: policyRecord.financialYearStart ?? null,
                financialYearEnd: policyRecord.financialYearEnd ?? null,
            }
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

async function getLeaveTypes(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const policyId = (req.query.policyId as string)?.trim();
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const status = (req.query.status as string)?.trim();
        const leaveTypeFilter = (
            (req.query.leaveType as string) ||
            (req.query.paidType as string)
        )?.trim();

        const query: Record<string, unknown> = { companyId: companyId };

        if (policyId) {
            if (!mongoose.Types.ObjectId.isValid(policyId)) {
                return throwError("leavePolicy1.policy_id_invalid", StatusCodes.BAD_REQUEST);
            }

            const policy = await CompanyLeavePolicy.findOne({
                _id: new Types.ObjectId(policyId),
                companyId: companyId,
            });

            if (!policy) {
                return throwError("leavePolicy1.policy_not_found", StatusCodes.NOT_FOUND);
            }

            query.policyId = new Types.ObjectId(policyId);
        }

        const parsedStatus = status ? parseCompanyLeaveTypeStatusFilter(status) : undefined;
        if (parsedStatus !== undefined) {
            query.status = parsedStatus;
        }

        const parsedLeaveType = leaveTypeFilter
            ? parseCompanyLeavePaidTypeFilter(leaveTypeFilter)
            : undefined;
        if (parsedLeaveType !== undefined) {
            query.leaveType = parsedLeaveType;
        }

        if (search) {
            query.$or = [
                { leaveName: { $regex: search, $options: "i" } },
                { leaveCode: { $regex: search, $options: "i" } },
            ];
        }

        const [leaveTypes, total] = await Promise.all([
            CompanyLeaveType.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit || 0),
            CompanyLeaveType.countDocuments(query),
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

async function checkLeaveYearType(req: Request, res: Response) {
    try {
        const companyId = await getCompanyId(req);
        const leaveYearTypeRaw = (req.query.leaveYearType as string)?.trim();
        const leaveYearType = leaveYearTypeRaw ? parseInt(leaveYearTypeRaw, 10) : NaN;

        if (
            Number.isNaN(leaveYearType) ||
            !(Object.values(CompanyLeaveYearType) as number[]).includes(leaveYearType)
        ) {
            return throwError(
                "leavePolicy1.leave_year_type_required",
                StatusCodes.BAD_REQUEST
            );
        }

        const existingPolicy = await CompanyLeavePolicy.findOne({
            companyId: companyId,
            leaveYearType,
        });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, undefined, {
            exists: Boolean(existingPolicy),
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

async function updateLeaveType(req: Request, res: Response) {
    try {
        const leaveTypeId = (req.query.leaveTypeId as string)?.trim();

        if (!leaveTypeId || !mongoose.Types.ObjectId.isValid(leaveTypeId)) {
            return throwError("leavePolicy1.leave_type_id_invalid", StatusCodes.BAD_REQUEST);
        }

        const companyId = await getCompanyId(req);

        const leaveType = await CompanyLeaveType.findOne({
            _id: new Types.ObjectId(leaveTypeId),
            companyId: companyId,
        });

        if (!leaveType) {
            return throwError("leavePolicy1.leave_type_not_found", StatusCodes.NOT_FOUND);
        }

        const {
            leaveName,
            leaveCode,
            leaveType: paidType,
            eligibleAfterDays,
            numberOfDaysPerYear,
            carryForwardDays,
            medicalDocumentRequired,
            advanceNoticeRequired,
            advanceNoticeDays,
        } = req.body;

        const normalizedName = String(leaveName ?? "").trim().toLowerCase();
        const normalizedCode = String(leaveCode ?? "").trim().toUpperCase();

        const duplicate = await CompanyLeaveType.findOne({
            _id: { $ne: new Types.ObjectId(leaveTypeId) },
            policyId: leaveType.policyId,
            $or: [
                { leaveName: { $regex: `^${normalizedName}$`, $options: "i" } },
                { leaveCode: normalizedCode },
            ],
        });

        if (duplicate) {
            const isDuplicateName =
                duplicate.leaveName.trim().toLowerCase() === normalizedName;
            return throwError(
                isDuplicateName
                    ? "leavePolicy1.leave_name_duplicate"
                    : "leavePolicy1.leave_code_duplicate",
                StatusCodes.CONFLICT
            );
        }

        leaveType.leaveName = String(leaveName).trim();
        leaveType.leaveCode = String(leaveCode).trim().toUpperCase();
        leaveType.leaveType = Number(paidType) as CompanyLeavePaidType;
        leaveType.eligibleAfterDays = Number(eligibleAfterDays);
        leaveType.numberOfDaysPerYear = Number(numberOfDaysPerYear);
        leaveType.carryForwardDays = Number(carryForwardDays ?? 0);
        leaveType.medicalDocumentRequired =
            medicalDocumentRequired === true || medicalDocumentRequired === "true";
        const isAdvanceRequired =
            advanceNoticeRequired === true || advanceNoticeRequired === "true";
        leaveType.advanceNoticeRequired = isAdvanceRequired;
        leaveType.advanceNoticeDays = isAdvanceRequired
            ? (advanceNoticeDays as { leaveDays: number; applyBeforeDays: number }[]) ?? []
            : [];

        await leaveType.save();

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "leavePolicy1.leave_type_updated",
            { leaveType }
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
        const policyId = (req.query.policyId as string)?.trim();

        if (!policyId || !mongoose.Types.ObjectId.isValid(policyId)) {
            return throwError("leavePolicy1.policy_id_invalid", StatusCodes.BAD_REQUEST);
        }

        const companyId = await getCompanyId(req);
        const companyObjectId = new Types.ObjectId(String(companyId));
        const policyObjectId = new Types.ObjectId(policyId);

        const policy = await CompanyLeavePolicy.findOne({
            _id: policyObjectId,
            companyId: companyObjectId,
        });

        if (!policy) {
            return throwError("leavePolicy1.policy_not_found", StatusCodes.NOT_FOUND);
        }

        const {
            leaveName,
            leaveCode,
            leaveType: paidType,
            eligibleAfterDays,
            numberOfDaysPerYear,
            carryForwardDays,
            medicalDocumentRequired,
            advanceNoticeRequired,
            advanceNoticeDays,
        } = req.body;

        const normalizedName = String(leaveName ?? "").trim().toLowerCase();
        const normalizedCode = String(leaveCode ?? "").trim().toUpperCase();

        const duplicate = await CompanyLeaveType.findOne({
            policyId: policyObjectId,
            $or: [
                { leaveName: { $regex: `^${normalizedName}$`, $options: "i" } },
                { leaveCode: normalizedCode },
            ],
        });

        if (duplicate) {
            const isDuplicateName =
                duplicate.leaveName.trim().toLowerCase() === normalizedName;
            return throwError(
                isDuplicateName
                    ? "leavePolicy1.leave_name_duplicate"
                    : "leavePolicy1.leave_code_duplicate",
                StatusCodes.CONFLICT
            );
        }

        const isAdvanceRequired =
            advanceNoticeRequired === true || advanceNoticeRequired === "true";

        const leaveType = await CompanyLeaveType.create({
            companyId: companyObjectId,
            policyId: policyObjectId,
            leaveName: String(leaveName).trim(),
            leaveCode: String(leaveCode).trim().toUpperCase(),
            leaveType: Number(paidType) as CompanyLeavePaidType,
            status: CompanyLeaveTypeStatus.ACTIVE,
            eligibleAfterDays: Number(eligibleAfterDays),
            numberOfDaysPerYear: Number(numberOfDaysPerYear),
            carryForwardDays: Number(carryForwardDays ?? 0),
            medicalDocumentRequired:
                medicalDocumentRequired === true || medicalDocumentRequired === "true",
            advanceNoticeRequired: isAdvanceRequired,
            advanceNoticeDays: isAdvanceRequired
                ? (advanceNoticeDays as { leaveDays: number; applyBeforeDays: number }[]) ?? []
                : [],
        });

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "leavePolicy1.leave_type_created",
            { leaveType }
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

async function updateLeaveTypeStatus(req: Request, res: Response) {
    try {
        const leaveTypeId = (req.query.leaveTypeId as string)?.trim();

        if (!leaveTypeId || !mongoose.Types.ObjectId.isValid(leaveTypeId)) {
            return throwError("leavePolicy1.leave_type_id_invalid", StatusCodes.BAD_REQUEST);
        }

        const companyId = await getCompanyId(req);

        const leaveType = await CompanyLeaveType.findOne({
            _id: new Types.ObjectId(leaveTypeId),
            companyId: companyId,
        });

        if (!leaveType) {
            return throwError("leavePolicy1.leave_type_not_found", StatusCodes.NOT_FOUND);
        }

        leaveType.status =
            leaveType.status === CompanyLeaveTypeStatus.ACTIVE
                ? CompanyLeaveTypeStatus.INACTIVE
                : CompanyLeaveTypeStatus.ACTIVE;
        await leaveType.save();

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "leavePolicy1.status_updated",
            { leaveType }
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

export default {
    createPolicy,
    getPolicies,
    getLeaveTypes,
    checkLeaveYearType,
    createLeaveType,
    updateLeaveType,
    updateLeaveTypeStatus,
};
