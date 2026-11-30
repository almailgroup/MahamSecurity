import { StatusCodes } from "http-status-codes";
import {
    prepareErrorResponse,
    prepareSuccessResponse,
    preparePaginationResponse,
} from "../../utils/handler/responseHandler";
import { Request, Response } from "express";
import type { HydratedDocument } from "mongoose";
import { complain, type complainModelDoc } from "../../models/complainModel";
import { UserPayload } from "../../utils/interface/user";
import {
    ComplainAssignType,
    ComplainHistoryAction,
    ComplainPriority,
    ComplainReviewStatus,
    ComplainStatus,
    ComplainType,
    ExportFormat,
    NotificationType,
    UserType,
    isSiteSideComplainType,
} from "../../utils/enum";
import { Document, UserDocumentType } from "../../models/documentModel";
import mongoose from "mongoose";
import uploadHelper from "../../utils/helper/uploadHelper";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import moment from "moment-timezone";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import { User } from "../../models/userModel";
import {
    sendComplainNotification,
    sendComplainReplyAndStatusUpdateNotification,
    sendComplainReplyNotification,
    sendComplainStatusUpdateNotification,
    sendComplainAssignmentNotification,
} from "../../utils/helper/notificationHelper";
import { isPermission } from "../../middlewares/userPermission";
import { generateNextComplainNumber } from "../../utils/helper/complainSequenceHelper";
import { ComplainHistory } from "../../models/complainHistoryModel";
import { addComplainAuditLog } from "../../utils/helper/complainHistoryHelper";
import {
    buildComplainAssignmentLookupStages,
    assertComplainNotReassignedToCeoAgain,
    canApproveComplain,
    canUserApproveComplain,
    canUserReassignComplain,
    canUserReplyToComplain,
    getActiveSiteForGuard,
    getComplainAssignmentRecipients,
    getComplainStatusWatchers,
    isCompanyComplainViewOnly,
    POST_APPROVAL_COMPLAIN_REVIEW_STATUSES,
    resolveComplainHistoryEntries,
    supervisorHasRoleAccessToComplain,
    siteHasAccessToComplain,
    validateComplainAssignRole,
    applyComplainAssignment,
} from "../../utils/helper/complainHelper";
import ExcelJS from "exceljs";
import ejs from "ejs";
import path from "path";
import { emitNotificationToUser } from "../../utils/helper/socketHelper";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";
import { exportFileTimestamp } from "../../utils/helper/exportLanguageHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";

const resolveComplainCompanyId = async (complainDoc: { userId: mongoose.Types.ObjectId; companyId?: mongoose.Types.ObjectId | null }) => {
    if (complainDoc.companyId) return complainDoc.companyId.toString();
    const creator = await User.findOne({ _id: complainDoc.userId, isDeleted: 0 }).select("companyId");
    return creator?.companyId?.toString() ?? null;
};

const assertComplainCompanyAccess = async (req: Request, complainDoc: { userId: mongoose.Types.ObjectId; companyId?: mongoose.Types.ObjectId | null }) => {
    const companyId = await getCompanyId(req);
    const complainCompanyId = await resolveComplainCompanyId(complainDoc);
    if (!complainCompanyId || complainCompanyId !== companyId.toString()) {
        return false;
    }
    return true;
};

/** Map ticket-style `userType` query to complainType (Postman / portal parity). */
const complainTypeFromCreatorUserType = (creatorUserType: number): number | null => {
    if (creatorUserType === UserType.GUARD) return ComplainType.GUARD;
    if (creatorUserType === UserType.SITE_MANAGEMENT) return ComplainType.SITE_MANAGEMENT;
    if (creatorUserType === UserType.SITE_SUPERVISOR) return ComplainType.SITE_SUPERVISOR;
    return null;
};

const buildComplainListMatch = async (req: Request) => {
    const { _id: userId, userType, roleId } = req.user as UserPayload;
    const status = req.query.status as string;
    const reviewStatus = req.query.reviewStatus as string;
    const priority = req.query.priority as string;
    const complainTypeParam = req.query.complainType as string;
    const siteId = req.query.siteId as string;
    const search = (req.query.search as string)?.trim();
    const fromDate = (req.query.fromDate as string)?.trim();
    const toDate = (req.query.toDate as string)?.trim();
    const listScope = String(req.query.listScope || "").toLowerCase();
    const creatorUserTypeFilter = req.query.userType
        ? Number(String(req.query.userType).split(",")[0])
        : NaN;
    const creatorComplainType = !Number.isNaN(creatorUserTypeFilter)
        ? complainTypeFromCreatorUserType(creatorUserTypeFilter)
        : null;

    const matchStage: Record<string, unknown> = { isDeleted: 0 };
    const andConditions: Record<string, unknown>[] = [];

    if (userType === UserType.GUARD) {
        matchStage.userId = new mongoose.Types.ObjectId(userId);
    } else if (userType === UserType.SITE_MANAGEMENT) {
        const ownConditions = {
            userId: new mongoose.Types.ObjectId(userId),
            complainType: ComplainType.SITE_MANAGEMENT,
        };
        const assignedConditions: Record<string, unknown> = {
            assignToSiteManagementId: new mongoose.Types.ObjectId(userId),
            assignType: ComplainAssignType.SITE_MANAGER,
            reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
        };
        // Guard / SS lists for SM are assigned-only (same as support tickets).
        const assignedCreatorFilter =
            creatorComplainType === ComplainType.GUARD ||
            creatorComplainType === ComplainType.SITE_SUPERVISOR;
        if (assignedCreatorFilter && creatorComplainType != null) {
            assignedConditions.complainType = creatorComplainType;
        }
        if (listScope === "own") {
            andConditions.push(ownConditions);
        } else if (listScope === "assigned" || assignedCreatorFilter) {
            andConditions.push(assignedConditions);
        } else {
            andConditions.push({ $or: [ownConditions, assignedConditions] });
        }
    } else if (userType === UserType.SITE_SUPERVISOR) {
        const ownConditions = {
            userId: new mongoose.Types.ObjectId(userId),
            complainType: ComplainType.SITE_SUPERVISOR,
        };
        const assignedConditions: Record<string, unknown> = {
            assignToSiteSupervisorId: new mongoose.Types.ObjectId(userId),
            assignType: ComplainAssignType.SITE_SUPERVISOR,
            reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
        };
        // `userType=5` / guard complainType → only complains assigned to this SS.
        const assignedCreatorFilter = creatorComplainType === ComplainType.GUARD;
        if (assignedCreatorFilter && creatorComplainType != null) {
            assignedConditions.complainType = creatorComplainType;
        }
        if (listScope === "own") {
            andConditions.push(ownConditions);
        } else if (listScope === "assigned" || assignedCreatorFilter) {
            andConditions.push(assignedConditions);
        } else {
            andConditions.push({ $or: [ownConditions, assignedConditions] });
        }
    } else if (userType === UserType.COMPANY) {
        const companyId = await getCompanyId(req);
        matchStage.companyId = new mongoose.Types.ObjectId(String(companyId));
    } else if (userType === UserType.COMPANY_ROLE) {
        const companyId = await getCompanyId(req);
        matchStage.companyId = new mongoose.Types.ObjectId(String(companyId));
        const supervisor = await User.findById(userId).select("roleId");
        const effectiveRoleId = roleId || supervisor?.roleId;
        andConditions.push({
            $or: [
                { userId: new mongoose.Types.ObjectId(userId) },
                {
                    assignType: ComplainAssignType.ROLE,
                    assignToRoleId: effectiveRoleId
                        ? new mongoose.Types.ObjectId(String(effectiveRoleId))
                        : null,
                    reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
                    $or: [{ assignToUserIds: { $size: 0 } }, { assignToUserIds: { $exists: false } }],
                },
                {
                    assignToUserIds: new mongoose.Types.ObjectId(String(userId)),
                    reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
                },
            ],
        });
    }

    if (search) {
        andConditions.push({
            $or: [
                { subject: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
            ],
        });
    }

    if (status !== undefined && status !== "" && !isNaN(Number(status))) {
        matchStage.status = Number(status);
    }

    if (reviewStatus !== undefined && reviewStatus !== "" && !isNaN(Number(reviewStatus))) {
        matchStage.reviewStatus = Number(reviewStatus);
    }

    if (priority !== undefined && priority !== "" && !isNaN(Number(priority))) {
        const parsedPriority = Number(priority);
        if (
            [
                ComplainPriority.LOW,
                ComplainPriority.MEDIUM,
                ComplainPriority.HIGH,
                ComplainPriority.URGENT,
            ].includes(parsedPriority)
        ) {
            matchStage.priority = parsedPriority;
        }
    }

    if (
        complainTypeParam !== undefined &&
        complainTypeParam !== null &&
        complainTypeParam !== ""
    ) {
        const parsedComplainType = Number(complainTypeParam);
        if (
            [
                ComplainType.GUARD,
                ComplainType.SITE_MANAGEMENT,
                ComplainType.SITE_SUPERVISOR,
            ].includes(parsedComplainType)
        ) {
            matchStage.complainType = parsedComplainType;
        }
    } else if (
        creatorComplainType != null &&
        [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(userType)
    ) {
        // Ticket-style `userType` query (e.g. userType=5 for guards).
        matchStage.complainType = creatorComplainType;
    }

    const creatorUserTypeParam = req.query.creatorUserType as string;
    if (
        creatorUserTypeParam !== undefined &&
        creatorUserTypeParam !== null &&
        creatorUserTypeParam !== "" &&
        !isNaN(Number(creatorUserTypeParam)) &&
        [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)
    ) {
        const creatorUserType = Number(creatorUserTypeParam);
        if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(creatorUserType)) {
            const companyId = await getCompanyId(req);
            const creators = await User.find({
                companyId: new mongoose.Types.ObjectId(String(companyId)),
                userType: creatorUserType,
                isDeleted: 0,
            })
                .select("_id")
                .lean();
            matchStage.userId = {
                $in: creators.map((u) => u._id),
            };
            // Legacy SS rows used SITE_MANAGEMENT (2); keep them visible on the SS list.
            matchStage.complainType =
                creatorUserType === UserType.SITE_SUPERVISOR
                    ? {
                          $in: [
                              ComplainType.SITE_SUPERVISOR,
                              ComplainType.SITE_MANAGEMENT,
                          ],
                      }
                    : ComplainType.SITE_MANAGEMENT;
        }
    }

    if (siteId && mongoose.Types.ObjectId.isValid(siteId)) {
        if (Number(complainTypeParam) === ComplainType.GUARD) {
            // Company filter by Site Management assignee for Guard complains.
            matchStage.assignToSiteManagementId = new mongoose.Types.ObjectId(siteId);
        } else if (isSiteSideComplainType(Number(complainTypeParam))) {
            matchStage.userId = new mongoose.Types.ObjectId(siteId);
        } else {
            matchStage.userId = new mongoose.Types.ObjectId(siteId);
        }
    }

    if (fromDate || toDate) {
        let zone = "UTC";
        if (userType !== UserType.ADMIN && userType !== UserType.SUB_ADMIN) {
            const companyId = await getCompanyId(req);
            if (companyId) {
                const companyTz = await getCompanyAttendanceTimezone(String(companyId));
                zone = resolveAttendanceZone(companyTz);
            }
        }
        const createdAtFilter: Record<string, Date> = {};
        if (fromDate) {
            createdAtFilter.$gte = moment.tz(fromDate, "YYYY-MM-DD", zone).startOf("day").toDate();
        }
        if (toDate) {
            createdAtFilter.$lte = moment.tz(toDate, "YYYY-MM-DD", zone).endOf("day").toDate();
        }
        matchStage.createdAt = createdAtFilter;
    }

    if (andConditions.length) {
        matchStage.$and = andConditions;
    }

    return matchStage;
};

export const createComplain = async (req: Request, res: Response) => {
    try {
        const { subject, description, complainDocument, assignToRoleId, priority } = req.body;
        const trimmedSubject = subject?.trim?.();
        const trimmedDescription = description?.trim?.();
        const { _id: userId, userType } = req.user as UserPayload;
        const resolvedPriority = [
            ComplainPriority.LOW,
            ComplainPriority.MEDIUM,
            ComplainPriority.HIGH,
            ComplainPriority.URGENT,
        ].includes(Number(priority))
            ? Number(priority)
            : ComplainPriority.MEDIUM;

        // Guard + Site Supervisor: select company role at create.
        // Site Management: do not select company role.
        const requiresCompanyRoleOnCreate =
            userType === UserType.GUARD || userType === UserType.SITE_SUPERVISOR;

        if (
            requiresCompanyRoleOnCreate &&
            (!assignToRoleId || !mongoose.Types.ObjectId.isValid(assignToRoleId))
        ) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.assign_role_required",
                StatusCodes.BAD_REQUEST
            );
        }

        const complainType =
            userType === UserType.GUARD
                ? ComplainType.GUARD
                : userType === UserType.SITE_SUPERVISOR
                  ? ComplainType.SITE_SUPERVISOR
                  : ComplainType.SITE_MANAGEMENT;
        const creator = await User.findOne({ _id: userId, isDeleted: 0 }).select("companyId");
        const companyId = creator?.companyId;
        if (!companyId) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.company_not_found",
                StatusCodes.BAD_REQUEST
            );
        }

        if (requiresCompanyRoleOnCreate) {
            await validateComplainAssignRole(assignToRoleId, companyId.toString());
        }

        let complainData: HydratedDocument<complainModelDoc> | null = null;
        for (let attempt = 0; attempt < 12; attempt++) {
            const complainNumber = await generateNextComplainNumber();
            try {
                let defaultSiteManagementId: string | undefined;
                if (userType === UserType.GUARD) {
                    const defaultSite = await getActiveSiteForGuard(userId.toString());
                    if (defaultSite?._id) {
                        defaultSiteManagementId = defaultSite._id;
                    }
                }

                complainData = await complain.create({
                    userId,
                    companyId,
                    complainNumber,
                    complainType,
                    ...(requiresCompanyRoleOnCreate ? { assignToRoleId } : {}),
                    ...(defaultSiteManagementId ? { defaultSiteManagementId } : {}),
                    subject: trimmedSubject,
                    description: trimmedDescription,
                    priority: resolvedPriority,
                    status: ComplainStatus.PENDING,
                    reviewStatus: ComplainReviewStatus.PENDING_REVIEW,
                });
                break;
            } catch (e: any) {
                if (e?.code === 11000) continue;
                throw e;
            }
        }

        if (!complainData) {
            return await prepareErrorResponse(
                req,
                res,
                "error.internal_server_error",
                StatusCodes.INTERNAL_SERVER_ERROR
            );
        }

        await addComplainAuditLog({
            complainId: complainData._id,
            actionBy: { user: userId, userType },
            fromStatus: null,
            toStatus: ComplainReviewStatus.PENDING_REVIEW,
            action: ComplainHistoryAction.COMPLAINT_CREATED,
        });

        if (Array.isArray(complainDocument) && complainDocument.length > 0) {
            await uploadHelper.createDocuments(
                complainDocument,
                userId,
                UserDocumentType.COMPLAIN,
                undefined,
                complainData._id
            );
        }

        await sendComplainNotification({
            senderId: userId.toString(),
            recipientId: companyId.toString(),
            senderType: userType,
            recipientType: UserType.COMPANY,
            complainId: complainData._id.toString(),
        });

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "complain.Complaint_created_successfully"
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

export const getComplain = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const matchStage = await buildComplainListMatch(req);

        const pipeline: mongoose.PipelineStage[] = [
            { $match: matchStage },
            ...buildComplainAssignmentLookupStages(),
            {
                $lookup: {
                    from: "users",
                    localField: "userId",
                    foreignField: "_id",
                    as: "user",
                    pipeline: [
                        { $match: { isDeleted: 0 } },
                    ],
                },
            },
            { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
            {
                $lookup: {
                    from: "documents",
                    localField: "_id",
                    foreignField: "complain",
                    as: "allDocuments",
                    pipeline: [
                        {
                            $match: {
                                type: {
                                    $in: [UserDocumentType.COMPLAIN, UserDocumentType.COMPLAIN_REPLY],
                                },
                                isDeleted: 0,
                            },
                        },
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                fileUrl: 1,
                                fileType: 1,
                                fileSize: 1,
                                thumbnail: 1,
                                type: 1,
                            },
                        },
                    ],
                },
            },
            {
                $addFields: {
                    documents: {
                        $filter: {
                            input: "$allDocuments",
                            as: "doc",
                            cond: { $eq: ["$$doc.type", UserDocumentType.COMPLAIN] },
                        },
                    },
                    replyDocuments: {
                        $filter: {
                            input: "$allDocuments",
                            as: "doc",
                            cond: { $eq: ["$$doc.type", UserDocumentType.COMPLAIN_REPLY] },
                        },
                    },
                },
            },
            { $project: { allDocuments: 0 } },
            {
                $facet: {
                    data: [
                        { $sort: { createdAt: -1 } },
                        ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
                        {
                            $project: {
                                _id: 1,
                                complainNumber: 1,
                                complainType: 1,
                                subject: 1,
                                description: 1,
                                priority: 1,
                                status: 1,
                                reviewStatus: 1,
                                reply: 1,
                                createdAt: 1,
                                updatedAt: 1,
                                assignType: 1,
                                assignToRoleId: 1,
                                assignToSiteManagementId: 1,
                                assignToSiteSupervisorId: 1,
                                defaultSiteManagementId: 1,
                                assignToUserIds: 1,
                                assignedTo: 1,
                                assignToRoleData: { roleName: "$assignToRoleData.roleName" },
                                assignToSiteManagementData: {
                                    name: "$assignToSiteManagementData.name",
                                },
                                assignToSiteSupervisorData: {
                                    name: "$assignToSiteSupervisorData.name",
                                },
                                assignToUsersData: 1,
                                assignmentNotes: 1,
                                resolvedAt: 1,
                                resolvedBy: 1,
                                escalatedAt: 1,
                                approvedAt: 1,
                                assignedAt: 1,
                                user: {
                                    _id: "$user._id",
                                    name: "$user.name",
                                    email: "$user.email",
                                    mobile: "$user.mobile",
                                    profileImage: "$user.profileImage",
                                    userType: "$user.userType",
                                },
                                documents: 1,
                                replyDocuments: 1,
                            },
                        },
                    ],
                    total: [{ $count: "count" }],
                },
            },
        ];

        const result = await complain.aggregate(pipeline);
        const complaints = result[0]?.data || [];
        const total = result[0]?.total[0]?.count || 0;

        const { userType: listUserType, roleId: listRoleId } = req.user as UserPayload;
        const listCompanyId = (await getCompanyId(req)).toString();
        const enrichedComplaints = await Promise.all(
            complaints.map(async (item: Record<string, unknown>) => ({
                ...item,
                canApprove: await canUserApproveComplain(
                    { userType: listUserType, roleId: listRoleId?.toString() },
                    item as Parameters<typeof canUserApproveComplain>[1],
                    listCompanyId
                ),
            }))
        );

        return await preparePaginationResponse(StatusCodes.OK, req, res, enrichedComplaints, {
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
};

export const updateComplain = async (req: Request, res: Response) => {
    try {
        const { complainId, subject, description, complainDocument, removecomplainDocument, assignToRoleId, priority } = req.body;
        const { _id: userId, userType } = req.user as UserPayload;

        const existingComplain = await complain.findOne({ _id: complainId, isDeleted: 0 });
        if (!existingComplain) {
            return await prepareErrorResponse(req, res, "complain.Complaint_not_found", StatusCodes.NOT_FOUND);
        }

        if ([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR, UserType.GUARD].includes(userType)) {
            if (existingComplain.userId.toString() !== userId.toString()) {
                return await prepareErrorResponse(req, res, "complain.Unauthorized_to_update_complaint", StatusCodes.FORBIDDEN);
            }
        } else if (!(await assertComplainCompanyAccess(req, existingComplain as any))) {
            return await prepareErrorResponse(req, res, "complain.Unauthorized_to_update_complaint", StatusCodes.FORBIDDEN);
        }

        if (existingComplain.status === ComplainStatus.RESOLVED) {
            return await prepareErrorResponse(req, res, "complain.Cannot_update_resolved_complaint", StatusCodes.BAD_REQUEST);
        }

        const reviewStatus = existingComplain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
        if (reviewStatus !== ComplainReviewStatus.PENDING_REVIEW) {
            return await prepareErrorResponse(req, res, "complain.Cannot_update_approved_complaint", StatusCodes.BAD_REQUEST);
        }

        const updateData: Record<string, any> = {};
        if (subject) updateData.subject = subject.trim();
        if (description) updateData.description = description.trim();
        if (priority !== undefined && priority !== null && priority !== "") {
            const resolvedPriority = Number(priority);
            if (
                ![
                    ComplainPriority.LOW,
                    ComplainPriority.MEDIUM,
                    ComplainPriority.HIGH,
                    ComplainPriority.URGENT,
                ].includes(resolvedPriority)
            ) {
                return await prepareErrorResponse(req, res, "complain.priority_invalid", StatusCodes.BAD_REQUEST);
            }
            updateData.priority = resolvedPriority;
        }
        if (assignToRoleId) {
            if (!mongoose.Types.ObjectId.isValid(assignToRoleId)) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.invalid_assign_role",
                    StatusCodes.BAD_REQUEST
                );
            }
            const companyId = await resolveComplainCompanyId(existingComplain as any);
            if (!companyId) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.company_not_found",
                    StatusCodes.BAD_REQUEST
                );
            }
            await validateComplainAssignRole(assignToRoleId, companyId);
            updateData.assignToRoleId = assignToRoleId;
        }
        await complain.findByIdAndUpdate(complainId, { $set: updateData });

        if (Array.isArray(complainDocument)) {
            const existingDocuments = await Document.find({
                complain: complainId,
                type: UserDocumentType.COMPLAIN,
                isDeleted: 0,
            });
            for (const newDoc of complainDocument) {
                const match = existingDocuments.find((doc) => doc.fileUrl === newDoc.path);
                if (match) {
                    await Document.findByIdAndUpdate(match._id, {
                        name: newDoc.name,
                        fileUrl: newDoc.path,
                        fileType: newDoc.type,
                        fileSize: newDoc.size,
                        thumbnail: newDoc.thumbnail,
                    });
                } else {
                    await uploadHelper.createDocuments(
                        [newDoc],
                        userId,
                        UserDocumentType.COMPLAIN,
                        undefined,
                        complainId
                    );
                }
            }
        }

        if (Array.isArray(removecomplainDocument) && removecomplainDocument.length > 0) {
            await uploadHelper.removeDocuments(removecomplainDocument, userId.toString(), UserDocumentType.COMPLAIN);
        }

        await addComplainAuditLog({
            complainId,
            actionBy: { user: userId, userType },
            fromStatus: existingComplain.status ?? ComplainStatus.IN_PROGRESS,
            toStatus: existingComplain.status ?? ComplainStatus.IN_PROGRESS,
            action: ComplainHistoryAction.COMPLAINT_UPDATED,
        });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "complain.Complaint_updated_successfully");
    } catch (error: any) {
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
};

export const deleteComplain = async (req: Request, res: Response) => {
    try {
        const complainId = req.query.complainId as string;
        const { _id: userId, userType } = req.user as UserPayload;
        const existingComplain = await complain.findOne({ _id: complainId });
        if (!existingComplain || existingComplain.isDeleted === 1) {
            return await prepareErrorResponse(req, res, "complain.Complaint_not_found", StatusCodes.NOT_FOUND);
        }

        if (![UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR, UserType.GUARD].includes(userType)) {
            return await prepareErrorResponse(req, res, "complain.Unauthorized_to_delete_complaint", StatusCodes.FORBIDDEN);
        }
        if (existingComplain.userId.toString() !== userId.toString()) {
            return await prepareErrorResponse(req, res, "complain.Unauthorized_to_delete_complaint", StatusCodes.FORBIDDEN);
        }

        if (existingComplain.status === ComplainStatus.RESOLVED) {
            return await prepareErrorResponse(req, res, "complain.Cannot_delete_resolved_complaint", StatusCodes.BAD_REQUEST);
        }

        const reviewStatus = existingComplain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
        if (reviewStatus !== ComplainReviewStatus.PENDING_REVIEW) {
            return await prepareErrorResponse(req, res, "complain.Cannot_delete_approved_complaint", StatusCodes.BAD_REQUEST);
        }

        await addComplainAuditLog({
            complainId,
            actionBy: { user: userId, userType },
            fromStatus: existingComplain.status ?? ComplainStatus.IN_PROGRESS,
            toStatus: existingComplain.status ?? ComplainStatus.IN_PROGRESS,
            action: ComplainHistoryAction.COMPLAINT_DELETED,
        });

        await complain.findByIdAndUpdate(complainId, { $set: { isDeleted: 1 } });
        await Document.updateMany(
            { complain: complainId, type: UserDocumentType.COMPLAIN, isDeleted: 0 },
            { $set: { isDeleted: 1 } }
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "complain.Complaint_deleted_successfully");
    } catch (error: any) {
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
};

export const statusUpdateComplain = async (req: Request, res: Response) => {
    try {
        const { complainId, status, reply, replyDocument, removereplyDocument } = req.body;
        const { _id: userId, userType, roleId } = req.user as UserPayload;

        const existingComplain = await complain.findOne({ _id: complainId, isDeleted: 0 });
        if (!existingComplain) {
            return await prepareErrorResponse(req, res, "complain.Complaint_not_found", StatusCodes.NOT_FOUND);
        }

        const canReply = await canUserReplyToComplain(
            { _id: userId.toString(), userType, roleId: roleId?.toString() },
            existingComplain as any
        );
        if (!canReply) {
            return await prepareErrorResponse(req, res, "complain.Unauthorized_to_update_status", StatusCodes.FORBIDDEN);
        }

        const newStatus = Number(status);

        const updateData: Record<string, unknown> = { status: newStatus };
        if (reply) updateData.reply = reply;

        const previousStatus = existingComplain.status;
        const becomesResolved =
            previousStatus !== ComplainStatus.RESOLVED && newStatus === ComplainStatus.RESOLVED;

        if (becomesResolved) {
            updateData.resolvedAt = new Date();
            updateData.resolvedBy = userId;
        }

        const updatedComplain: any = await complain
            .findByIdAndUpdate(complainId, { $set: updateData }, { new: true })
            .populate("userId", "name email mobile");

        if (Array.isArray(replyDocument) && replyDocument.length > 0) {
            const normalizedReplyDocs = replyDocument.map((doc: any) => ({
                ...doc,
                path: doc.path || doc.fileUrl || doc.url || "",
                thumbnail: doc.thumbnail ? String(doc.thumbnail) : "",
            }));
            await uploadHelper.createDocuments(
                normalizedReplyDocs,
                userId,
                UserDocumentType.COMPLAIN_REPLY,
                undefined,
                complainId
            );
        }
        if (Array.isArray(removereplyDocument) && removereplyDocument.length > 0) {
            await uploadHelper.removeDocuments(removereplyDocument, userId.toString(), UserDocumentType.COMPLAIN_REPLY);
        }

        const prev = previousStatus ?? ComplainStatus.IN_PROGRESS;
        const trimmedReply = typeof reply === "string" && reply.trim().length > 0 ? reply.trim() : "";
        const hasReplyActivity = Boolean(trimmedReply) || (Array.isArray(replyDocument) && replyDocument.length > 0);
        const statusChanged = newStatus !== prev;

        let historyAction = ComplainHistoryAction.STATUS_CHANGED;
        if (hasReplyActivity && statusChanged) historyAction = ComplainHistoryAction.REPLY_AND_STATUS_CHANGED;
        else if (hasReplyActivity) historyAction = ComplainHistoryAction.REPLY_ADDED;

        if (hasReplyActivity || statusChanged) {
            await addComplainAuditLog({
                complainId,
                actionBy: { user: userId, userType },
                assignToRoleId: existingComplain.assignToRoleId as any,
                assignToSiteManagementId: existingComplain.assignToSiteManagementId as any,
                assignToSiteSupervisorId: existingComplain.assignToSiteSupervisorId as any,
                assignToUserIds: existingComplain.assignToUserIds as any,
                fromStatus: prev,
                toStatus: newStatus,
                action: historyAction,
                reply: hasReplyActivity ? trimmedReply || null : null,
            });

            const recipientId = updatedComplain.userId._id.toString();
            const baseNotifyPayload = {
                senderId: userId.toString(),
                recipientId,
                senderType: userType,
                recipientType: UserType.GUARD,
                complainId: complainId.toString(),
            };
            const notificationType =
                hasReplyActivity && statusChanged
                    ? NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE
                    : statusChanged
                      ? NotificationType.COMPLAIN_STATUS_UPDATE
                      : NotificationType.COMPLAIN_REPLY;
            if (hasReplyActivity && statusChanged) {
                await sendComplainReplyAndStatusUpdateNotification(baseNotifyPayload);
            } else if (statusChanged) {
                await sendComplainStatusUpdateNotification(baseNotifyPayload);
            } else if (hasReplyActivity) {
                await sendComplainReplyNotification(baseNotifyPayload);
            }

            const companyId = await resolveComplainCompanyId(existingComplain as any);
            if (companyId) {
                const watchers = await getComplainStatusWatchers(existingComplain as any, companyId);
                const alreadyNotified = new Set([recipientId, userId.toString()]);
                await Promise.all(
                    watchers
                        .filter((watcher) => !alreadyNotified.has(watcher.id))
                        .map((watcher) =>
                            emitNotificationToUser({
                                userId: watcher.id,
                                type: "new",
                                payload: {
                                    notificationType,
                                    complainId: complainId.toString(),
                                    status: newStatus,
                                },
                            })
                        )
                );
            }
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "complain.Complaint_status_updated_successfully");
    } catch (error: any) {
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
};

export const getComplainOneDetails = async (req: Request, res: Response) => {
    try {
        const complainId = req.query.complainId as string;
        const { _id: userId, userType, roleId } = req.user as UserPayload;

        if (!complainId || !mongoose.Types.ObjectId.isValid(complainId)) {
            return await prepareErrorResponse(req, res, "complain.Invalid_complaint_id", StatusCodes.BAD_REQUEST);
        }

        const existingComplain = await complain.findOne({ _id: complainId, isDeleted: 0 }).lean();
        if (!existingComplain) {
            return await prepareErrorResponse(req, res, "complain.Complaint_not_found", StatusCodes.NOT_FOUND);
        }

        if (userType === UserType.GUARD) {
            if (existingComplain.userId.toString() !== userId.toString()) {
                return await prepareErrorResponse(req, res, "complain.Unauthorized_to_view_complaint", StatusCodes.FORBIDDEN);
            }
        } else if (
            userType === UserType.SITE_MANAGEMENT ||
            userType === UserType.SITE_SUPERVISOR
        ) {
            const isCreator = existingComplain.userId.toString() === userId.toString();
            const isAssignee = siteHasAccessToComplain(
                existingComplain as any,
                userId.toString(),
                userType === UserType.SITE_MANAGEMENT
                    ? ComplainAssignType.SITE_MANAGER
                    : ComplainAssignType.SITE_SUPERVISOR
            );
            if (!isCreator && !isAssignee) {
                return await prepareErrorResponse(req, res, "complain.Unauthorized_to_view_complaint", StatusCodes.FORBIDDEN);
            }
        } else if (userType === UserType.COMPANY) {
            if (!(await assertComplainCompanyAccess(req, existingComplain as any))) {
                return await prepareErrorResponse(req, res, "complain.Unauthorized_to_view_complaint", StatusCodes.FORBIDDEN);
            }
        } else if (userType === UserType.COMPANY_ROLE) {
            const hasAccess =
                (await assertComplainCompanyAccess(req, existingComplain as any)) &&
                (supervisorHasRoleAccessToComplain(existingComplain as any, userId.toString(), roleId as any) ||
                    existingComplain.reviewStatus === ComplainReviewStatus.PENDING_REVIEW);
            if (!hasAccess) {
                return await prepareErrorResponse(req, res, "complain.Unauthorized_to_view_complaint", StatusCodes.FORBIDDEN);
            }
        } else {
            return await prepareErrorResponse(req, res, "complain.Unauthorized_user", StatusCodes.FORBIDDEN);
        }

        const [documents, complainUser, resolvedByUser, historyDoc, assignmentRows] = await Promise.all([
            Document.find({
                complain: complainId,
                isDeleted: 0,
                type: { $in: [UserDocumentType.COMPLAIN, UserDocumentType.COMPLAIN_REPLY] },
            }).select("_id name fileUrl fileType fileSize thumbnail type"),
            User.findById(existingComplain.userId).select("_id name email mobile profileImage userType"),
            existingComplain.resolvedBy
                ? User.findById(existingComplain.resolvedBy).select("_id name email mobile profileImage userType")
                : null,
            ComplainHistory.findOne({ complainId: existingComplain._id }).lean(),
            complain.aggregate([
                { $match: { _id: new mongoose.Types.ObjectId(complainId) } },
                ...buildComplainAssignmentLookupStages(),
                {
                    $project: {
                        assignedTo: 1,
                        assignToRoleData: { roleName: "$assignToRoleData.roleName" },
                        assignToSiteManagementData: {
                            name: "$assignToSiteManagementData.name",
                        },
                        assignToSiteSupervisorData: {
                            name: "$assignToSiteSupervisorData.name",
                        },
                        assignToUsersData: { _id: 1, name: 1 },
                    },
                },
            ]),
        ]);

        const assignment = assignmentRows[0] ?? {};
        const history = await resolveComplainHistoryEntries(historyDoc?.history ?? []);
        const canReply = await canUserReplyToComplain(
            { _id: userId.toString(), userType, roleId: roleId?.toString() },
            existingComplain as any
        );
        const canReassign = await canUserReassignComplain(
            { userType, roleId: roleId?.toString() },
            existingComplain as any
        );
        const companyViewOnly = userType === UserType.COMPANY && isCompanyComplainViewOnly(existingComplain as any);
        const detailsCompanyId = (await getCompanyId(req)).toString();
        const canApprove = await canUserApproveComplain(
            { userType, roleId: roleId?.toString() },
            existingComplain as any,
            detailsCompanyId
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "complain.Complaint_details_fetched_successfully", {
            ...existingComplain,
            user: complainUser,
            resolvedBy: resolvedByUser,
            documents: documents.filter((doc) => doc.type === UserDocumentType.COMPLAIN),
            replyDocuments: documents.filter((doc) => doc.type === UserDocumentType.COMPLAIN_REPLY),
            history,
            assignedTo: assignment.assignedTo ?? null,
            assignToRoleData: assignment.assignToRoleData ?? null,
            assignToSiteManagementData: assignment.assignToSiteManagementData ?? null,
            assignToSiteSupervisorData: assignment.assignToSiteSupervisorData ?? null,
            assignToUsersData: assignment.assignToUsersData ?? [],
            canReply,
            canReassign,
            canApprove,
            companyViewOnly,
        });
    } catch (error: any) {
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
};

export const approveComplain = async (req: Request, res: Response) => {
    try {
        const { complainId, assignType, assignTo, assignToUserIds, assignmentNotes } = req.body;
        const { _id: userId, userType } = req.user as UserPayload;
        const companyId = (await getCompanyId(req)).toString();

        const existingComplain = await complain.findOne({ _id: complainId, isDeleted: 0 });
        if (!existingComplain) {
            return await prepareErrorResponse(req, res, "complain.Complaint_not_found", StatusCodes.NOT_FOUND);
        }
        if (!(await assertComplainCompanyAccess(req, existingComplain as any))) {
            return await prepareErrorResponse(req, res, "complain.Unauthorized_to_approve_complaint", StatusCodes.FORBIDDEN);
        }
        if (!canApproveComplain(existingComplain)) {
            return await prepareErrorResponse(req, res, "complain.complaint_cannot_be_approved", StatusCodes.BAD_REQUEST);
        }

        const resolvedAssignTypeNum = Number(assignType ?? ComplainAssignType.ROLE);
        let resolvedRoleId =
            resolvedAssignTypeNum === ComplainAssignType.ROLE
                ? assignTo || existingComplain.assignToRoleId?.toString()
                : null;
        let resolvedSiteId =
            resolvedAssignTypeNum === ComplainAssignType.SITE_SUPERVISOR ||
            resolvedAssignTypeNum === ComplainAssignType.SITE_MANAGER
                ? assignTo
                : null;
        const fromReviewStatus =
            existingComplain.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;

        // Assignment matrix by creator:
        // Guard → Site Supervisor | Site Manager | Company Role
        // Site Supervisor → Site Manager | Company Role
        // Site Management → Company Role only
        const creatorType = existingComplain.complainType;
        const allowedAssignTypes =
            creatorType === ComplainType.GUARD
                ? [
                      ComplainAssignType.ROLE,
                      ComplainAssignType.SITE_SUPERVISOR,
                      ComplainAssignType.SITE_MANAGER,
                  ]
                : creatorType === ComplainType.SITE_SUPERVISOR
                  ? [ComplainAssignType.ROLE, ComplainAssignType.SITE_MANAGER]
                  : [ComplainAssignType.ROLE];

        if (!allowedAssignTypes.includes(resolvedAssignTypeNum)) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.invalid_assign_type",
                StatusCodes.BAD_REQUEST
            );
        }

        let recipients: { id: string; type: number }[] = [];

        if (resolvedAssignTypeNum === ComplainAssignType.ROLE) {
            if (!resolvedRoleId) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.assign_role_required",
                    StatusCodes.BAD_REQUEST
                );
            }
            recipients = await applyComplainAssignment({
                complainId,
                complainDoc: existingComplain,
                assignment: {
                    assignType: ComplainAssignType.ROLE,
                    assignToRoleId: resolvedRoleId,
                    assignToUserIds,
                    assignmentNotes,
                },
                companyId,
                actionBy: { user: userId, userType },
                isApprove: true,
                toReviewStatus: ComplainReviewStatus.APPROVED,
                fromReviewStatus,
            });
        } else {
            if (!resolvedSiteId) {
                if (resolvedAssignTypeNum === ComplainAssignType.SITE_MANAGER) {
                    if (creatorType === ComplainType.SITE_MANAGEMENT) {
                        resolvedSiteId = existingComplain.userId?.toString();
                    } else if (creatorType === ComplainType.GUARD) {
                        resolvedSiteId =
                            existingComplain.defaultSiteManagementId?.toString() || null;
                        if (!resolvedSiteId) {
                            const defaultSite = await getActiveSiteForGuard(
                                existingComplain.userId.toString()
                            );
                            resolvedSiteId = defaultSite?._id;
                        }
                    } else if (creatorType === ComplainType.SITE_SUPERVISOR) {
                        const { getSiteSupervisorAssignedSiteIds } = await import(
                            "../../utils/helper/siteSupervisorHelper"
                        );
                        const sites = await getSiteSupervisorAssignedSiteIds(
                            existingComplain.userId,
                            companyId
                        );
                        resolvedSiteId = sites[0]?.toString();
                    }
                } else {
                    const { getSiteSupervisorUserIdsForSite } = await import(
                        "../../utils/helper/siteSupervisorHelper"
                    );
                    let siteForSupervisors: any =
                        creatorType === ComplainType.SITE_MANAGEMENT
                            ? existingComplain.userId
                            : existingComplain.defaultSiteManagementId;
                    if (!siteForSupervisors && creatorType === ComplainType.GUARD) {
                        const defaultSite = await getActiveSiteForGuard(
                            existingComplain.userId.toString()
                        );
                        siteForSupervisors = defaultSite?._id;
                    }
                    if (!siteForSupervisors) {
                        return await prepareErrorResponse(
                            req,
                            res,
                            "complain.no_active_site_for_guard",
                            StatusCodes.BAD_REQUEST
                        );
                    }
                    const supervisorIds = await getSiteSupervisorUserIdsForSite(
                        siteForSupervisors,
                        companyId
                    );
                    resolvedSiteId = supervisorIds[0]?.toString();
                }
            }
            if (!resolvedSiteId) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.no_active_site_for_guard",
                    StatusCodes.BAD_REQUEST
                );
            }
            recipients = await applyComplainAssignment({
                complainId,
                complainDoc: existingComplain,
                assignment: {
                    assignType: resolvedAssignTypeNum,
                    ...(resolvedAssignTypeNum === ComplainAssignType.SITE_MANAGER
                        ? { assignToSiteManagementId: resolvedSiteId }
                        : { assignToSiteSupervisorId: resolvedSiteId }),
                    assignmentNotes,
                },
                companyId,
                actionBy: { user: userId, userType },
                isApprove: true,
                toReviewStatus: ComplainReviewStatus.APPROVED,
                fromReviewStatus,
            });
        }

        for (const recipient of recipients) {
            await sendComplainAssignmentNotification({
                senderId: userId.toString(),
                recipientId: recipient.id,
                senderType: userType,
                recipientType: recipient.type,
                complainId: complainId.toString(),
            });
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "complain.Complaint_approved_successfully");
    } catch (error: any) {
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
};

export const reassignComplain = async (req: Request, res: Response) => {
    try {
        const { complainId, assignType, assignTo, assignToUserIds, assignmentNotes } = req.body;
        const { _id: userId, userType, roleId } = req.user as UserPayload;
        const companyId = (await getCompanyId(req)).toString();

        const existingComplain = await complain.findOne({ _id: complainId, isDeleted: 0 });
        if (!existingComplain) {
            return await prepareErrorResponse(req, res, "complain.Complaint_not_found", StatusCodes.NOT_FOUND);
        }

        const canReassign = await canUserReassignComplain({ userType, roleId: roleId?.toString() }, existingComplain as any);
        if (!canReassign) {
            return await prepareErrorResponse(req, res, "complain.Unauthorized_to_reassign_complaint", StatusCodes.FORBIDDEN);
        }

        const resolvedAssignToRoleId =
            Number(assignType) === ComplainAssignType.ROLE ? assignTo : undefined;
        const assignToSiteManagementId =
            Number(assignType) === ComplainAssignType.SITE_MANAGER ? assignTo : undefined;
        const assignToSiteSupervisorId =
            Number(assignType) === ComplainAssignType.SITE_SUPERVISOR ? assignTo : undefined;

        await assertComplainNotReassignedToCeoAgain(
            { userType, roleId: roleId?.toString(), userId: userId.toString() },
            assignType,
            resolvedAssignToRoleId
        );

        const previousRecipients = await getComplainAssignmentRecipients({
            assignType: existingComplain.assignType,
            assignToRoleId: existingComplain.assignToRoleId as any,
            assignToSiteManagementId: existingComplain.assignToSiteManagementId as any,
            assignToSiteSupervisorId: existingComplain.assignToSiteSupervisorId as any,
            assignToUserIds: existingComplain.assignToUserIds as any,
            companyId,
        });

        const recipients = await applyComplainAssignment({
            complainId,
            complainDoc: existingComplain,
            assignment: {
                assignType,
                assignToRoleId: resolvedAssignToRoleId,
                assignToSiteManagementId,
                assignToSiteSupervisorId,
                assignToUserIds,
                assignmentNotes,
            },
            companyId,
            actionBy: { user: userId, userType },
            isReassign: true,
            toReviewStatus: ComplainReviewStatus.APPROVED,
            fromReviewStatus:
                existingComplain.reviewStatus ?? ComplainReviewStatus.ESCALATED,
        });

        for (const recipient of recipients) {
            await sendComplainAssignmentNotification({
                senderId: userId.toString(),
                recipientId: recipient.id,
                senderType: userType,
                recipientType: recipient.type,
                complainId: complainId.toString(),
            });
        }

        const nextRecipientIds = new Set(recipients.map((recipient) => recipient.id));
        nextRecipientIds.add(userId.toString());
        await Promise.all(
            previousRecipients
                .filter((recipient) => !nextRecipientIds.has(recipient.id))
                .map((recipient) =>
                    emitNotificationToUser({
                        userId: recipient.id,
                        type: "new",
                        payload: {
                            notificationType: NotificationType.COMPLAIN_ASSIGNED,
                            complainId: complainId.toString(),
                        },
                    })
                )
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "complain.Complaint_reassigned_successfully");
    } catch (error: any) {
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
};

const getComplainStatusLabel = (status: number, t: (key: string) => string) => {
    switch (Number(status)) {
        case ComplainStatus.IN_PROGRESS:
            return t("complain.in_progress") || "In Progress";
        case ComplainStatus.RESOLVED:
            return t("complain.resolved") || "Resolved";
        case ComplainStatus.CLOSED:
            return t("complain.closed") || "Closed";
        case ComplainStatus.PENDING:
        default:
            return t("complain.pending") || "Pending";
    }
};

const getComplainReviewStatusLabel = (reviewStatus: number, t: (key: string) => string) => {
    switch (Number(reviewStatus)) {
        case ComplainReviewStatus.APPROVED:
            return t("complain.approved") || "Approved";
        case ComplainReviewStatus.ESCALATED:
            return t("complain.escalated") || "Escalated";
        case ComplainReviewStatus.PENDING_REVIEW:
        default:
            return t("complain.pending") || "Pending";
    }
};

const getComplainPriorityLabel = (priority: number | undefined | null, t: (key: string) => string) => {
    switch (Number(priority)) {
        case ComplainPriority.LOW:
            return t("complain.priority_low") || "Low";
        case ComplainPriority.HIGH:
            return t("complain.priority_high") || "High";
        case ComplainPriority.URGENT:
            return t("complain.priority_urgent") || "Urgent";
        case ComplainPriority.MEDIUM:
        default:
            return t("complain.priority_medium") || "Medium";
    }
};

const getComplainAssignedToExportLabel = (
    item: any,
    t: (key: string) => string
) => {
    if (item?.assignedTo?.trim?.()) return String(item.assignedTo).trim();

    const reviewStatus = item?.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    if (reviewStatus === ComplainReviewStatus.PENDING_REVIEW) {
        return item?.assignToRoleData?.roleName || t("complain.pending") || "Pending Review";
    }

    if (POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)) {
        if (item?.assignToRoleData?.roleName) {
            const userNames = (item.assignToUsersData ?? [])
                .map((u: any) => u?.name)
                .filter(Boolean)
                .join(", ");
            return userNames
                ? `${item.assignToRoleData.roleName} (Role) - ${userNames}`
                : `${item.assignToRoleData.roleName} (Role)`;
        }
        if (item?.assignToSiteSupervisorData?.name) {
            return `Site Supervisor: ${item.assignToSiteSupervisorData.name}`;
        }
        if (item?.assignToSiteManagementData?.name) {
            return `Site Management: ${item.assignToSiteManagementData.name}`;
        }
        if (reviewStatus === ComplainReviewStatus.ESCALATED) {
            return t("complain.company") || "Company";
        }
    }

    return "-";
};

const fetchComplaintsForExport = async (req: Request) => {
    const matchStage = await buildComplainListMatch(req);
    const pipeline: mongoose.PipelineStage[] = [
        { $match: matchStage },
        ...buildComplainAssignmentLookupStages(),
        {
            $lookup: {
                from: "users",
                localField: "userId",
                foreignField: "_id",
                as: "user",
                pipeline: [{ $match: { isDeleted: 0 } }],
            },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
        { $sort: { createdAt: -1 } },
        {
            $project: {
                _id: 1,
                subject: 1,
                description: 1,
                priority: 1,
                status: 1,
                reviewStatus: 1,
                createdAt: 1,
                assignedTo: 1,
                assignToRoleData: { roleName: "$assignToRoleData.roleName" },
                assignToSiteManagementData: { name: "$assignToSiteManagementData.name" },
                assignToSiteSupervisorData: { name: "$assignToSiteSupervisorData.name" },
                assignToUsersData: 1,
                user: {
                    _id: "$user._id",
                    name: "$user.name",
                },
            },
        },
    ];

    return complain.aggregate(pipeline);
};

export const exportComplain = async (req: Request, res: Response) => {
    try {
        const exportType = Number(req.query.exportType || ExportFormat.EXCEL);
        if (![ExportFormat.EXCEL, ExportFormat.PDF].includes(exportType)) {
            return prepareErrorResponse(
                req,
                res,
                "complain.export.invalid_export_type",
                StatusCodes.BAD_REQUEST
            );
        }

        const complaints = await fetchComplaintsForExport(req);
        const companyId = await getCompanyId(req);
        const timezone = resolveAttendanceZone(
            await getCompanyAttendanceTimezone(String(companyId))
        );
        const lng = (req.language || req.headers.lang || "en").toString().split("-")[0];
        if (typeof req.i18n?.reloadResources === "function") {
            await req.i18n.reloadResources(lng, "translation");
        }
        const fixedT =
            typeof req.i18n?.getFixedT === "function"
                ? req.i18n.getFixedT(lng, "translation")
                : req.t.bind(req);

        const exportFallbacks: Record<string, string> = {
            "complain.export.report_title": "Complain List Report",
            "complain.export.guard_report_title": "Employee Complain List Report",
            "complain.export.site_report_title": "Site Management Complain List Report",
            "complain.export.site_supervisor_report_title": "Site Supervisor Complain List Report",
            "complain.export.date_range_from_till": "from {{from}} to {{to}}",
            "complain.export.all_time": "(All Time)",
            "complain.export.generated_on": "Report generated on: {{datetime}}",
            "complain.export.total_records": "Total records: {{count}}",
            "complain.export.id": "ID",
            "complain.export.employee": "Employee / Site Management",
            "complain.export.employee_name": "Employee Name",
            "complain.export.site_management": "Site Management",
            "complain.export.site_supervisor": "Site Supervisor",
            "complain.export.subject": "Subject",
            "complain.export.priority": "Priority",
            "complain.export.description": "Description",
            "complain.export.assigned_to": "Assigned To",
            "complain.export.review_status": "Review Status",
            "complain.export.status": "Status",
            "complain.export.created_at": "Created At",
            "complain.export.no_records": "No complaints found",
            "complain.pending": "Pending",
            "complain.in_progress": "In Progress",
            "complain.resolved": "Resolved",
            "complain.closed": "Closed",
            "complain.approved": "Approved",
            "complain.escalated": "Escalated",
            "complain.company": "Company",
            "complain.priority_low": "Low",
            "complain.priority_medium": "Medium",
            "complain.priority_high": "High",
            "complain.priority_urgent": "Urgent",
        };

        const t = (key: string, options?: Record<string, unknown>): string => {
            const translated = String(fixedT(key, options as any));
            if (translated && translated !== key) return translated;
            const fallback = exportFallbacks[key];
            if (!fallback) return translated || key;
            return fallback.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
                String(options?.[name] ?? "")
            );
        };

        const formatDateTime = (value: Date | string | undefined) => {
            if (!value) return "-";
            const date = moment(value).tz(timezone);
            return date.isValid()
                ? localizeExportDigits(date.locale(lng).format("DD-MM-YYYY HH:mm"), lng)
                : "-";
        };

        const complainType = Number(req.query.complainType);
        const creatorUserType = Number(req.query.creatorUserType);
        const reportTitleKey =
            complainType === ComplainType.SITE_SUPERVISOR ||
            creatorUserType === UserType.SITE_SUPERVISOR
                ? "complain.export.site_supervisor_report_title"
                : complainType === ComplainType.SITE_MANAGEMENT ||
                    creatorUserType === UserType.SITE_MANAGEMENT
                  ? "complain.export.site_report_title"
                  : complainType === ComplainType.GUARD
                    ? "complain.export.guard_report_title"
                    : "complain.export.report_title";

        const employeeHeaderKey =
            complainType === ComplainType.GUARD
                ? "complain.export.employee_name"
                : complainType === ComplainType.SITE_SUPERVISOR ||
                    creatorUserType === UserType.SITE_SUPERVISOR
                  ? "complain.export.site_supervisor"
                  : "complain.export.site_management";

        const rows = complaints.map((item: any, index: number) => ({
            id: localizeExportDigits(index + 1, lng),
            employee: item?.user?.name || "-",
            subject: item?.subject || "-",
            priority: getComplainPriorityLabel(item?.priority, t),
            description: item?.description || "-",
            assignedTo: getComplainAssignedToExportLabel(item, t),
            reviewStatus: getComplainReviewStatusLabel(item?.reviewStatus, t),
            status: getComplainStatusLabel(item?.status, t),
            createdAt: formatDateTime(item?.createdAt),
        }));

        const owner = await User.findById(
            req.user.userType === UserType.SITE_SUPERVISOR || req.user.userType === UserType.SITE_MANAGEMENT
                ? req.user._id
                : companyId
        )
            .select("name")
            .lean();
        const companyName = owner?.name || "Company System";

        const fromDate = req.query.fromDate as string;
        const toDate = req.query.toDate as string;
        const dateFilter =
            fromDate && toDate
                ? t("complain.export.date_range_from_till", {
                      from: localizeExportDigits(
                          moment(fromDate).locale(lng).format("DD-MM-YYYY"),
                          lng
                      ),
                      to: localizeExportDigits(moment(toDate).locale(lng).format("DD-MM-YYYY"), lng),
                  })
                : t("complain.export.all_time");

        const generatedAt = formatDateTime(new Date());
        const labels = {
            reportTitle: t(reportTitleKey),
            generatedOn: t("complain.export.generated_on", { datetime: generatedAt }),
            totalRecords: t("complain.export.total_records", {
                count: localizeExportDigits(rows.length, lng),
            }),
            id: t("complain.export.id"),
            employee: t(employeeHeaderKey),
            subject: t("complain.export.subject"),
            priority: t("complain.export.priority"),
            description: t("complain.export.description"),
            assignedTo: t("complain.export.assigned_to"),
            reviewStatus: t("complain.export.review_status"),
            status: t("complain.export.status"),
            createdAt: t("complain.export.created_at"),
            noRecords: t("complain.export.no_records"),
        };

        const headers = [
            labels.id,
            labels.employee,
            labels.subject,
            labels.priority,
            labels.description,
            labels.assignedTo,
            labels.reviewStatus,
            labels.status,
            labels.createdAt,
        ];

        if (exportType === ExportFormat.EXCEL) {
            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet(labels.reportTitle.slice(0, 31));
            [6, 22, 20, 12, 28, 20, 14, 12, 18].forEach((width, index) => {
                sheet.getColumn(index + 1).width = width;
            });
            sheet.addRow([]);
            const companyRow = sheet.addRow([companyName]);
            sheet.mergeCells(companyRow.number, 1, companyRow.number, 9);
            companyRow.getCell(1).font = { bold: true, size: 12 };

            const titleRow = sheet.addRow([`${labels.reportTitle} ${dateFilter}`]);
            sheet.mergeCells(titleRow.number, 1, titleRow.number, 8);
            titleRow.getCell(1).font = { bold: true, size: 10 };
            titleRow.getCell(9).value = labels.totalRecords;
            titleRow.getCell(9).font = { bold: true, size: 10 };
            titleRow.getCell(9).alignment = { horizontal: "right" };

            const generatedRow = sheet.addRow([labels.generatedOn]);
            sheet.mergeCells(generatedRow.number, 1, generatedRow.number, 9);
            generatedRow.getCell(1).font = { size: 9, color: { argb: "FF9CA3AF" } };
            sheet.addRow([]);

            const headerRow = sheet.addRow(headers);
            headerRow.font = { bold: true, size: 10 };
            headerRow.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
            headerRow.eachCell((cell) => {
                cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: "FFF3F4F6" },
                };
            });

            if (!rows.length) {
                const emptyRow = sheet.addRow([labels.noRecords]);
                sheet.mergeCells(emptyRow.number, 1, emptyRow.number, 9);
            } else {
                rows.forEach((row) => {
                    sheet.addRow([
                        row.id,
                        row.employee,
                        row.subject,
                        row.priority,
                        row.description,
                        row.assignedTo,
                        row.reviewStatus,
                        row.status,
                        row.createdAt,
                    ]);
                });
            }

            sheet.eachRow((row) => {
                if (row.number > headerRow.number) {
                    row.alignment = { vertical: "middle", wrapText: true };
                }
            });

            const buffer = await workbook.xlsx.writeBuffer();
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="complain-list-report-${exportFileTimestamp()}.xlsx"`
            );
            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );
            return res.status(StatusCodes.OK).send(buffer);
        }

        const html = await ejs.renderFile(
            path.join(__dirname, "../../views/complainListReport.ejs"),
            {
                rows,
                companyName,
                dateFilter,
                labels,
                isRtl: ["ar", "ur"].includes(lng.split("-")[0].toLowerCase()),
            }
        );
        const browser = await launchPuppeteerBrowser();
        try {
            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: "domcontentloaded" });
            const pdfBuffer = await page.pdf({
                format: "A4",
                landscape: true,
                printBackground: true,
            });
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="complain-list-report-${exportFileTimestamp()}.pdf"`
            );
            res.setHeader("Content-Type", "application/pdf");
            return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
        } finally {
            await browser.close();
        }
    } catch (error: any) {
        console.error("Export complain list error:", error);
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export default {
    createComplain,
    getComplain,
    updateComplain,
    deleteComplain,
    statusUpdateComplain,
    getComplainOneDetails,
    approveComplain,
    reassignComplain,
    exportComplain,
};
