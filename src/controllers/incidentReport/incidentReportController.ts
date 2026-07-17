import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { IncidentReport } from "../../models/incidentReportModel";
import { UserPayload } from "../../utils/interface/user";
import { IncidentActionStatus, NotificationType, UserType } from "../../utils/enum";
import { sendNotification } from "../notification/notificationController";
import { prepareErrorResponse, prepareSuccessResponse, preparePaginationResponse } from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";
import mongoose, { Types } from "mongoose";
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType, Document as IncidentDocumentModel } from "../../models/documentModel";
function parseGeoPoint(latitude: unknown, longitude: unknown): { type: "Point"; coordinates: [number, number] } | null {
    if (latitude === undefined || longitude === undefined || latitude === null || longitude === null) {
        return null;
    }
    if (typeof latitude === "string" && latitude.trim() === "") return null;
    if (typeof longitude === "string" && longitude.trim() === "") return null;
    const lat = typeof latitude === "number" ? latitude : parseFloat(String(latitude).trim());
    const lng = typeof longitude === "number" ? longitude : parseFloat(String(longitude).trim());
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { type: "Point", coordinates: [lng, lat] };
}

async function findCompanyIncidentReport(req: Request, incidentReportId: string) {
    const companyId = await getCompanyId(req);
    const incident = await IncidentReport.findOne({
        _id: incidentReportId,
        companyId: new mongoose.Types.ObjectId(companyId.toString()),
        isDeleted: 0,
    });

    return { incident, companyId };
}

function hasCompanyResponse(incident: any): boolean {
    const entries: any[] = incident?.companyResponse || [];
    if (entries.length === 0) return false;
    const last = entries[entries.length - 1];
    return Boolean(
        last?.response?.trim() ||
        (last?.action && last?.action !== IncidentActionStatus.PENDING)
    );
}

async function findSiteIncidentReport(req: Request, incidentReportId: string) {
    const { _id: userId, userType } = req.user as UserPayload;

    const matchCondition: Record<string, unknown> = {
        _id: incidentReportId,
        isDeleted: 0,
    };

    if (userType === UserType.SITES) {
        matchCondition.siteId = new mongoose.Types.ObjectId(userId.toString());
    } else {
        const companyId = await getCompanyId(req);
        matchCondition.companyId = new mongoose.Types.ObjectId(companyId.toString());
    }

    const incident = await IncidentReport.findOne(matchCondition);
    return { incident };
}

function hasSiteResponse(incident: any): boolean {
    const entries: any[] = incident?.siteResponse || [];
    if (entries.length === 0) return false;
    const last = entries[entries.length - 1];
    return Boolean(
        last?.response?.trim() ||
        (last?.action && last?.action !== IncidentActionStatus.PENDING)
    );
}

// Block site only if company has CLOSED the incident
function isIncidentActedByCompany(incident: any): boolean {
    return incident?.status === IncidentActionStatus.CLOSE;
}

function isIncidentClosedByCompany(incident: any): boolean {
    const entries: any[] = incident?.companyResponse || [];
    if (entries.length === 0) return false;
    const last = entries[entries.length - 1];
    return last?.action === IncidentActionStatus.CLOSE;
}
export const addCompanyIncidentResponse = async (req: Request, res: Response) => {
    try {
        const { incidentReportId, action, response, document } = req.body;
        const { _id: userId } = req.user as UserPayload;

        const { incident } = await findCompanyIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (isIncidentClosedByCompany(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_closed_by_company",
                StatusCodes.BAD_REQUEST
            );
        }

        // Push first entry into companyResponse
        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            {
                $push: {
                    companyResponse: {
                        action,
                        response: response.trim(),
                        document: document || [],
                    },
                },
                $set: { status: action },
            },
            { new: true }
        );

        // Notify site + guard (if exists)
        const notifyTargets = [
            incident.siteId?.toString(),
            incident.guardId?.toString(),
        ].filter(Boolean);

        await Promise.all(
            notifyTargets.map((recipientId) =>
                sendNotification({
                    senderId:         userId.toString(),
                    recipientId:      recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
                    message:          response,
                    incidentReportId: incidentReportId.toString(),
                    siteId:           incident.siteId.toString(),
                    status:           action,
                    siteStatus:       incident.siteStatus ?? null,
                })
            )
        );

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "incident.Company_response_added_successfully",
            updatedIncident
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

export const updateCompanyIncidentResponse = async (req: Request, res: Response) => {
    try {
        const { incidentReportId, action, response, document } = req.body;
        const { _id: userId } = req.user as UserPayload;

        const { incident } = await findCompanyIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (!hasCompanyResponse(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Company_response_not_found",
                StatusCodes.BAD_REQUEST
            );
        }

        if (isIncidentClosedByCompany(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_closed_by_company",
                StatusCodes.BAD_REQUEST
            );
        }

        // Push a new entry — previous entries stay as history
        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            {
                $push: {
                    companyResponse: {
                        action,
                        response: response?.trim() || "",
                        document: document || [],
                    },
                },
                $set: { status: action },
            },
            { new: true }
        );

        // Notify site + guard (if exists)
        const notifyTargetsUpdate = [
            incident.siteId?.toString(),
            incident.guardId?.toString(),
        ].filter(Boolean);

        await Promise.all(
            notifyTargetsUpdate.map((recipientId) =>
                sendNotification({
                    senderId:         userId.toString(),
                    recipientId:      recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
                    message:          response,
                    incidentReportId: incidentReportId.toString(),
                    siteId:           incident.siteId.toString(),
                    status:           action,
                    siteStatus:       incident.siteStatus ?? null,
                })
            )
        );

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incident.Company_response_updated_successfully",
            updatedIncident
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

export const addSiteIncidentResponse = async (req: Request, res: Response) => {
    try {
        const { incidentReportId, action, response, document } = req.body;
        const { _id: userId } = req.user as UserPayload;

        const { incident } = await findSiteIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (isIncidentActedByCompany(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_acted_by_company",
                StatusCodes.BAD_REQUEST
            );
        }

        // Push first entry into siteResponse
        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            {
                $push: {
                    siteResponse: {
                        action,
                        response: response.trim(),
                        document: document || [],
                    },
                },
                $set: { siteStatus: action },
            },
            { new: true }
        );

        // Notify company + guard (if exists)
        const notifySiteAdd = [
            incident.companyId?.toString(),
            incident.guardId?.toString(),
        ].filter(Boolean);

        await Promise.all(
            notifySiteAdd.map((recipientId) =>
                sendNotification({
                    senderId:         userId.toString(),
                    recipientId:      recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
                    message:          response,
                    incidentReportId: incidentReportId.toString(),
                    siteId:           incident.siteId.toString(),
                    status:           incident.status ?? null,
                    siteStatus:       action,
                })
            )
        );

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "incident.Site_response_added_successfully",
            updatedIncident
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

export const updateSiteIncidentResponse = async (req: Request, res: Response) => {
    try {
        const { incidentReportId, action, response, document } = req.body;
        const { _id: userId } = req.user as UserPayload;

        const { incident } = await findSiteIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (!hasSiteResponse(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Site_response_not_found",
                StatusCodes.BAD_REQUEST
            );
        }

        if (isIncidentActedByCompany(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_acted_by_company",
                StatusCodes.BAD_REQUEST
            );
        }

        // Push a new entry — previous entries stay as history
        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            {
                $push: {
                    siteResponse: {
                        action,
                        response: response?.trim() || "",
                        document: document || [],
                    },
                },
                $set: { siteStatus: action },
            },
            { new: true }
        );

        // Notify company + guard (if exists)
        const notifySiteUpdate = [
            incident.companyId?.toString(),
            incident.guardId?.toString(),
        ].filter(Boolean);

        await Promise.all(
            notifySiteUpdate.map((recipientId) =>
                sendNotification({
                    senderId:         userId.toString(),
                    recipientId:      recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
                    message:          response,
                    incidentReportId: incidentReportId.toString(),
                    siteId:           incident.siteId.toString(),
                    status:           incident.status ?? null,
                    siteStatus:       action,
                })
            )
        );

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incident.Site_response_updated_successfully",
            updatedIncident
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

export const createIncidentReport = async (req: Request, res: Response) => {
    const { _id: userId, userType } = req.user as UserPayload;
    console.log(userId, 'userId');
    const lockKey = `lock:incident-report:create:${userId}`;
    const lock = await acquireLock(lockKey);
    if (!lock) {
        return await prepareErrorResponse(
            req,
            res,
            "incident.Incident_create_in_progress",
            StatusCodes.CONFLICT
        );
    }

    try {
        const {
            subject,
            description,
            address,
        } = req.body;

        // Accept both "document" and "documents" keys from frontend
        const rawDoc = req.body.document ?? req.body.documents;
        const normalizedDocs = Array.isArray(rawDoc)
            ? rawDoc.map((doc: any) => ({
                ...doc,
                path: doc.path || doc.fileUrl || doc.url || "",
            }))
            : [];

        let siteId = null;
        let companyId = null;
        let guardId = null;

        if (userType === UserType.GUARD) {
            const guardData: any = await Guard.findOne({
                user: new mongoose.Types.ObjectId(userId),
            }).select("_id user siteId companyId");

            if (!guardData) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "guard.Guard_not_found",
                    StatusCodes.NOT_FOUND
                );
            }

            siteId = guardData.siteId;
            companyId = guardData.companyId;
            guardId = guardData.user;
        } else if (userType === UserType.SITES) {
            const siteUser: any = await User.findById(userId)
                .select("_id companyId");

            if (!siteUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "user.User_not_found",
                    StatusCodes.NOT_FOUND
                );
            }

            siteId = userId;
            companyId = siteUser.companyId;
        }

        const lat = req.body.latitude ?? address?.latitude;
        const lng = req.body.longitude ?? address?.longitude;
        const geo = parseGeoPoint(lat, lng);
        const finalLocation = geo || { type: "Point", coordinates: [0, 0] };

        const cleanAddress = address ? { ...address } : {};
        delete cleanAddress.latitude;
        delete cleanAddress.longitude;

        const incidentData = await IncidentReport.create({
            siteId,
            companyId,
            guardId: guardId || null,
            createdByType: userType === UserType.SITES ? UserType.SITES : UserType.GUARD,
            createdById: userId,
            subject: subject?.trim(),
            description: description?.trim(),
            address: cleanAddress,
            location: finalLocation,
            isDeleted: 0,
            siteResponse: [],
            companyResponse: [],
        });

        // Store documents in Document collection (same as news/note flow)
        if (normalizedDocs.length > 0) {
            await uploadHelper.createDocuments(
                normalizedDocs,
                new Types.ObjectId(userId.toString()),
                UserDocumentType.INCIDENT_REPORT,
                undefined,
                undefined,
                undefined,
                undefined,
                new Types.ObjectId(incidentData._id.toString())
            );
        }

        if (userType === UserType.GUARD) {
            await sendNotification({
                senderId: userId,
                recipientId: siteId,
                notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                message: subject,
                incidentReportId: incidentData._id,
                siteId,
            });

            if (userId !== undefined) {
                await sendNotification({
                    senderId: userId,
                    recipientId: companyId,
                    notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                    message: subject,
                    incidentReportId: incidentData._id,
                    siteId,
                });
            }
        } else if (userType === UserType.SITES) {
            if (guardId) {
                await sendNotification({
                    senderId: userId,
                    recipientId: guardId,
                    notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                    message: subject,
                    incidentReportId: incidentData._id,
                    siteId,
                });
            }
            await sendNotification({
                senderId: userId,
                recipientId: companyId,
                notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                message: subject,
                incidentReportId: incidentData._id,
                siteId,
            });
        }

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "incident.Incident_created_successfully",
        );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    } finally {
        await releaseLock(lock);
    }
};

export const updateIncidentReport = async (req: Request, res: Response) => {
    try {
        const { _id: userId } = req.user as UserPayload;
        const {
            incidentReportId,
            subject,
            description,
            address,
        } = req.body;

        // Accept both "document" and "documents" keys from frontend
        const rawDoc = req.body.document ?? req.body.documents;
        const normalizedDocs = Array.isArray(rawDoc)
            ? rawDoc.map((doc: any) => ({
                ...doc,
                path: doc.path || doc.fileUrl || doc.url || "",
            }))
            : [];

        if (!incidentReportId) {
            return await prepareErrorResponse(
                req,
                res,
                "error.Missing_required_parameters",
                StatusCodes.BAD_REQUEST
            );
        }

        if (!mongoose.Types.ObjectId.isValid(incidentReportId)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Invalid_incident_report_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const incident = await IncidentReport.findOne({
            _id: incidentReportId,
            isDeleted: 0,
            createdById: userId,
        });

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        const companyEntries: any[] = incident.companyResponse || [];
        const siteEntries: any[] = incident.siteResponse || [];
        const lastCompany = companyEntries[companyEntries.length - 1];
        const lastSite    = siteEntries[siteEntries.length - 1];

        const companyActionTaken = lastCompany?.action && lastCompany.action !== IncidentActionStatus.PENDING;
        const siteActionTaken    = lastSite?.action    && lastSite.action    !== IncidentActionStatus.PENDING;

        if (companyActionTaken || siteActionTaken) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_cannot_be_updated_after_action_taken",
                StatusCodes.BAD_REQUEST
            );
        }

        const updateData: any = {};
        if (subject     !== undefined) updateData.subject     = subject.trim();
        if (description !== undefined) updateData.description = description.trim();

        if (address !== undefined) {
            const cleanAddress = { ...address };
            delete cleanAddress.latitude;
            delete cleanAddress.longitude;
            updateData.address = cleanAddress;
        }

        const lat = req.body.latitude ?? address?.latitude;
        const lng = req.body.longitude ?? address?.longitude;
        const geo = parseGeoPoint(lat, lng);
        if (geo) updateData.location = geo;

        await IncidentReport.findByIdAndUpdate(incidentReportId, { $set: updateData }, { new: true });

        // ── Document flow (same as news/note) ─────────────────────────────────
        if (normalizedDocs.length > 0) {
            const existingDocs = await IncidentDocumentModel.find({
                incidentReport: new Types.ObjectId(incidentReportId),
                type:           UserDocumentType.INCIDENT_REPORT,
                isDeleted:      0,
            });

            // Soft-delete docs not in new list
            const incomingPaths = normalizedDocs.map((d: any) => d.path).filter(Boolean);
            const docsToDelete  = existingDocs.filter((doc) => !incomingPaths.includes(doc.fileUrl));
            if (docsToDelete.length > 0) {
                await uploadHelper.removeDocuments(
                    docsToDelete.map((d) => d._id.toString()),
                    userId.toString(),
                    UserDocumentType.INCIDENT_REPORT
                );
            }

            for (const newDoc of normalizedDocs) {
                const match = existingDocs.find((doc) => doc.fileUrl === newDoc.path);
                if (match) {
                    await IncidentDocumentModel.findByIdAndUpdate(match._id, {
                        name:      newDoc.name,
                        fileUrl:   newDoc.path,
                        fileType:  newDoc.type,
                        fileSize:  newDoc.size,
                        thumbnail: newDoc.thumbnail ?? null,
                    });
                } else {
                    await uploadHelper.createDocuments(
                        [newDoc],
                        new Types.ObjectId(userId.toString()),
                        UserDocumentType.INCIDENT_REPORT,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        new Types.ObjectId(incidentReportId)
                    );
                }
            }
        } else if (normalizedDocs.length === 0 && Array.isArray(rawDoc)) {
            // Empty array sent → remove all existing docs
            const existingDocs = await IncidentDocumentModel.find({
                incidentReport: new Types.ObjectId(incidentReportId),
                type:           UserDocumentType.INCIDENT_REPORT,
                isDeleted:      0,
            });
            if (existingDocs.length > 0) {
                await uploadHelper.removeDocuments(
                    existingDocs.map((d) => d._id.toString()),
                    userId.toString(),
                    UserDocumentType.INCIDENT_REPORT
                );
            }
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incident.Incident_updated_successfully",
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
        const incidentReportId = (req.query.incidentReportId as string) || req.body.incidentReportId;
        console.log(incidentReportId, 'incidentReportId');

        if (!incidentReportId) {
            return await prepareErrorResponse(
                req,
                res,
                "error.Missing_required_parameters",
                StatusCodes.BAD_REQUEST
            );
        }

        if (!mongoose.Types.ObjectId.isValid(incidentReportId)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Invalid_incident_report_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const { _id: userId } = req.user as UserPayload;

        const incident = await IncidentReport.findOne({
            _id: incidentReportId,
            isDeleted: 0,
            createdById: userId,
        });

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }
        // Delete only when no action has been taken
        const companyEntries: any[] = incident.companyResponse || [];
        const siteEntries: any[] = incident.siteResponse || [];
        const lastCompanyEntry = companyEntries[companyEntries.length - 1];
        const lastSiteEntry = siteEntries[siteEntries.length - 1];

        const isCompanyPending =
            !lastCompanyEntry?.action ||
            lastCompanyEntry.action === IncidentActionStatus.PENDING;

        const isSitePending =
            !lastSiteEntry?.action ||
            lastSiteEntry.action === IncidentActionStatus.PENDING;

        if (!isCompanyPending || !isSitePending) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_cannot_be_deleted_after_action_taken",
                StatusCodes.BAD_REQUEST
            );
        }


        await IncidentReport.findByIdAndUpdate(incidentReportId, {
            $set: { isDeleted: 1 },
        });

        // Soft-delete all linked documents
        const linkedDocs = await IncidentDocumentModel.find({
            incidentReport: new Types.ObjectId(incidentReportId),
            type:           UserDocumentType.INCIDENT_REPORT,
            isDeleted:      0,
        }).select("_id").lean();

        if (linkedDocs.length > 0) {
            await uploadHelper.removeDocuments(
                linkedDocs.map((d: any) => d._id.toString()),
                userId.toString(),
                UserDocumentType.INCIDENT_REPORT
            );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incident.Incident_deleted_successfully"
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

export const listIncidentReports = async (req: Request, res: Response) => {
    console.log("hello ----------------------> ");

    try {
        const { _id: userId, userType } = req.user as UserPayload;

        const search = (req.query.search as string)?.trim();
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;
        const reportType = req.query.reportType !== undefined ? parseInt(req.query.reportType as string) : undefined;
        const siteIdParam = req.query.siteId as string;
        console.log("report type", reportType);

        const matchCondition: any = {
            isDeleted: 0,
        };

        // Filter by createdByType if reportType is passed from frontend
        if (reportType !== undefined && !isNaN(reportType)) {
            matchCondition.createdByType = reportType;
            console.log("matchCondition.createdByType = reportType", matchCondition.createdByType);
        }

        if (userType === UserType.SITES) {
            matchCondition.siteId = userId;
        }

        if (userType === UserType.COMPANY) {
            matchCondition.companyId = userId;
            if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
                matchCondition.siteId = new mongoose.Types.ObjectId(siteIdParam);
            }
        }

        if (userType === UserType.GUARD) {
            matchCondition.guardId = userId;
        }

        if (search) {
            matchCondition.$or = [
                { subject: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
            ];
        }

        const [data, total] = await Promise.all([
            IncidentReport.find(matchCondition)
                .populate({
                    path: "siteId",
                    select: "name email companyName userType",
                })
                .populate({
                    path: "companyId",
                    select: "name email companyName userType",
                })
                .populate({
                    path: "guardId",
                    select: "name email companyName userType",
                })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            IncidentReport.countDocuments(matchCondition),
        ]);

        // const formattedData = data.map((item: any) => {
        //     const companyEntries = [...(item.companyResponse || [])].reverse();
        //     const siteEntries = [...(item.siteResponse || [])].reverse();

        //     return {
        //         ...item,
        //         companyResponse: companyEntries,
        //         siteResponse: siteEntries,
        //         siteStatus: item.siteStatus || "pending",
        //         status:     item.status     || "pending",
        //     };
        // });

        // Fetch documents for all incidents in one query (same as news/note flow)
        const incidentIds = data.map((n: any) => n._id);
        const allDocs = await IncidentDocumentModel.find({
            incidentReport: { $in: incidentIds },
            type:           UserDocumentType.INCIDENT_REPORT,
            isDeleted:      0,
        }).lean();

        const docsByIncidentId = allDocs.reduce((acc: any, doc: any) => {
            const key = doc.incidentReport.toString();
            if (!acc[key]) acc[key] = [];
            acc[key].push(doc);
            return acc;
        }, {});

        return await preparePaginationResponse(
            StatusCodes.OK,
            req,
            res,
            data.map((item: any) => ({
                ...item,
                document:  docsByIncidentId[item._id.toString()] || [],
                documents: docsByIncidentId[item._id.toString()] || [],
            })),
            {
                total,
                page,
                limit,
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
};
export default {
    createIncidentReport,
    updateIncidentReport,
    deleteIncidentReport,
    listIncidentReports,
    addCompanyIncidentResponse,
    updateCompanyIncidentResponse,
    addSiteIncidentResponse,
    updateSiteIncidentResponse,
};
