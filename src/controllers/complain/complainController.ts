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
import { ComplainHistoryAction, ComplainStatus, ComplainType, UserType } from "../../utils/enum";
import { Document } from "../../models/documentModel";
import { UserDocumentType } from "../../models/documentModel";
import mongoose from "mongoose";
import uploadHelper from "../../utils/helper/uploadHelper";
import { getCompanyId } from "../../utils/helper/userHelper";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import {
    sendComplainNotification,
    sendComplainReplyAndStatusUpdateNotification,
    sendComplainReplyNotification,
    sendComplainStatusUpdateNotification,
} from "../../utils/helper/notificationHelper";
import { isPermission } from "../../middlewares/userPermission";
import { generateNextComplainNumber } from "../../utils/helper/complainSequenceHelper";
import { ComplainHistory } from "../../models/complainHistoryModel";
import { addComplainAuditLog } from "../../utils/helper/complainHistoryHelper";

export const createComplain = async (req: Request, res: Response) => {
    try {
        const { subject, description, complainDocument } = req.body;
        const trimmedSubject = subject?.trim?.();
        const trimmedDescription = description?.trim?.();
        const { _id: userId, userType } = req.user as UserPayload;

        const complainType =
            userType === UserType.GUARD ? ComplainType.GUARD : ComplainType.COMPANY;

        let assignTo: mongoose.Types.ObjectId | null = null;
        let assignType: number | null = null;
        if (userType === UserType.GUARD) {
            const guardForAssignment = await Guard.findOne({ user: userId }).select("addedBy");
            if (guardForAssignment?.addedBy) {
                const assignedUser = await User.findOne({
                    _id: guardForAssignment.addedBy,
                    isDeleted: 0,
                }).select("_id userType");

                if (
                    assignedUser &&
                    (assignedUser.userType === UserType.COMPANY ||
                        assignedUser.userType === UserType.SUPERVISOR)
                ) {
                    assignTo = new mongoose.Types.ObjectId(String(assignedUser._id));
                    assignType = assignedUser.userType;
                }
            }
        } else if (userType === UserType.SITES) {
            const siteUser = await User.findOne({ _id: userId, isDeleted: 0 }).select("companyId");
            if (siteUser?.companyId) {
                assignTo = new mongoose.Types.ObjectId(String(siteUser.companyId));
                assignType = UserType.COMPANY;
            }
        }

        let complainData: HydratedDocument<complainModelDoc> | null = null;
        for (let attempt = 0; attempt < 12; attempt++) {
            const complainNumber = await generateNextComplainNumber();
            try {
                complainData = await complain.create({
                    userId,
                    complainNumber,
                    complainType,
                    assignTo: assignTo as any,
                    assignType,
                    subject: trimmedSubject,
                    description: trimmedDescription,
                    status: 1, // PENDING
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
            actionAssign: complainData.assignTo
                ? {
                      user: complainData.assignTo as any,
                      userType: complainData.assignType ?? null,
                  }
                : { user: null, userType: null },
            fromStatus: null,
            toStatus: complainData.status || ComplainStatus.PENDING,
            action: ComplainHistoryAction.COMPLAINT_CREATED,
        });

        // Upload attached documents if any
        if (Array.isArray(complainDocument) && complainDocument.length > 0) {
            await uploadHelper.createDocuments(
                complainDocument,
                userId,
                UserDocumentType.COMPLAIN,
                undefined,
                complainData._id
            );
        }

        const notifications: Promise<unknown>[] = [];
        const user = await User.findOne({ _id: userId, isDeleted: 0 });

        if (userType === UserType.GUARD) {
            const guard = await Guard.findOne({ user: userId }).select("addedBy");
            if (guard?.addedBy) {
                const recipient = await User.findOne({ _id: guard.addedBy, isDeleted: 0 }).select(
                    "_id userType"
                );

                if (recipient) {
                    notifications.push(
                        sendComplainNotification({
                            senderId: userId.toString(),
                            recipientId: recipient._id.toString(),
                            senderType: userType,
                            recipientType: recipient.userType as number,
                            complainId: complainData?._id.toString(),
                        })
                    );
                }
            }
        } else {
            // Keep existing site complaint flow unchanged.
            const supervisors = await User.find({
                companyId: user?.companyId,
                userType: UserType.SUPERVISOR,
                isDeleted: 0,
            });

            if (user?.companyId) {
                notifications.push(
                    sendComplainNotification({
                        senderId: userId.toString(),
                        recipientId: user.companyId.toString(),
                        senderType: userType,
                        recipientType: UserType.COMPANY,
                        complainId: complainData?._id.toString(),
                    })
                );
            }

            notifications.push(
                ...supervisors.map(async (supervisor) => {
                    const isUserPermission = await isPermission(
                        supervisor?._id.toString(),
                        UserType.SUPERVISOR,
                        { [UserType.SUPERVISOR]: ["complaint_list"] }
                    );
                    if (isUserPermission) {
                        return sendComplainNotification({
                            senderId: userId.toString(),
                            recipientId: supervisor._id.toString(),
                            senderType: userType,
                            recipientType: UserType.SUPERVISOR,
                            complainId: complainData?._id.toString(),
                        });
                    }
                })
            );
        }

        // send notification to cmp/supervisor
        await Promise.all(notifications);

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
        const { _id: userId, userType } = req.user as UserPayload;
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const status = req.query.status as string;
        const siteId = req.query.siteId as string;
        const type = req.query.type as string;
        const userTypeFilter = req.query.userType as string;
        const complainTypeParam = req.query.complainType as string;

        // Get company ID for filtering
        const companyId = await getCompanyId(req);

        // Build match stage based on user type and filters
        const matchStage: any = {
            isDeleted: 0,
        };

        // Filter by user type
        if ([UserType.SITES, UserType.GUARD].includes(userType)) {
            matchStage.userId = new mongoose.Types.ObjectId(userId);
        }
        // Company and Supervisor can see all complaints from their company
        // We'll filter by user's companyId in the lookup stage

        // Add search filter
        if (search) {
            matchStage.$or = [
                { subject: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
            ];
        }

        // Add status filter
        if (status && !isNaN(Number(status))) {
            matchStage.status = Number(status);
        }
        const hasTypeParam = type !== undefined && type !== null && type !== "";
        if (!hasTypeParam) {
            matchStage.assignType = UserType.COMPANY;
        } else {
            const parsedType = Number(type);
            if (![UserType.COMPANY, UserType.SUPERVISOR].includes(parsedType)) {
                return await preparePaginationResponse(StatusCodes.OK, req, res, [], {
                    total: 0,
                    page: page || 1,
                    limit: limit || 0,
                });
            }
            matchStage.assignType = parsedType;
        }

        // complainType filter (1 = guard-raised, 2 = site/company-raised).
        // For COMPANY / SUPERVISOR users:
        //   - GUARD type   -> only complaints currently assigned to the logged-in user
        //   - COMPANY type -> all complaints (within the company scope)
        const isCompanyOrSupervisor = [UserType.COMPANY, UserType.SUPERVISOR].includes(userType);
        const hasComplainTypeParam =
            complainTypeParam !== undefined &&
            complainTypeParam !== null &&
            complainTypeParam !== "";

        if (isCompanyOrSupervisor && hasComplainTypeParam) {
            const parsedComplainType = Number(complainTypeParam);
            if (![ComplainType.GUARD, ComplainType.COMPANY].includes(parsedComplainType)) {
                return await preparePaginationResponse(StatusCodes.OK, req, res, [], {
                    total: 0,
                    page: page || 1,
                    limit: limit || 0,
                });
            }

            matchStage.complainType = parsedComplainType;

            if (parsedComplainType === ComplainType.GUARD) {
                matchStage.assignTo = new mongoose.Types.ObjectId(userId);
            }
        }

        const pipeline: any[] = [
            { $match: matchStage },
            {
                $lookup: {
                    from: "users",
                    localField: "userId",
                    foreignField: "_id",
                    as: "user",
                    pipeline: [
                        {
                            $match: {
                                companyId: new mongoose.Types.ObjectId(companyId.toString()),
                                isDeleted: 0,
                                ...(userTypeFilter &&
                                    !isNaN(Number(userTypeFilter)) && { userType: Number(userTypeFilter) }),
                                ...(siteId && { _id: new mongoose.Types.ObjectId(siteId) }),
                            },
                        },
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                email: 1,
                                mobile: 1,
                                profileImage: 1,
                                userType: 1,
                            },
                        },
                    ],
                },
            },
            {
                $unwind: {
                    path: "$user",
                    preserveNullAndEmptyArrays: false,
                },
            },
            {
                $lookup: {
                    from: "documents",
                    localField: "_id",
                    foreignField: "complain",
                    as: "allDocuments",
                    pipeline: [
                        {
                            $match: {
                                type: { $in: [UserDocumentType.COMPLAIN, UserDocumentType.COMPLAIN_REPLY] },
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
            {
                $project: {
                    allDocuments: 0,
                },
            },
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
                                status: 1,
                                reply: 1,
                                createdAt: 1,
                                updatedAt: 1,
                                assignTo: 1,
                                assignType: 1,
                                resolvedAt: 1,
                                resolvedBy: 1,
                                escalatedAt: 1,
                                user: 1,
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

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, complaints, meta);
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
        const { complainId, subject, description, complainDocument, removecomplainDocument } = req.body;
        const { _id: userId, userType } = req.user as UserPayload;

        // Find the complaint and check access
        const existingComplain = await complain.findOne({
            _id: complainId,
            isDeleted: 0,
        });

        if (!existingComplain) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Complaint_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        // Check if user has permission to update this complaint
        if ([UserType.SITES, UserType.GUARD].includes(userType)) {
            if (existingComplain.userId.toString() !== userId.toString()) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.Unauthorized_to_update_complaint",
                    StatusCodes.FORBIDDEN
                );
            }
        } else {
            // Company and Supervisor can update any complaint from their company
            const companyId = await getCompanyId(req);
            const complaintUser = await User.findOne({
                _id: existingComplain.userId,
                companyId: companyId,
                isDeleted: 0,
            });

            if (!complaintUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.Unauthorized_to_update_complaint",
                    StatusCodes.FORBIDDEN
                );
            }
        }

        // Check if complaint can be updated (not resolved/escalated)
        if (
            existingComplain.status === ComplainStatus.RESOLVED ||
            existingComplain.status === ComplainStatus.ESCALATE
        ) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Cannot_update_resolved_complaint",
                StatusCodes.BAD_REQUEST
            );
        }

        // Prepare update data
        const updateData: any = {};
        if (subject) updateData.subject = subject.trim();
        if (description) updateData.description = description.trim();

        // Update the complaint
        const updatedComplain = await complain.findByIdAndUpdate(
            complainId,
            { $set: updateData },
            { new: true }
        );

        // Handle complaint documents if provided - this will update existing documents only
        if (Array.isArray(complainDocument)) {
            // Get existing complaint documents for this complaint
            const existingDocuments = await Document.find({
                complain: complainId,
                type: UserDocumentType.COMPLAIN,
                isDeleted: 0,
            });

            // Update existing documents only (don't add new ones)
            // if (complainDocument.length > 0) {
            //     for (let i = 0; i < Math.min(existingDocuments.length, complainDocument.length); i++) {
            //         const newDoc = complainDocument[i];
            //         const existingDoc = existingDocuments[i];

            //         // Update existing document
            //         await Document.findByIdAndUpdate(existingDoc._id, {
            //             name: newDoc.name,
            //             fileUrl: newDoc.path,
            //             fileType: newDoc.type,
            //             fileSize: newDoc.size,
            //             thumbnail: newDoc.thumbnail
            //         });
            //     }

            //     // Create new documents for additional items
            //     if (complainDocument.length > existingDocuments.length) {
            //         const newDocuments = complainDocument.slice(existingDocuments.length);
            //         await uploadHelper.createDocuments(
            //             newDocuments,
            //             userId,
            //             UserDocumentType.COMPLAIN,
            //             undefined,
            //             complainId
            //         );
            //     }
            // }
            // Track which existing documents were updated
            const updatedDocIds: string[] = [];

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

                    updatedDocIds.push(match._id.toString());
                } else {
                    // New document - create it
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

        // Handle document removal if removecomplainDocument array is provided
        if (Array.isArray(removecomplainDocument) && removecomplainDocument.length > 0) {
            await uploadHelper.removeDocuments(
                removecomplainDocument,
                userId.toString(),
                UserDocumentType.COMPLAIN
            );
        }

        await addComplainAuditLog({
            complainId,
            actionBy: { user: userId, userType },
            actionAssign: existingComplain.assignTo
                ? {
                      user: existingComplain.assignTo as any,
                      userType: existingComplain.assignType ?? null,
                  }
                : { user: null, userType: null },
            fromStatus: existingComplain.status ?? ComplainStatus.PENDING,
            toStatus: existingComplain.status ?? ComplainStatus.PENDING,
            action: ComplainHistoryAction.COMPLAINT_UPDATED,
        });

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "complain.Complaint_updated_successfully"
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

export const deleteComplain = async (req: Request, res: Response) => {
    try {
        const complainId = req.query.complainId as string;
        const { _id: userId, userType } = req.user as UserPayload;

        // Find the complaint and check access
        const existingComplain = await complain.findOne({
            _id: complainId,
        });

        if (!existingComplain) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Complaint_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        // Check if complaint is already deleted
        if (existingComplain.isDeleted === 1) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Complaint_already_deleted",
                StatusCodes.BAD_REQUEST
            );
        }

        // Check if user has permission to delete this complaint
        if ([UserType.SITES, UserType.GUARD].includes(userType)) {
            if (existingComplain.userId.toString() !== userId.toString()) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.Unauthorized_to_delete_complaint",
                    StatusCodes.FORBIDDEN
                );
            }
        } else if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
            // Company and Supervisor can delete any complaint from their company
            const companyId = await getCompanyId(req);
            const complaintUser = await User.findOne({
                _id: existingComplain.userId,
                companyId: companyId,
                isDeleted: 0,
            });

            if (!complaintUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.Unauthorized_to_delete_complaint",
                    StatusCodes.FORBIDDEN
                );
            }
        } else {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Unauthorized_to_delete_complaint",
                StatusCodes.FORBIDDEN
            );
        }

        // Check if complaint can be deleted (not resolved/escalated)
        if (
            existingComplain.status === ComplainStatus.RESOLVED ||
            existingComplain.status === ComplainStatus.ESCALATE
        ) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Cannot_delete_resolved_complaint",
                StatusCodes.BAD_REQUEST
            );
        }

        // Soft delete the complaint
        await addComplainAuditLog({
            complainId,
            actionBy: { user: userId, userType },
            actionAssign: existingComplain.assignTo
                ? {
                      user: existingComplain.assignTo as any,
                      userType: existingComplain.assignType ?? null,
                  }
                : { user: null, userType: null },
            fromStatus: existingComplain.status ?? ComplainStatus.PENDING,
            toStatus: existingComplain.status ?? ComplainStatus.PENDING,
            action: ComplainHistoryAction.COMPLAINT_DELETED,
        });

        await complain.findByIdAndUpdate(complainId, { $set: { isDeleted: 1 } });

        // Remove associated documents (soft delete)
        await Document.updateMany(
            {
                complain: complainId,
                type: UserDocumentType.COMPLAIN,
                isDeleted: 0,
            },
            { $set: { isDeleted: 1 } }
        );

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "complain.Complaint_deleted_successfully"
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

export const statusUpdateComplain = async (req: Request, res: Response) => {
    try {
        const { complainId, status, reply, replyDocument, removereplyDocument } = req.body;
        const { _id: userId, userType } = req.user as UserPayload;

        // Check access rights
        if (![UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Unauthorized_to_update_status",
                StatusCodes.FORBIDDEN
            );
        }

        // Fetch complaint
        const existingComplain = await complain.findOne({
            _id: complainId,
            isDeleted: 0,
        });

        if (!existingComplain) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Complaint_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        // Validate ownership - must belong to user's company
        const companyId = await getCompanyId(req);
        const complaintUser = await User.findOne({
            _id: existingComplain.userId,
            companyId,
            isDeleted: 0,
        });

        if (!complaintUser) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Unauthorized_to_update_status",
                StatusCodes.FORBIDDEN
            );
        }

        // Validate and prepare update
        const newStatus = Number(status);

        // ESCALATE status (4) is reserved for the auto-escalation cron job
        // and cannot be set manually from any client.
        if (newStatus === ComplainStatus.ESCALATE) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.status_invalid",
                StatusCodes.BAD_REQUEST
            );
        }

        const updateData: Partial<typeof existingComplain> = { status: newStatus };

        if (reply) {
            updateData.reply = reply;
        }

        const previousStatus = existingComplain.status;
        const becomesResolved =
            previousStatus !== ComplainStatus.RESOLVED &&
            newStatus === ComplainStatus.RESOLVED;

        if (becomesResolved) {
            (updateData as any).resolvedAt = new Date();
            (updateData as any).resolvedBy = userId;
        }

        // Update complaint
        const updatedComplain: any = await complain
            .findByIdAndUpdate(complainId, { $set: updateData }, { new: true })
            .populate("userId", "name email mobile");

        // Handle reply documents if provided
        if (Array.isArray(replyDocument) && replyDocument.length > 0) {
            await uploadHelper.createDocuments(
                replyDocument,
                userId,
                UserDocumentType.COMPLAIN_REPLY,
                undefined,
                complainId
            );
        }

        // Handle reply document removal if removereplyDocument array is provided
        if (Array.isArray(removereplyDocument) && removereplyDocument.length > 0) {
            await uploadHelper.removeDocuments(
                removereplyDocument,
                userId.toString(),
                UserDocumentType.COMPLAIN_REPLY
            );
        }

        const prev = previousStatus ?? ComplainStatus.PENDING;
        const trimmedReply =
            typeof reply === "string" && reply.trim().length > 0 ? reply.trim() : "";
        const hasNewReplyDocuments =
            Array.isArray(replyDocument) && replyDocument.length > 0;
        const hasReplyActivity = Boolean(trimmedReply) || hasNewReplyDocuments;
        const statusChanged = newStatus !== prev;

        const omitActionAssignOnStatusChange =
            (prev === ComplainStatus.PENDING && newStatus === ComplainStatus.IN_PROGRESS) ||
            (prev === ComplainStatus.IN_PROGRESS && newStatus === ComplainStatus.RESOLVED);

        let historyAction: ComplainHistoryAction;
        let auditFromStatus: number | null;
        let auditToStatus: number;
        let omitAssign: boolean;

        if (hasReplyActivity && statusChanged) {
            historyAction = ComplainHistoryAction.REPLY_AND_STATUS_CHANGED;
            auditFromStatus = prev;
            auditToStatus = newStatus;
            omitAssign = omitActionAssignOnStatusChange;
        } else if (hasReplyActivity && !statusChanged) {
            historyAction = ComplainHistoryAction.REPLY_ADDED;
            auditFromStatus = prev;
            auditToStatus = prev;
            omitAssign = false;
        } else {
            historyAction = ComplainHistoryAction.STATUS_CHANGED;
            auditFromStatus = prev;
            auditToStatus = newStatus;
            omitAssign = omitActionAssignOnStatusChange;
        }

        if (hasReplyActivity || statusChanged) {
            await addComplainAuditLog({
                complainId,
                actionBy: { user: userId, userType },
                actionAssign: omitAssign
                    ? { user: null, userType: null }
                    : existingComplain.assignTo
                      ? {
                            user: existingComplain.assignTo as any,
                            userType: existingComplain.assignType ?? null,
                        }
                      : { user: null, userType: null },
                fromStatus: auditFromStatus,
                toStatus: auditToStatus,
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

            if (hasReplyActivity && statusChanged) {
                await sendComplainReplyAndStatusUpdateNotification(baseNotifyPayload);
            } else if (statusChanged) {
                await sendComplainStatusUpdateNotification(baseNotifyPayload);
            } else if (hasReplyActivity) {
                await sendComplainReplyNotification(baseNotifyPayload);
            }
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "complain.Complaint_status_updated_successfully"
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

export const getComplainOneDetails = async (req: Request, res: Response) => {
    try {
        const complainId = req.query.complainId as string;
        const { _id: userId, userType } = req.user as UserPayload;

        if (!complainId || !mongoose.Types.ObjectId.isValid(complainId)) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Invalid_complaint_id",
                StatusCodes.BAD_REQUEST
            );
        }

        // Fetch the complaint
        const existingComplain = await complain.findOne({
            _id: complainId,
            isDeleted: 0,
        });

        if (!existingComplain) {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Complaint_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        // Check access control
        if ([UserType.SITES, UserType.GUARD].includes(userType)) {
            if (existingComplain.userId.toString() !== userId.toString()) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.Unauthorized_to_view_complaint",
                    StatusCodes.FORBIDDEN
                );
            }
        } else if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
            const companyId = await getCompanyId(req);

            const complaintUser = await User.findOne({
                _id: existingComplain.userId,
                companyId,
                isDeleted: 0,
            });

            if (!complaintUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "complain.Unauthorized_to_view_complaint",
                    StatusCodes.FORBIDDEN
                );
            }
        } else {
            return await prepareErrorResponse(
                req,
                res,
                "complain.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        // Fetch related documents
        const documents = await Document.find({
            complain: complainId,
            isDeleted: 0,
            type: { $in: [UserDocumentType.COMPLAIN, UserDocumentType.COMPLAIN_REPLY] },
        }).select("_id name fileUrl fileType fileSize thumbnail type");

        const complainUser = await User.findById(existingComplain.userId).select(
            "_id name email mobile profileImage userType"
        );

        const resolvedByUser = existingComplain.resolvedBy
            ? await User.findById(existingComplain.resolvedBy).select("_id name email mobile profileImage userType")
            : null;

        const historyDoc = await ComplainHistory.findOne({
            complainId: existingComplain._id,
        }).lean();

        const history = historyDoc?.history ?? [];

        const responseData = {
            _id: existingComplain._id,
            complainNumber: existingComplain.complainNumber,
            complainType: existingComplain.complainType,
            subject: existingComplain.subject,
            description: existingComplain.description,
            status: existingComplain.status,
            reply: existingComplain.reply,
            assignTo: existingComplain.assignTo,
            assignType: existingComplain.assignType,
            resolvedAt: existingComplain.resolvedAt,
            resolvedBy: resolvedByUser,
            escalatedAt: existingComplain.escalatedAt,
            user: complainUser,
            documents: documents.filter((doc) => doc.type === UserDocumentType.COMPLAIN),
            replyDocuments: documents.filter((doc) => doc.type === UserDocumentType.COMPLAIN_REPLY),
            history,
        };

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "complain.Complaint_details_fetched_successfully",
            responseData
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
    createComplain,
    getComplain,
    updateComplain,
    deleteComplain,
    statusUpdateComplain,
    getComplainOneDetails,
};
