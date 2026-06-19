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
import mongoose from "mongoose";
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
    const action = incident?.companyResponse?.action;
    const response = incident?.companyResponse?.response?.trim();
    return Boolean(
        response ||
        (action && action !== IncidentActionStatus.PENDING)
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
    const action = incident?.siteResponse?.action;
    const response = incident?.siteResponse?.response?.trim();
    return Boolean(
        response ||
        (action && action !== IncidentActionStatus.PENDING)
    );
}

function isIncidentClosedByCompany(incident: any): boolean {
    return incident?.companyResponse?.action === IncidentActionStatus.CLOSE;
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

        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            {
                $set: {
                    companyResponse: {
                        action,
                        response: response.trim(),
                        document: document || [],
                    },
                },
            },
            { new: true }
        );

        await sendNotification({
            senderId: userId.toString(),
            recipientId: incident.siteId.toString(),
            notificationType: NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
            message: response,
            incidentReportId: incidentReportId.toString(),
            siteId: incident.siteId.toString(),
        });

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

        const updateData: Record<string, unknown> = {};
        if (action !== undefined) updateData["companyResponse.action"] = action;
        if (response !== undefined) updateData["companyResponse.response"] = response.trim();
        if (document !== undefined) updateData["companyResponse.document"] = document || [];

        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            { $set: updateData },
            { new: true }
        );

        await sendNotification({
            senderId: userId.toString(),
            recipientId: incident.siteId.toString(),
            notificationType: NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
            message: response || incident.companyResponse?.response,
            incidentReportId: incidentReportId.toString(),
            siteId: incident.siteId.toString(),
        });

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

        if (isIncidentClosedByCompany(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_closed_by_company",
                StatusCodes.BAD_REQUEST
            );
        }

        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            {
                $set: {
                    siteResponse: {
                        action,
                        response: response.trim(),
                        document: document || [],
                    },
                },
            },
            { new: true }
        );

        await sendNotification({
            senderId: userId.toString(),
            recipientId: incident.companyId.toString(),
            notificationType: NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
            message: response,
            incidentReportId: incidentReportId.toString(),
            siteId: incident.siteId.toString(),
        });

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

        if (isIncidentClosedByCompany(incident)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_closed_by_company",
                StatusCodes.BAD_REQUEST
            );
        }

        const updateData: Record<string, unknown> = {};
        if (action !== undefined) updateData["siteResponse.action"] = action;
        if (response !== undefined) updateData["siteResponse.response"] = response.trim();
        if (document !== undefined) updateData["siteResponse.document"] = document || [];

        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            { $set: updateData },
            { new: true }
        );

        await sendNotification({
            senderId: userId.toString(),
            recipientId: incident.companyId.toString(),
            notificationType: NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
            message: response || incident.siteResponse?.response,
            incidentReportId: incidentReportId.toString(),
            siteId: incident.siteId.toString(),
        });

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
            document,
            address,
        } = req.body;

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
        console.log(siteId, 'siteId', companyId, 'companyId', guardId, 'guardId');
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
            // Guard create kare to guardId avse
            // Site create kare ane guard select kare to guardId avse
            // Site guard select na kare to null rehse
            guardId: guardId || null,

            createdByType:
                userType === UserType.SITES
                    ? UserType.SITES
                    : UserType.GUARD,

            createdById: userId,

            subject: subject?.trim(),
            description: description?.trim(),
            document,
            address: cleanAddress,
            location: finalLocation,
            isDeleted: 0,
        });
        console.log(incidentData, 'incidentData');
        if (userType === UserType.GUARD) {

            // Existing flow - no changes

            await sendNotification({
                senderId: userId,
                recipientId: siteId,
                notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                message: subject,
                incidentReportId: incidentData._id,
                siteId,
            });

            await sendNotification({
                senderId: userId,
                recipientId: companyId,
                notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                message: subject,
                incidentReportId: incidentData._id,
                siteId,
            });

        } else if (userType === UserType.SITES) {

            // If guard selected then notify guard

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

            // Always notify company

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
            // siteId,
            // companyId,
            // guardId,
            subject,
            description,
            document,
            address,
        } = req.body;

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

        const companyAction = incident.companyResponse?.action;
        const siteAction = incident.siteResponse?.action;

        const companyActionTaken =
            companyAction && companyAction !== IncidentActionStatus.PENDING;

        const siteActionTaken =
            siteAction && siteAction !== IncidentActionStatus.PENDING;

        if (companyActionTaken || siteActionTaken) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_cannot_be_updated_after_action_taken",
                StatusCodes.BAD_REQUEST
            );
        }

        const updateData: any = {};
        // if (siteId !== undefined) updateData.siteId = siteId;
        // if (companyId !== undefined) updateData.companyId = companyId;
        // if (guardId !== undefined) updateData.guardId = guardId || null;
        if (subject !== undefined) updateData.subject = subject.trim();
        if (description !== undefined) updateData.description = description.trim();
        if (document !== undefined) updateData.document = document;

        if (address !== undefined) {
            const cleanAddress = { ...address };
            delete cleanAddress.latitude;
            delete cleanAddress.longitude;
            updateData.address = cleanAddress;
        }

        const lat = req.body.latitude ?? address?.latitude;
        const lng = req.body.longitude ?? address?.longitude;
        const geo = parseGeoPoint(lat, lng);
        if (geo) {
            updateData.location = geo;
        }

        const updatedIncident = await IncidentReport.findByIdAndUpdate(
            incidentReportId,
            { $set: updateData },
            { new: true }
        );

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incident.Incident_updated_successfully",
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
        const isCompanyPending =
            !incident.companyResponse?.action ||
            incident.companyResponse.action === IncidentActionStatus.PENDING;

        const isSitePending =
            !incident.siteResponse?.action ||
            incident.siteResponse.action === IncidentActionStatus.PENDING;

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
    try {
        const { _id: userId, userType } = req.user as UserPayload;

        const search = (req.query.search as string)?.trim();
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const matchCondition: any = {
            isDeleted: 0,
        };

        if (userType === UserType.SITES) {
            matchCondition.siteId = userId;
        }

        if (userType === UserType.COMPANY) {
            matchCondition.companyId = userId;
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

        const formattedData = data.map((item: any) => ({
            ...item,
            status:
                userType === UserType.COMPANY
                    ? item.companyResponse?.action || "pending"
                    : item.siteResponse?.action || "pending",
        }));

        return await preparePaginationResponse(
            StatusCodes.OK,
            req,
            res,
            formattedData,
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
