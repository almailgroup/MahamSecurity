import { StatusCodes } from "http-status-codes";
import {
    prepareErrorResponse,
    prepareSuccessResponse,
    preparePaginationResponse,
} from "../../utils/handler/responseHandler";
import { Request, Response } from "express";
import mongoose from "mongoose";
import { IncidentReport } from "../../models/incidentReportModel";
import { UserPayload } from "../../utils/interface/user";
import { IncidentReportAction, UserType } from "../../utils/enum";
import { Document, UserDocumentType } from "../../models/documentModel";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { Scheduling } from "../../models/schedulingModel";
import uploadHelper from "../../utils/helper/uploadHelper";
import { getCompanyId } from "../../utils/helper/userHelper";

const getGuardAssignedSiteIds = async (guardUserId: mongoose.Types.ObjectId): Promise<string[]> => {
    const siteIds = new Set<string>();

    const guardProfile = await Guard.findOne({ user: guardUserId }).select("siteId");
    if (guardProfile?.siteId) {
        siteIds.add(String(guardProfile.siteId));
    }

    const schedules = await Scheduling.find({
        guardId: guardUserId,
        isDeleted: 0,
        isCancel: 1,
    }).select("siteId");

    for (const schedule of schedules) {
        if (schedule.siteId) {
            siteIds.add(String(schedule.siteId));
        }
    }

    return Array.from(siteIds);
};

const guardHasSiteAccess = async (
    guardUserId: mongoose.Types.ObjectId,
    siteId: string
): Promise<boolean> => {
    const assignedSiteIds = await getGuardAssignedSiteIds(guardUserId);
    return assignedSiteIds.includes(String(siteId));
};

const fetchIncidentReportDocuments = async (incidentReportId: string) => {
    const documents = await Document.find({
        incidentReport: incidentReportId,
        isDeleted: 0,
        type: {
            $in: [
                UserDocumentType.INCIDENT_REPORT,
                UserDocumentType.INCIDENT_REPORT_SITE_RESPONSE,
                UserDocumentType.INCIDENT_REPORT_COMPANY_RESPONSE,
            ],
        },
    }).select("_id name fileUrl fileType fileSize thumbnail type");

    return {
        documents: documents.filter((doc) => doc.type === UserDocumentType.INCIDENT_REPORT),
        siteResponseDocuments: documents.filter(
            (doc) => doc.type === UserDocumentType.INCIDENT_REPORT_SITE_RESPONSE
        ),
        companyResponseDocuments: documents.filter(
            (doc) => doc.type === UserDocumentType.INCIDENT_REPORT_COMPANY_RESPONSE
        ),
    };
};

export const createIncidentReport = async (req: Request, res: Response) => {
    try {
        const { siteId, subject, description, latitude, longitude, incidentDocument } = req.body;
        const { _id: userId, userType } = req.user as UserPayload;

        if (userType !== UserType.GUARD) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        const guardUser = await User.findOne({
            _id: userId,
            userType: UserType.GUARD,
            isDeleted: 0,
        }).select("companyId");

        if (!guardUser?.companyId) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Guard_company_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        const siteUser = await User.findOne({
            _id: siteId,
            userType: UserType.SITES,
            companyId: guardUser.companyId,
            isDeleted: 0,
        });

        if (!siteUser) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Site_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        const hasSiteAccess = await guardHasSiteAccess(userId, siteId);
        if (!hasSiteAccess) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_site_access",
                StatusCodes.FORBIDDEN
            );
        }

        const incidentReport = await IncidentReport.create({
            userId,
            siteId,
            companyId: guardUser.companyId,
            subject: subject?.trim?.(),
            description: description?.trim?.(),
            latitude: latitude ?? null,
            longitude: longitude ?? null,
            siteResponse: { action: IncidentReportAction.OPEN },
            companyResponse: { action: IncidentReportAction.OPEN },
        });

        if (Array.isArray(incidentDocument) && incidentDocument.length > 0) {
            await uploadHelper.createDocuments(
                incidentDocument,
                userId,
                UserDocumentType.INCIDENT_REPORT,
                undefined,
                undefined,
                incidentReport._id
            );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incidentReport.Incident_report_created_successfully"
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

export const getIncidentReport = async (req: Request, res: Response) => {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const siteIdParam = req.query.siteId as string;
        const actionParam = req.query.action as string;

        const matchStage: any = { isDeleted: 0 };

        if (userType === UserType.GUARD) {
            const assignedSiteIds = await getGuardAssignedSiteIds(userId);
            if (assignedSiteIds.length === 0) {
                return await preparePaginationResponse(StatusCodes.OK, req, res, [], {
                    total: 0,
                    page: page || 1,
                    limit: limit || 0,
                });
            }

            if (siteIdParam) {
                if (!assignedSiteIds.includes(siteIdParam)) {
                    return await prepareErrorResponse(
                        req,
                        res,
                        "incidentReport.Unauthorized_site_access",
                        StatusCodes.FORBIDDEN
                    );
                }
                matchStage.siteId = new mongoose.Types.ObjectId(siteIdParam);
            } else {
                matchStage.siteId = {
                    $in: assignedSiteIds.map((id) => new mongoose.Types.ObjectId(id)),
                };
            }
        } else if (userType === UserType.SITES) {
            matchStage.siteId = new mongoose.Types.ObjectId(userId);
        } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            const companyId = await getCompanyId(req);
            matchStage.companyId = new mongoose.Types.ObjectId(String(companyId));
            if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
                matchStage.siteId = new mongoose.Types.ObjectId(siteIdParam);
            }
        } else {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        if (search) {
            matchStage.$or = [
                { subject: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
            ];
        }

        if (actionParam && !isNaN(Number(actionParam))) {
            const actionValue = Number(actionParam);
            matchStage.$and = [
                ...(matchStage.$and || []),
                {
                    $or: [
                        { "siteResponse.action": actionValue },
                        { "companyResponse.action": actionValue },
                    ],
                },
            ];
        }

        const pipeline: any[] = [
            { $match: matchStage },
            {
                $lookup: {
                    from: "users",
                    localField: "userId",
                    foreignField: "_id",
                    as: "user",
                },
            },
            {
                $unwind: {
                    path: "$user",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "users",
                    localField: "siteId",
                    foreignField: "_id",
                    as: "site",
                },
            },
            {
                $unwind: {
                    path: "$site",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "documents",
                    localField: "_id",
                    foreignField: "incidentReport",
                    as: "allDocuments",
                    pipeline: [
                        {
                            $match: {
                                type: {
                                    $in: [
                                        UserDocumentType.INCIDENT_REPORT,
                                        UserDocumentType.INCIDENT_REPORT_SITE_RESPONSE,
                                        UserDocumentType.INCIDENT_REPORT_COMPANY_RESPONSE,
                                    ],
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
                            cond: { $eq: ["$$doc.type", UserDocumentType.INCIDENT_REPORT] },
                        },
                    },
                    siteResponseDocuments: {
                        $filter: {
                            input: "$allDocuments",
                            as: "doc",
                            cond: {
                                $eq: ["$$doc.type", UserDocumentType.INCIDENT_REPORT_SITE_RESPONSE],
                            },
                        },
                    },
                    companyResponseDocuments: {
                        $filter: {
                            input: "$allDocuments",
                            as: "doc",
                            cond: {
                                $eq: [
                                    "$$doc.type",
                                    UserDocumentType.INCIDENT_REPORT_COMPANY_RESPONSE,
                                ],
                            },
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
                                siteId: 1,
                                companyId: 1,
                                subject: 1,
                                description: 1,
                                latitude: 1,
                                longitude: 1,
                                siteResponse: 1,
                                companyResponse: 1,
                                createdAt: 1,
                                updatedAt: 1,
                                user: {
                                    _id: "$user._id",
                                    name: "$user.name",
                                    email: "$user.email",
                                    mobile: "$user.mobile",
                                    profileImage: "$user.profileImage",
                                    userType: "$user.userType",
                                },
                                site: {
                                    _id: "$site._id",
                                    name: "$site.name",
                                    email: "$site.email",
                                    mobile: "$site.mobile",
                                },
                                documents: 1,
                                siteResponseDocuments: 1,
                                companyResponseDocuments: 1,
                            },
                        },
                    ],
                    total: [{ $count: "count" }],
                },
            },
        ];

        const result = await IncidentReport.aggregate(pipeline);
        const incidentReports = result[0]?.data || [];
        const total = result[0]?.total[0]?.count || 0;

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, incidentReports, meta);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getIncidentReportDetails = async (req: Request, res: Response) => {
    try {
        const incidentReportId = req.query.incidentReportId as string;
        const { _id: userId, userType } = req.user as UserPayload;

        if (!incidentReportId || !mongoose.Types.ObjectId.isValid(incidentReportId)) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Invalid_incident_report_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const existingReport = await IncidentReport.findOne({
            _id: incidentReportId,
            isDeleted: 0,
        });

        if (!existingReport) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Incident_report_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (userType === UserType.GUARD) {
            const hasSiteAccess = await guardHasSiteAccess(userId, String(existingReport.siteId));
            if (!hasSiteAccess) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incidentReport.Unauthorized_to_view_incident_report",
                    StatusCodes.FORBIDDEN
                );
            }
        } else if (userType === UserType.SITES) {
            if (String(existingReport.siteId) !== String(userId)) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incidentReport.Unauthorized_to_view_incident_report",
                    StatusCodes.FORBIDDEN
                );
            }
        } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            const companyId = await getCompanyId(req);
            if (String(existingReport.companyId) !== String(companyId)) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incidentReport.Unauthorized_to_view_incident_report",
                    StatusCodes.FORBIDDEN
                );
            }
        } else {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        const reportUser = await User.findById(existingReport.userId).select(
            "_id name email mobile profileImage userType"
        );
        const siteUser = await User.findById(existingReport.siteId).select(
            "_id name email mobile profileImage userType"
        );

        const { documents, siteResponseDocuments, companyResponseDocuments } =
            await fetchIncidentReportDocuments(incidentReportId);

        const responseData = {
            _id: existingReport._id,
            siteId: existingReport.siteId,
            companyId: existingReport.companyId,
            subject: existingReport.subject,
            description: existingReport.description,
            latitude: existingReport.latitude,
            longitude: existingReport.longitude,
            siteResponse: existingReport.siteResponse,
            companyResponse: existingReport.companyResponse,
            user: reportUser,
            site: siteUser,
            documents,
            siteResponseDocuments,
            companyResponseDocuments,
        };

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incidentReport.Incident_report_details_fetched_successfully",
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

export const updateIncidentReport = async (req: Request, res: Response) => {
    try {
        const {
            incidentReportId,
            subject,
            description,
            latitude,
            longitude,
            incidentDocument,
            removeIncidentDocument,
        } = req.body;
        const { _id: userId, userType } = req.user as UserPayload;

        if (userType !== UserType.GUARD) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        const existingReport = await IncidentReport.findOne({
            _id: incidentReportId,
            isDeleted: 0,
        });

        if (!existingReport) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Incident_report_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (String(existingReport.userId) !== String(userId)) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_to_update_incident_report",
                StatusCodes.FORBIDDEN
            );
        }

        if (
            existingReport.companyResponse?.action === IncidentReportAction.CLOSE ||
            existingReport.siteResponse?.action === IncidentReportAction.CLOSE
        ) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Cannot_update_closed_incident_report",
                StatusCodes.BAD_REQUEST
            );
        }

        const updateData: any = {};
        if (subject !== undefined) updateData.subject = subject.trim();
        if (description !== undefined) updateData.description = description.trim();
        if (latitude !== undefined) updateData.latitude = latitude;
        if (longitude !== undefined) updateData.longitude = longitude;

        await IncidentReport.findByIdAndUpdate(incidentReportId, { $set: updateData });

        if (Array.isArray(incidentDocument)) {
            const existingDocuments = await Document.find({
                incidentReport: incidentReportId,
                type: UserDocumentType.INCIDENT_REPORT,
                isDeleted: 0,
            });

            for (const newDoc of incidentDocument) {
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
                        UserDocumentType.INCIDENT_REPORT,
                        undefined,
                        undefined,
                        new mongoose.Types.ObjectId(incidentReportId)
                    );
                }
            }
        }

        if (Array.isArray(removeIncidentDocument) && removeIncidentDocument.length > 0) {
            await uploadHelper.removeDocuments(
                removeIncidentDocument,
                userId.toString(),
                UserDocumentType.INCIDENT_REPORT
            );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incidentReport.Incident_report_updated_successfully"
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

export const updateIncidentReportSiteResponse = async (req: Request, res: Response) => {
    try {
        const { incidentReportId, action, response, siteResponseDocument, removeSiteResponseDocument } =
            req.body;
        const { _id: userId, userType } = req.user as UserPayload;

        if (userType !== UserType.SITES) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        const existingReport = await IncidentReport.findOne({
            _id: incidentReportId,
            isDeleted: 0,
        });

        if (!existingReport) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Incident_report_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (String(existingReport.siteId) !== String(userId)) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_to_update_incident_report",
                StatusCodes.FORBIDDEN
            );
        }

        await IncidentReport.findByIdAndUpdate(incidentReportId, {
            $set: {
                siteResponse: {
                    action: Number(action),
                    response: response?.trim?.() ?? existingReport.siteResponse?.response ?? null,
                    updatedBy: userId,
                    updatedAt: new Date(),
                },
            },
        });

        if (Array.isArray(siteResponseDocument) && siteResponseDocument.length > 0) {
            await uploadHelper.createDocuments(
                siteResponseDocument,
                userId,
                UserDocumentType.INCIDENT_REPORT_SITE_RESPONSE,
                undefined,
                undefined,
                new mongoose.Types.ObjectId(incidentReportId)
            );
        }

        if (Array.isArray(removeSiteResponseDocument) && removeSiteResponseDocument.length > 0) {
            await uploadHelper.removeDocuments(
                removeSiteResponseDocument,
                userId.toString(),
                UserDocumentType.INCIDENT_REPORT_SITE_RESPONSE
            );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incidentReport.Incident_report_site_response_updated_successfully"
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

export const updateIncidentReportCompanyResponse = async (req: Request, res: Response) => {
    try {
        const {
            incidentReportId,
            action,
            response,
            companyResponseDocument,
            removeCompanyResponseDocument,
        } = req.body;
        const { _id: userId, userType } = req.user as UserPayload;

        if (![UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        const existingReport = await IncidentReport.findOne({
            _id: incidentReportId,
            isDeleted: 0,
        });

        if (!existingReport) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Incident_report_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        const companyId = await getCompanyId(req);
        if (String(existingReport.companyId) !== String(companyId)) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_to_update_incident_report",
                StatusCodes.FORBIDDEN
            );
        }

        await IncidentReport.findByIdAndUpdate(incidentReportId, {
            $set: {
                companyResponse: {
                    action: Number(action),
                    response:
                        response?.trim?.() ?? existingReport.companyResponse?.response ?? null,
                    updatedBy: userId,
                    updatedAt: new Date(),
                },
            },
        });

        if (Array.isArray(companyResponseDocument) && companyResponseDocument.length > 0) {
            await uploadHelper.createDocuments(
                companyResponseDocument,
                userId,
                UserDocumentType.INCIDENT_REPORT_COMPANY_RESPONSE,
                undefined,
                undefined,
                new mongoose.Types.ObjectId(incidentReportId)
            );
        }

        if (Array.isArray(removeCompanyResponseDocument) && removeCompanyResponseDocument.length > 0) {
            await uploadHelper.removeDocuments(
                removeCompanyResponseDocument,
                userId.toString(),
                UserDocumentType.INCIDENT_REPORT_COMPANY_RESPONSE
            );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incidentReport.Incident_report_company_response_updated_successfully"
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

export const deleteIncidentReport = async (req: Request, res: Response) => {
    try {
        const incidentReportId = req.query.incidentReportId as string;
        const { _id: userId, userType } = req.user as UserPayload;

        const existingReport = await IncidentReport.findOne({
            _id: incidentReportId,
            isDeleted: 0,
        });

        if (!existingReport) {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Incident_report_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (userType === UserType.GUARD) {
            if (String(existingReport.userId) !== String(userId)) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incidentReport.Unauthorized_to_delete_incident_report",
                    StatusCodes.FORBIDDEN
                );
            }
        } else if (userType === UserType.SITES) {
            if (String(existingReport.siteId) !== String(userId)) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incidentReport.Unauthorized_to_delete_incident_report",
                    StatusCodes.FORBIDDEN
                );
            }
        } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            const companyId = await getCompanyId(req);
            if (String(existingReport.companyId) !== String(companyId)) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incidentReport.Unauthorized_to_delete_incident_report",
                    StatusCodes.FORBIDDEN
                );
            }
        } else {
            return await prepareErrorResponse(
                req,
                res,
                "incidentReport.Unauthorized_user",
                StatusCodes.FORBIDDEN
            );
        }

        await IncidentReport.findByIdAndUpdate(incidentReportId, { $set: { isDeleted: 1 } });

        await Document.updateMany(
            {
                incidentReport: incidentReportId,
                isDeleted: 0,
            },
            { $set: { isDeleted: 1 } }
        );

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incidentReport.Incident_report_deleted_successfully"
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
    createIncidentReport,
    getIncidentReport,
    getIncidentReportDetails,
    updateIncidentReport,
    updateIncidentReportSiteResponse,
    updateIncidentReportCompanyResponse,
    deleteIncidentReport,
};
