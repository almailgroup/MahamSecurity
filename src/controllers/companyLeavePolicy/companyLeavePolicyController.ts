import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import moment from "moment";
import { StatusCodes } from "http-status-codes";
import { CompanyLeavePolicy } from "../../models/companyLeavePolicyModel";
import { CompanyLeaveType } from "../../models/companyLeaveTypeModel";
import { User } from "../../models/userModel";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import {
    buildCompanyLeaveTypeCreatePayload,
    createCompanyLeaveType,
    exactApplicableForMatch,
    findOverlappingLeavePolicy,
    leavePolicyOverlapMessageKey,
    resolveLeavePolicyApplicableFor,
    usableApplicableForMatch,
} from "../../utils/helper/companyLeavePolicyHelper";
import { getActiveAssignment } from "../../services/guardLeavePolicyService";
import AppStatic from "../../utils/common/AppStatic";
import {
    CompanyLeavePaidType,
    CompanyLeaveTypeStatus,
    CompanyLeaveYearType,
    LeavePolicyApplicableFor,
    UserType,
    normalizeCompanyLeaveYearType,
    normalizeLeavePolicyApplicableFor,
} from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";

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
        const applicableFor = resolveLeavePolicyApplicableFor(req.body.applicableFor);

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

        const overlappingPolicy = await findOverlappingLeavePolicy(
            companyObjectId,
            leaveYearType,
            applicableFor,
            session
        );

        if (overlappingPolicy) {
            if (session.inTransaction()) await session.abortTransaction();
            return throwError(
                leavePolicyOverlapMessageKey(overlappingPolicy.applicableFor),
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
                    applicableFor,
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
            leaveTypes.map((leaveType) =>
                buildCompanyLeaveTypeCreatePayload(companyObjectId, policy._id, leaveType)
            ),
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
        const leaveYearType = leaveYearTypeRaw ? normalizeCompanyLeaveYearType(leaveYearTypeRaw) : undefined;
        const applicableFor = normalizeLeavePolicyApplicableFor((req.query.applicableFor as string)?.trim());
        const usableFor = normalizeLeavePolicyApplicableFor((req.query.usableFor as string)?.trim());
        const applicableForFilter =
            applicableFor !== undefined
                ? exactApplicableForMatch(applicableFor)
                : usableFor !== undefined
                  ? usableApplicableForMatch(usableFor)
                  : {};

        const matchQuery: Record<string, unknown> = {
            companyId: new Types.ObjectId(String(companyId)),
            ...applicableForFilter,
        };

        if (search) {
            matchQuery.policyName = { $regex: search, $options: "i" };
        }

        if (leaveYearType !== undefined) {
            matchQuery.leaveYearType = leaveYearType;
        }

        const countQuery: Record<string, unknown> = { companyId: companyId, ...applicableForFilter };
        if (search) {
            countQuery.policyName = { $regex: search, $options: "i" };
        }
        if (leaveYearType !== undefined) {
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
                        applicableFor: { $ifNull: ["$applicableFor", LeavePolicyApplicableFor.GUARD] },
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

        const policyRecord = {
            ...policy,
            applicableFor: resolveLeavePolicyApplicableFor(policy.applicableFor),
        } as typeof policy & {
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
                applicableFor: policyRecord.applicableFor,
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
        const { userType, _id: loginUserId } = req.user as UserPayload;
        const isAssigneeCaller = [UserType.GUARD, UserType.SITE_SUPERVISOR].includes(userType);
        const subjectIdRaw = String(req.query.assigneeId || req.query.guardId || "").trim();
        console.log({subjectIdRaw});
        
        const applyingForAnother =
            userType === UserType.SITE_SUPERVISOR &&
            Boolean(subjectIdRaw) &&
            subjectIdRaw !== String(loginUserId);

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

        // An employee, or a supervisor opening their own leave, only sees types on
        // their assignment. A supervisor adding leave for a guard passes that guard's
        // policyId and must receive that policy's types, not an empty list.
        if (isAssigneeCaller) {
            if (applyingForAnother) {
                if (!mongoose.Types.ObjectId.isValid(subjectIdRaw)) {
                    return throwError("validation.guard_not_found", StatusCodes.NOT_FOUND);
                }
                const subject = await User.findOne({
                    _id: subjectIdRaw,
                    companyId,
                    userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
                    isDeleted: 0,
                }).select("_id");
                if (!subject) {
                    return throwError("validation.guard_not_found", StatusCodes.NOT_FOUND);
                }
            }

            const assignment = await getActiveAssignment(
                applyingForAnother ? subjectIdRaw : loginUserId
            );
            const requestedPolicyDiffers =
                Boolean(policyId) && String(assignment?.policyId ?? "") !== String(policyId);
            const supervisorLookingUpGuardPolicy =
                userType === UserType.SITE_SUPERVISOR &&
                !applyingForAnother &&
                requestedPolicyDiffers;

            if (!supervisorLookingUpGuardPolicy) {
                if (!assignment?.leaveBalances?.length) {
                    return await preparePaginationResponse(StatusCodes.OK, req, res, [], {
                        total: 0,
                        page: page || 1,
                        limit: limit || 0,
                    });
                }

                if (requestedPolicyDiffers) {
                    return await preparePaginationResponse(StatusCodes.OK, req, res, [], {
                        total: 0,
                        page: page || 1,
                        limit: limit || 0,
                    });
                }

                if (!policyId) {
                    query.policyId = assignment.policyId;
                }

                const assignedTypeIds = assignment.leaveBalances
                    .map((balance) => balance.companyLeaveTypeId)
                    .filter(Boolean);
                query._id = { $in: assignedTypeIds };
            }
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
        const leaveYearType = normalizeCompanyLeaveYearType(leaveYearTypeRaw);

        if (leaveYearType === undefined) {
            return throwError(
                "leavePolicy1.leave_year_type_required",
                StatusCodes.BAD_REQUEST
            );
        }

        const applicableFor = resolveLeavePolicyApplicableFor((req.query.applicableFor as string)?.trim());
        const existingPolicy = await findOverlappingLeavePolicy(
            new Types.ObjectId(String(companyId)),
            leaveYearType,
            applicableFor
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, undefined, {
            exists: Boolean(existingPolicy),
            existingApplicableFor: existingPolicy
                ? resolveLeavePolicyApplicableFor(existingPolicy.applicableFor)
                : null,
            message: existingPolicy ? req.t(leavePolicyOverlapMessageKey(existingPolicy.applicableFor)) : null,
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

        const leaveType = await createCompanyLeaveType(
            companyObjectId,
            policyObjectId,
            {
                leaveName,
                leaveCode,
                leaveType: paidType,
                eligibleAfterDays,
                numberOfDaysPerYear,
                carryForwardDays,
                medicalDocumentRequired,
                advanceNoticeRequired,
                advanceNoticeDays,
            }
        );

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
