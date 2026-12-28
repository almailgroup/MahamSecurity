import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import moment from "moment-timezone";
import { IncidentReport } from "../../models/incidentReportModel";
import { IncidentAssignmentHistory } from "../../models/incidentAssignmentHistoryModel";
import "../../models/incidentTypeModel";
import { Document as IncidentDocumentModel, UserDocumentType } from "../../models/documentModel";
import { UserPayload } from "../../utils/interface/user";
import { IncidentActionStatus, IncidentAssignmentAction, IncidentAssignType, NotificationType, UserType, ExportFormat } from "../../utils/enum";
import { sendNotification } from "../notification/notificationController";
import { prepareErrorResponse, prepareSuccessResponse, preparePaginationResponse } from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";
import { Role } from "../../models/roleModel";
import mongoose, { Types } from "mongoose";
import uploadHelper from "../../utils/helper/uploadHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";
import {
    getExportT,
    isRtlLanguage,
    resolveExportLanguage,
    exportFileTimestamp,
} from "../../utils/helper/exportLanguageHelper";
import { resolveLocalizedTitle } from "../../utils/helper/multiLangTitleHelper";
import {
  getSiteSupervisorAssignedSiteIds,
  getSiteSupervisorUserIdsForSite,
} from "../../utils/helper/siteSupervisorHelper";

const localizeDigitString = (str: string, lng: string): string => localizeExportDigits(str, lng);

const buildIncidentSiteScopeMatch = async (
  userId: string | mongoose.Types.ObjectId | mongoose.ObjectId | { toString(): string },
  userType: number,
  companyId?: string | mongoose.Types.ObjectId | mongoose.ObjectId | { toString(): string } | null
): Promise<Record<string, unknown>> => {
  const userObjectId = new mongoose.Types.ObjectId(String(userId));
  if (userType === UserType.SITE_MANAGEMENT) {
    // Own site reports + reports from supervisors assigned to this site
    // (covers SS-created reports that may not have siteManagementId set).
    const supervisorUserIds = await getSiteSupervisorUserIdsForSite(userObjectId, companyId);
    return {
      $or: [
        { siteManagementId: userObjectId },
        ...(supervisorUserIds.length
          ? [{ siteSupervisorId: { $in: supervisorUserIds } }]
          : []),
      ],
    };
  }
  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    return {
      $or: [
        { siteSupervisorId: userObjectId },
        ...(assignedSiteIds.length > 0
          ? [{ siteManagementId: { $in: assignedSiteIds } }]
          : []),
      ],
    };
  }
  return {};
};

/** Keep portal `siteId` reads working while the model stores siteManagementId. */
const withLegacySiteIdAlias = <T extends Record<string, any>>(doc: T | null | undefined) => {
  if (!doc) return doc;
  return {
    ...doc,
    siteId: doc.siteId ?? doc.siteManagementId ?? null,
  };
};

const attachIncidentAssignmentDetails = async <T extends Record<string, any>>(items: T[]) => {
    const roleIds = [
        ...new Set(
            items
                .map((item) => item.assignedToRoleId)
                .filter(Boolean)
                .map((id) => String(id))
        ),
    ];
    const userIds = [
        ...new Set(
            items.flatMap((item) =>
                (Array.isArray(item.assignedTo) ? item.assignedTo : []).map((id: any) =>
                    String(id?._id ?? id)
                )
            )
        ),
    ];

    const [roles, users] = await Promise.all([
        roleIds.length
            ? Role.find({ _id: { $in: roleIds }, isDeleted: 0 }).select("roleName").lean()
            : [],
        userIds.length
            ? User.find({ _id: { $in: userIds }, isDeleted: 0 }).select("name").lean()
            : [],
    ]);

    const roleNameById = new Map(roles.map((role) => [String(role._id), role.roleName]));
    const userNameById = new Map(users.map((user) => [String(user._id), user.name]));

    return items.map((item) => {
        const roleId = item.assignedToRoleId ? String(item.assignedToRoleId) : "";
        const roleName = roleId ? roleNameById.get(roleId) : undefined;
        const assignedToUsers = (Array.isArray(item.assignedTo) ? item.assignedTo : [])
            .map((id: any) => {
                const userId = String(id?._id ?? id);
                return { _id: userId, name: userNameById.get(userId) || "" };
            })
            .filter((user: { name: string }) => Boolean(user.name));

        return {
            ...item,
            assignedToRoleData: roleName ? { _id: roleId, roleName } : null,
            assignedToUsers,
        };
    });
};

const formatIncidentAssignedToLabel = (report: {
    assignType?: number | null;
    assignedToRoleData?: { roleName?: string } | null;
    assignedToUsers?: { name?: string }[];
}) => {
    const roleName = report.assignedToRoleData?.roleName?.trim() || "";
    const userNames = (report.assignedToUsers ?? [])
        .map((user) => user?.name?.trim())
        .filter(Boolean)
        .join(", ");
    if (Number(report.assignType) === IncidentAssignType.SITE_MANAGEMENT) {
        if (userNames) return `Site Management - ${userNames}`;
        return "Site Management";
    }
    if (roleName && userNames) return `${roleName} - ${userNames}`;
    if (roleName) return roleName;
    if (userNames) return userNames;
    return "-";
};

const formatLocalizedDateTime = (
    dateInput: any,
    timezone: string,
    lng: string
): string => {
    if (!dateInput) return "-";
    try {
        const momentDate = moment(dateInput).tz(timezone);
        if (!momentDate.isValid()) return "-";

        let formatted = momentDate.clone().locale(lng || "en").format("DD-MM-YYYY, hh:mm A");

        if (lng === "ar" || lng === "ur") {
            formatted = formatted.replace(/\bAM\b/g, "ص").replace(/\bPM\b/g, "م");
        }

        return localizeExportDigits(formatted, lng);
    } catch (err) {
        console.error("formatLocalizedDateTime error:", err);
        return "-";
    }
};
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

const SITE_SIDE_CREATED_BY_TYPES = [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR];

const isSiteSideCreatedByType = (value?: number) =>
    value !== undefined && SITE_SIDE_CREATED_BY_TYPES.includes(value);

async function findSiteIncidentReport(req: Request, incidentReportId: string) {
    const { _id: userId, userType, companyId } = req.user as UserPayload;

    const matchCondition: Record<string, unknown> = {
        _id: incidentReportId,
        isDeleted: 0,
    };

    if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
        Object.assign(
            matchCondition,
            await buildIncidentSiteScopeMatch(userId, userType!, companyId)
        );
    } else {
        const resolvedCompanyId = await getCompanyId(req);
        matchCondition.companyId = new mongoose.Types.ObjectId(resolvedCompanyId.toString());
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

function isIncidentAssignedToSiteManagementUser(incident: any, userId: string): boolean {
    if (Number(incident?.assignType) !== IncidentAssignType.SITE_MANAGEMENT) return false;
    const currentUserId = String(userId);
    const assignees = (Array.isArray(incident?.assignedTo) ? incident.assignedTo : []).map((id: any) =>
        String(id?._id ?? id)
    );
    if (assignees.includes(currentUserId)) return true;
    const siteId = incident?.siteManagementId?._id ?? incident?.siteManagementId;
    return siteId != null && String(siteId) === currentUserId;
}

function isIncidentAssigned(incident: any): boolean {
    const assignees = Array.isArray(incident?.assignedTo) ? incident.assignedTo : [];
    return assignees.length > 0 || Boolean(incident?.assignedToRoleId);
}

function canCurrentUserAddCompanyResponse(incident: any, user: UserPayload): boolean {
    const userId = user._id?.toString();
    const userType = Number(user.userType);

    // Assigned site management responds on companyResponse for company-assigned incidents
    if (
        userType === UserType.SITE_MANAGEMENT &&
        Number(incident.assignType) === IncidentAssignType.SITE_MANAGEMENT &&
        isIncidentAssignedToSiteManagementUser(incident, userId || "")
    ) {
        return true;
    }

    if (!isIncidentAssigned(incident)) return true;

    // Company side can still respond while assigned to site management
    if (Number(incident.assignType) === IncidentAssignType.SITE_MANAGEMENT) {
        return (
            userType === UserType.COMPANY ||
            userType === UserType.COMPANY_ROLE ||
            userType === UserType.ADMIN ||
            userType === UserType.SUB_ADMIN
        );
    }

    const assignees = (Array.isArray(incident.assignedTo) ? incident.assignedTo : []).map((id: any) =>
        id?.toString?.() ?? String(id)
    );
    if (userId && assignees.includes(userId)) return true;

    const roleId = user.roleId?.toString?.();
    const assignedRoleId = incident.assignedToRoleId?.toString?.();
    if (!assignees.length && roleId && assignedRoleId && roleId === assignedRoleId) return true;

    return false;
}

function isIncidentClosedByCompany(incident: any): boolean {
    if (incident?.status === IncidentActionStatus.CLOSE) return true;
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

        if (!canCurrentUserAddCompanyResponse(incident, req.user as UserPayload)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Assigned_role_response_only",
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

        // Notify site management / supervisor + guard (if exists)
        const notifyTargets = [
            incident.siteManagementId?.toString(),
            incident.siteSupervisorId?.toString(),
            incident.guardId?.toString(),
        ].filter(Boolean);

        await Promise.all(
            notifyTargets.map((recipientId) =>
                sendNotification({
                    senderId: userId.toString(),
                    recipientId: recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
                    message: response,
                    incidentReportId: incidentReportId.toString(),
                    siteManagementId: incident.siteManagementId?.toString(),
                    siteSupervisorId: incident.siteSupervisorId?.toString(),
                    status: action,
                    siteStatus: incident.siteStatus ?? null,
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

        if (!canCurrentUserAddCompanyResponse(incident, req.user as UserPayload)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Assigned_role_response_only",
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

        // Notify site management / supervisor + guard (if exists)
        const notifyTargetsUpdate = [
            incident.siteManagementId?.toString(),
            incident.siteSupervisorId?.toString(),
            incident.guardId?.toString(),
        ].filter(Boolean);

        await Promise.all(
            notifyTargetsUpdate.map((recipientId) =>
                sendNotification({
                    senderId: userId.toString(),
                    recipientId: recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
                    message: response,
                    incidentReportId: incidentReportId.toString(),
                    siteManagementId: incident.siteManagementId?.toString(),
                    siteSupervisorId: incident.siteSupervisorId?.toString(),
                    status: action,
                    siteStatus: incident.siteStatus ?? null,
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
        const { _id: userId, userType } = req.user as UserPayload;

        const { incident } = await findSiteIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        // Site management can respond only to incidents the company assigned to them.
        if (
            userType === UserType.SITE_MANAGEMENT &&
            !isIncidentAssignedToSiteManagementUser(incident, userId.toString())
        ) {
            return await prepareErrorResponse(
                req,
                res,
                "error.unauthorized",
                StatusCodes.FORBIDDEN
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
                    senderId: userId.toString(),
                    recipientId: recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
                    message: response,
                    incidentReportId: incidentReportId.toString(),
                    siteManagementId: incident.siteManagementId?.toString(),
                    siteSupervisorId: incident.siteSupervisorId?.toString(),
                    status: incident.status ?? null,
                    siteStatus: action,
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
        const { _id: userId, userType } = req.user as UserPayload;

        const { incident } = await findSiteIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        if (
            userType === UserType.SITE_MANAGEMENT &&
            !isIncidentAssignedToSiteManagementUser(incident, userId.toString())
        ) {
            return await prepareErrorResponse(
                req,
                res,
                "error.unauthorized",
                StatusCodes.FORBIDDEN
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
                    senderId: userId.toString(),
                    recipientId: recipientId!,
                    notificationType: NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
                    message: response,
                    incidentReportId: incidentReportId.toString(),
                    siteManagementId: incident.siteManagementId?.toString(),
                    siteSupervisorId: incident.siteSupervisorId?.toString(),
                    status: incident.status ?? null,
                    siteStatus: action,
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
            incidentTypeId,
            incidentDate,
        } = req.body;

        // Accept both "document" and "documents" keys from frontend
        const rawDoc = req.body.document ?? req.body.documents;
        const normalizedDocs = Array.isArray(rawDoc)
            ? rawDoc.map((doc: any) => ({
                ...doc,
                path: doc.fileUrl || doc.path || doc.url || "",
                thumbnail: doc.thumbnail ? String(doc.thumbnail) : "",
            }))
            : [];

        let siteManagementId: any = null;
        let siteSupervisorId: any = null;
        let companyId = null;
        let guardId = null;
        const bodySiteManagementId =
            (req.body.siteManagementId || req.body.siteId) as string | undefined;

        if (userType === UserType.GUARD) {
            const guardData = await Guard.findOne({
                user: new mongoose.Types.ObjectId(userId),
            }).select("_id user siteManagementId companyId");

            if (!guardData) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "guard.Guard_not_found",
                    StatusCodes.NOT_FOUND
                );
            }
            if (!guardData.companyId) {
                const userData = await User.findById(userId).select("companyId");

                if (userData?.companyId) {
                    guardData.companyId = userData.companyId;
                }
            }

            siteManagementId = guardData.siteManagementId;
            companyId = guardData.companyId;
            guardId = guardData.user;
        } else if (userType === UserType.SITE_MANAGEMENT) {
            const siteUser: any = await User.findById(userId).select("_id companyId");

            if (!siteUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "user.User_not_found",
                    StatusCodes.NOT_FOUND
                );
            }

            siteManagementId = userId;
            companyId = siteUser.companyId;
        } else if (userType === UserType.SITE_SUPERVISOR) {
            const siteUser: any = await User.findById(userId).select("_id companyId");

            if (!siteUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "user.User_not_found",
                    StatusCodes.NOT_FOUND
                );
            }

            siteSupervisorId = userId;
            companyId = siteUser.companyId;
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                userId,
                siteUser.companyId
            );
            if (
                bodySiteManagementId &&
                String(bodySiteManagementId) !== String(userId) &&
                assignedSiteIds.some((id) => String(id) === String(bodySiteManagementId))
            ) {
                siteManagementId = bodySiteManagementId;
            } else if (assignedSiteIds.length === 1) {
                siteManagementId = assignedSiteIds[0];
            } else if (assignedSiteIds.length > 1) {
                // Multi-site supervisors must pick which site the incident belongs to.
                return await prepareErrorResponse(
                    req,
                    res,
                    "site.Site_required",
                    StatusCodes.BAD_REQUEST
                );
            }
        }

        const lat = req.body.latitude ?? address?.latitude;
        const lng = req.body.longitude ?? address?.longitude;
        const geo = parseGeoPoint(lat, lng);
        const finalLocation = geo || { type: "Point", coordinates: [0, 0] };

        const cleanAddress = address ? { ...address } : {};
        delete cleanAddress.latitude;
        delete cleanAddress.longitude;

        const incidentData = await IncidentReport.create({
            siteManagementId,
            siteSupervisorId,
            companyId,
            guardId: guardId || null,
            createdByType: isSiteSideCreatedByType(userType) ? userType : UserType.GUARD,
            createdById: userId,
            subject: subject?.trim(),
            description: description?.trim(),
            incidentDate: incidentDate ? new Date(incidentDate) : null,
            incidentTypeId: new Types.ObjectId(incidentTypeId),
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
            if (companyId) {
                await sendNotification({
                    senderId: userId,
                    recipientId: companyId,
                    notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                    message: subject,
                    incidentReportId: incidentData._id,
                    siteManagementId,
                });
            }
        } else if (isSiteSideCreatedByType(userType)) {
            if (guardId) {
                await sendNotification({
                    senderId: userId,
                    recipientId: guardId,
                    notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                    message: subject,
                    incidentReportId: incidentData._id,
                    siteManagementId,
                    siteSupervisorId,
                });
            }
            await sendNotification({
                senderId: userId,
                recipientId: companyId,
                notificationType: NotificationType.INCIDENT_REPORT_CREATED,
                message: subject,
                incidentReportId: incidentData._id,
                siteManagementId,
                siteSupervisorId,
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
            incidentTypeId,
            incidentDate,
        } = req.body;

        // Accept both "document" and "documents" keys from frontend
        const rawDoc = req.body.document ?? req.body.documents;
        const normalizedDocs = Array.isArray(rawDoc)
            ? rawDoc.map((doc: any) => ({
                ...doc,
                path: doc.path || doc.fileUrl || doc.url || "",
                thumbnail: doc.thumbnail ? String(doc.thumbnail) : "",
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
        const lastSite = siteEntries[siteEntries.length - 1];

        const companyActionTaken = lastCompany?.action && lastCompany.action !== IncidentActionStatus.PENDING;
        const siteActionTaken = lastSite?.action && lastSite.action !== IncidentActionStatus.PENDING;

        if (companyActionTaken || siteActionTaken) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_cannot_be_updated_after_action_taken",
                StatusCodes.BAD_REQUEST
            );
        }

        const updateData: any = {};
        if (subject !== undefined) updateData.subject = subject.trim();
        if (description !== undefined) updateData.description = description.trim();
        if (incidentTypeId !== undefined) {
            updateData.incidentTypeId = new Types.ObjectId(incidentTypeId);
        }
        if (incidentDate !== undefined) {
            updateData.incidentDate = incidentDate ? new Date(incidentDate) : null;
        }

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
                type: UserDocumentType.INCIDENT_REPORT,
                isDeleted: 0,
            });

            // Soft-delete docs not in new list
            const incomingPaths = normalizedDocs.map((d: any) => d.path).filter(Boolean);
            const docsToDelete = existingDocs.filter((doc) => !incomingPaths.includes(doc.fileUrl));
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
                        name: newDoc.name,
                        fileUrl: newDoc.path,
                        fileType: newDoc.type,
                        fileSize: newDoc.size,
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
                type: UserDocumentType.INCIDENT_REPORT,
                isDeleted: 0,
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
            type: UserDocumentType.INCIDENT_REPORT,
            isDeleted: 0,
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
        const reportTypeRaw = req.query.reportType;
        let reportType: number | undefined;
        if (reportTypeRaw !== undefined) {
            const parsed = parseInt(reportTypeRaw as string);
            if (!isNaN(parsed)) {
                reportType = parsed;
            } else if (reportTypeRaw === "site") {
                reportType = UserType.SITE_SUPERVISOR;
            } else if (reportTypeRaw === "guard") {
                reportType = UserType.GUARD;
            }
        }

        const siteIdParam = (req.query.siteManagementId || req.query.siteId) as string;
        const siteSupervisorIdParam = req.query.siteSupervisorId as string;
        const guardIdParam = req.query.guardId as string;
        const fromDate = req.query.fromDate as string;
        const toDate = req.query.toDate as string;
        const statusParam = req.query.status as string;

        const loggedInUserId = new mongoose.Types.ObjectId(userId.toString());

        // Build the ownership/assignment visibility $or clause.
        // Visibility is granted if ANY of the following is true:
        //   1. The logged-in user created the incident (createdById)
        //   2. The logged-in user is in the assignedTo array
        //   3. COMPANY / SUB_ADMIN only: incident belongs to their company (companyId)
        //   4. Site management / supervisor: scoped by siteManagementId / siteSupervisorId
        const visibilityOr: any[] = [
            { createdById: loggedInUserId },
            { assignedTo: loggedInUserId },
        ];

        // Company-level access: only COMPANY can see all incidents .
        // Supervisors, Guards Officers etc. must NOT get company-wide access.
        if (userType === UserType.COMPANY ) {
            const companyId = await getCompanyId(req);
            if (companyId) {
                visibilityOr.push({ companyId: new mongoose.Types.ObjectId(companyId.toString()) });
            }
        }

        // Site access: site management / supervisor sees every incident that belongs to their site.
        if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
            const siteScope = await buildIncidentSiteScopeMatch(
                userId,
                userType!,
                (req.user as UserPayload).companyId
            );
            if (siteScope.$or) {
                visibilityOr.push(...(siteScope.$or as any[]));
            } else {
                visibilityOr.push(siteScope);
            }
        }

        const matchCondition: any = {
            isDeleted: 0,
            $or: visibilityOr,
        };

        if (reportType !== undefined) {
            matchCondition.createdByType = reportType;
        }

        // Optional filters that narrow results within visible incidents.
        // Site filter must include SS-created reports linked via siteSupervisorId
        // (multi-site supervisors may leave siteManagementId null).
        if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
            const siteIdObj = new mongoose.Types.ObjectId(siteIdParam);
            const companyIdForSite =
                userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE
                    ? await getCompanyId(req)
                    : (req.user as UserPayload).companyId;
            const supervisorUserIds = await getSiteSupervisorUserIdsForSite(
                siteIdObj,
                companyIdForSite
            );
            matchCondition.$and = [
                ...(matchCondition.$and || []),
                {
                    $or: [
                        { siteManagementId: siteIdObj },
                        ...(supervisorUserIds.length
                            ? [{ siteSupervisorId: { $in: supervisorUserIds } }]
                            : []),
                    ],
                },
            ];
        }

        if (siteSupervisorIdParam && mongoose.Types.ObjectId.isValid(siteSupervisorIdParam)) {
            const supervisorObjectId = new mongoose.Types.ObjectId(siteSupervisorIdParam);
            matchCondition.$and = [
                ...(matchCondition.$and || []),
                {
                    $or: [
                        { siteSupervisorId: supervisorObjectId },
                        { createdById: supervisorObjectId },
                    ],
                },
            ];
        }

        if (guardIdParam && mongoose.Types.ObjectId.isValid(guardIdParam)) {
            matchCondition.guardId = new mongoose.Types.ObjectId(guardIdParam);
        }

        // Status filter — matches company-side status field
        const validStatuses = Object.values(IncidentActionStatus) as string[];
        if (statusParam && validStatuses.includes(statusParam)) {
            matchCondition.status = statusParam;
        }

        if (fromDate && toDate) {
            const queryStartDate = new Date(fromDate);
            const queryEndDate = new Date(toDate);
            queryStartDate.setHours(0, 0, 0, 0);
            queryEndDate.setHours(23, 59, 59, 999);
            matchCondition.createdAt = { $gte: queryStartDate, $lte: queryEndDate };
        } else if (fromDate) {
            const queryStartDate = new Date(fromDate);
            queryStartDate.setHours(0, 0, 0, 0);
            matchCondition.createdAt = { $gte: queryStartDate };
        } else if (toDate) {
            const queryEndDate = new Date(toDate);
            queryEndDate.setHours(23, 59, 59, 999);
            matchCondition.createdAt = { $lte: queryEndDate };
        }

        if (search) {
            const existingAnd = Array.isArray(matchCondition.$and) ? matchCondition.$and : [];
            matchCondition.$and = [
                ...existingAnd,
                { $or: visibilityOr },
                {
                    $or: [
                        { subject: { $regex: search, $options: "i" } },
                        { description: { $regex: search, $options: "i" } },
                    ],
                },
            ];
            // Remove top-level $or since it's now inside $and
            delete matchCondition.$or;
        }

        const [data, total] = await Promise.all([
            IncidentReport.find(matchCondition)
                .populate({
                    path: "siteManagementId",
                    select: "name email companyName userType",
                })
                .populate({
                    path: "siteSupervisorId",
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
                .populate({
                    path: "incidentTypeId",
                    select: "title isActive",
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
            type: UserDocumentType.INCIDENT_REPORT,
            isDeleted: 0,
        }).lean();

        const docsByIncidentId = allDocs.reduce((acc: any, doc: any) => {
            const key = doc.incidentReport.toString();
            if (!acc[key]) acc[key] = [];
            acc[key].push(doc);
            return acc;
        }, {});

        const reportsWithAssignment = await attachIncidentAssignmentDetails(data);

        return await preparePaginationResponse(
            StatusCodes.OK,
            req,
            res,
            reportsWithAssignment.map((item: any) =>
                withLegacySiteIdAlias({
                    ...item,
                    document: docsByIncidentId[item._id.toString()] || [],
                })
            ),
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

export const getIncidentReportDetails = async (req: Request, res: Response) => {
    try {
        const incidentReportId = (req.query.incidentReportId || req.params.incidentReportId) as string;

        if (!incidentReportId || !mongoose.Types.ObjectId.isValid(incidentReportId)) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Invalid_incident_report_id",
                StatusCodes.BAD_REQUEST
            );
        }

        const { _id: userId, userType } = req.user as UserPayload;
        const loggedInUserId = new mongoose.Types.ObjectId(userId.toString());

        const visibilityOr: any[] = [
            { createdById: loggedInUserId },
            { assignedTo: loggedInUserId },
        ];


        if (userType === UserType.COMPANY ) {
            const companyId = await getCompanyId(req);
            if (companyId) {
                visibilityOr.push({ companyId: new mongoose.Types.ObjectId(companyId.toString()) });
            }
        }

        if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
            const siteScope = await buildIncidentSiteScopeMatch(
                userId,
                userType!,
                (req.user as UserPayload).companyId
            );
            if (siteScope.$or) {
                visibilityOr.push(...(siteScope.$or as any[]));
            } else {
                visibilityOr.push(siteScope);
            }
        }

        const matchCondition: any = {
            _id: new mongoose.Types.ObjectId(incidentReportId),
            isDeleted: 0,
            $or: visibilityOr,
        };

        const data = await IncidentReport.findOne(matchCondition)
            .populate({
                path: "siteManagementId",
                select: "name email companyName userType",
            })
            .populate({
                path: "siteSupervisorId",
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
            .populate({
                path: "incidentTypeId",
                select: "title isActive",
            })
            .lean();

        if (!data) {
            return await prepareErrorResponse(
                req,
                res,
                "incident.Incident_report_not_found",
                StatusCodes.NOT_FOUND
            );
        }

        const allDocs = await IncidentDocumentModel.find({
            incidentReport: data._id,
            type: UserDocumentType.INCIDENT_REPORT,
            isDeleted: 0,
        }).lean();

        const [reportWithAssignment] = await attachIncidentAssignmentDetails([data]);

        const responseData = withLegacySiteIdAlias({
            ...reportWithAssignment,
            document: allDocs || [],
        });

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "incident.Incident_report_fetched_successfully",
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

export const exportIncidentReports = async (req: Request, res: Response) => {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const companyId = await getCompanyId(req);
        const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));

        const search = (req.query.search as string)?.trim();
        const reportTypeRaw = req.query.reportType;
        let reportType: number | undefined;
        if (reportTypeRaw !== undefined) {
            const parsed = parseInt(reportTypeRaw as string);
            if (!isNaN(parsed)) {
                reportType = parsed;
            } else if (reportTypeRaw === "site") {
                reportType = UserType.SITE_SUPERVISOR;
            } else if (reportTypeRaw === "guard") {
                reportType = UserType.GUARD;
            }
        }
        const siteIdParam = (req.query.siteManagementId || req.query.siteId) as string;
        const siteSupervisorIdParam = req.query.siteSupervisorId as string;
        const guardIdParam = req.query.guardId as string;
        const fromDate = req.query.fromDate as string;
        const toDate = req.query.toDate as string;
        const exportTypeNum = Number(req.query.exportType || ExportFormat.EXCEL);

        const matchCondition: any = {
            isDeleted: 0,
        };

        if (reportType !== undefined) {
            matchCondition.createdByType = reportType;
        }

        if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
            Object.assign(
                matchCondition,
                await buildIncidentSiteScopeMatch(
                    userId,
                    userType!,
                    (req.user as UserPayload).companyId
                )
            );
        }

        if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
            matchCondition.companyId = companyId;
            if (userType === UserType.COMPANY_ROLE) {
                // Same rule as the list: staff export only reports they created or were assigned.
                const loggedInUserId = new mongoose.Types.ObjectId(userId.toString());
                matchCondition.$and = [
                    ...(matchCondition.$and || []),
                    { $or: [{ createdById: loggedInUserId }, { assignedTo: loggedInUserId }] },
                ];
            }
            if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
                const siteIdObj = new mongoose.Types.ObjectId(siteIdParam);
                const supervisorUserIds = await getSiteSupervisorUserIdsForSite(
                    siteIdObj,
                    companyId
                );
                matchCondition.$and = [
                    ...(matchCondition.$and || []),
                    {
                        $or: [
                            { siteManagementId: siteIdObj },
                            ...(supervisorUserIds.length
                                ? [{ siteSupervisorId: { $in: supervisorUserIds } }]
                                : []),
                        ],
                    },
                ];
            }
        }

        if (userType === UserType.GUARD) {
            matchCondition.guardId = userId;
        }

        if (siteSupervisorIdParam && mongoose.Types.ObjectId.isValid(siteSupervisorIdParam)) {
            const supervisorObjectId = new mongoose.Types.ObjectId(siteSupervisorIdParam);
            matchCondition.$and = [
                ...(matchCondition.$and || []),
                {
                    $or: [
                        { siteSupervisorId: supervisorObjectId },
                        { createdById: supervisorObjectId },
                    ],
                },
            ];
        }

        if (guardIdParam && mongoose.Types.ObjectId.isValid(guardIdParam)) {
            matchCondition.guardId = new mongoose.Types.ObjectId(guardIdParam);
        }

        if (fromDate && toDate) {
            const queryStartDate = new Date(fromDate);
            const queryEndDate = new Date(toDate);
            queryStartDate.setHours(0, 0, 0, 0);
            queryEndDate.setHours(23, 59, 59, 999);
            matchCondition.createdAt = { $gte: queryStartDate, $lte: queryEndDate };
        } else if (fromDate) {
            const queryStartDate = new Date(fromDate);
            queryStartDate.setHours(0, 0, 0, 0);
            matchCondition.createdAt = { $gte: queryStartDate };
        } else if (toDate) {
            const queryEndDate = new Date(toDate);
            queryEndDate.setHours(23, 59, 59, 999);
            matchCondition.createdAt = { $lte: queryEndDate };
        }

        if (search) {
            matchCondition.$or = [
                { subject: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
            ];
        }

        const reports = await IncidentReport.find(matchCondition)
            .populate({
                path: "siteManagementId",
                select: "name email companyName userType",
            })
            .populate({
                path: "siteSupervisorId",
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
            .populate({
                path: "incidentTypeId",
                select: "title",
            })
            .sort({ createdAt: -1 })
            .lean() as any;

        const exportReports = await attachIncidentAssignmentDetails(reports);

        if (!exportReports || exportReports.length === 0) {
            return throwError("incident.no_reports_found_to_export", StatusCodes.BAD_REQUEST);
        }

        const lng = resolveExportLanguage(req);
        const fixedT = getExportT(req, lng);
        const t = (key: string, options?: Record<string, unknown>): string =>
            String(fixedT(key, options as any));

        const getStatusLabel = (status: string) => {
            if (status === "pending") return t("incident.export.status_pending");
            if (status === "open") return t("incident.export.status_open");
            if (status === "underInvestigation") return t("incident.export.status_under_investigation");
            if (status === "close") return t("incident.export.status_close");
            return t("incident.export.status_unknown");
        };

        const getStatusClass = (status: string) => {
            if (status === "pending") return "badge-secondary";
            if (status === "open") return "badge-info";
            if (status === "underInvestigation") return "badge-warning";
            if (status === "close") return "badge-success";
            return "badge-secondary";
        };

        const formattedDateRange =
            fromDate && toDate
                ? t("incident.export.date_range_from_till", {
                    from: localizeDigitString(moment(fromDate).locale(lng).format("YYYY-MM-DD"), lng),
                    to: localizeDigitString(moment(toDate).locale(lng).format("YYYY-MM-DD"), lng),
                })
                : t("incident.export.all_time");

        const generatedAtStr = formatLocalizedDateTime(new Date(), companyTimezone, lng);

        const company = await User.findById(companyId).lean();
        let companyName = company?.name || "Company System";

        if (siteIdParam) {
            const site = await User.findById(siteIdParam).lean();
            if (site) companyName = site.name;
        } else if (
            userType === UserType.SITE_MANAGEMENT ||
            userType === UserType.SITE_SUPERVISOR
        ) {
            const site = await User.findById(userId).lean();
            if (site) companyName = site.name;
        }

        const reportTitle = isSiteSideCreatedByType(reportType)
            ? (reportType === UserType.SITE_SUPERVISOR
                ? (() => {
                    const val = t("incident.export.site_supervisor_report_title");
                    return val && val !== "incident.export.site_supervisor_report_title"
                        ? val
                        : (lng === "ar" ? "تقرير حادث مشرف الموقع" : lng === "hi" ? "साइट सुपरवाइज़र घटना रिपोर्ट" : lng === "ur" ? "سائٹ سپروائزر واقعات کی رپورٹ" : "Site Supervisor Incident Report");
                })()
                : (() => {
                    const val = t("incident.export.site_management_report_title");
                    return val && val !== "incident.export.site_management_report_title"
                        ? val
                        : (lng === "ar" ? "تقرير حادث إدارة الموقع" : lng === "hi" ? "साइट प्रबंधन घटना रिपोर्ट" : lng === "ur" ? "سائٹ مینجمنٹ واقعات کی رپورٹ" : "Site Management Incident Report");
                })())
            : t("incident.export.guard_report_title");

        const siteColLabel =
            reportType === UserType.SITE_SUPERVISOR
                ? (() => {
                    const val = t("incident.export.site_supervisor");
                    return val && val !== "incident.export.site_supervisor"
                        ? val
                        : (lng === "ar" ? "مشرف الموقع" : lng === "hi" ? "साइट सुपरवाइज़र" : lng === "ur" ? "سائٹ سپروائزر" : "Site Supervisor");
                })()
                : (() => {
                    const val = t("incident.export.site_management");
                    if (val && val !== "incident.export.site_management" && val !== "Site Name" && val !== "اسم الموقع" && val !== "साइट का नाम" && val !== "سائٹ کا نام") {
                        return val;
                    }
                    const siteNameVal = t("incident.export.site_name");
                    if (siteNameVal && siteNameVal !== "incident.export.site_name" && siteNameVal !== "Site Name" && siteNameVal !== "اسم الموقع" && siteNameVal !== "साइट का नाम" && siteNameVal !== "سائٹ کا نام") {
                        return siteNameVal;
                    }
                    return lng === "ar" ? "إدارة الموقع" : lng === "hi" ? "साइट प्रबंधन" : lng === "ur" ? "سائٹ مینجمنٹ" : "Site Management";
                })();

        const labels = {
            reportTitle,
            dateFilter: t("incident.export.date_range"),
            generatedOn: t("incident.export.report_generated_on"),
            subject: t("incident.export.subject"),
            description: t("incident.export.description"),
            incidentType: t("incident.export.incident_type"),
            creatorType: t("incident.export.creator_type"),
            guardName: t("incident.export.guard_name"),
            siteName: siteColLabel,
            createdAt: t("incident.export.created_at"),
            assignedTo: t("incident.export.assigned_to"),
            siteStatus: t("incident.export.site_status"),
            companyStatus: t("incident.export.company_status"),
            noReports: t("incident.export.no_reports"),
        };

        const totalText = t("incident.export.total_reports", { count: localizeDigitString(String(exportReports.length), lng) });

        const isSiteReport = isSiteSideCreatedByType(reportType);
        const isSiteDownloader =
            userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

        const showGuardNameCol = !isSiteReport;
        const showSiteNameCol = !isSiteDownloader;
        const showSiteStatusCol = !isSiteReport;

        if (exportTypeNum === ExportFormat.EXCEL) {
            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet(reportTitle);

            sheet.addRow([]);

            const companyRow = sheet.addRow([]);
            companyRow.getCell(3).value = companyName;
            companyRow.getCell(3).font = { bold: true, size: 12 };

            const subtitleRow = sheet.addRow([]);
            subtitleRow.getCell(3).value = `${reportTitle} ${formattedDateRange} - ${labels.generatedOn} ${generatedAtStr}`;
            subtitleRow.getCell(3).font = { size: 10 };

            let totalCols = 7;
            if (showGuardNameCol) totalCols++;
            if (showSiteNameCol) totalCols++;
            if (showSiteStatusCol) totalCols++;

            subtitleRow.getCell(totalCols).value = totalText;
            subtitleRow.getCell(totalCols).font = { bold: true, size: 10 };
            subtitleRow.getCell(totalCols).alignment = { horizontal: "right" };

            sheet.addRow([]);
            sheet.addRow([]);

            const headers = [
                "#",
                labels.subject,
                labels.incidentType,
                labels.description,
            ];
            if (showGuardNameCol) {
                headers.push(labels.guardName);
            }
            if (showSiteNameCol) {
                headers.push(labels.siteName);
            }
            headers.push(labels.assignedTo);
            headers.push(labels.createdAt);
            if (showSiteStatusCol) {
                headers.push(labels.siteStatus);
            }
            headers.push(labels.companyStatus);

            const headerRow = sheet.addRow(headers);
            headerRow.font = { bold: true, size: 10 };
            headerRow.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
            headerRow.eachCell((cell: any) => {
                cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: "FFF3F4F6" },
                };
            });

            // Set column widths dynamically
            let colIdx = 1;
            sheet.getColumn(colIdx++).width = 6;   // #
            sheet.getColumn(colIdx++).width = 25;  // Subject
            sheet.getColumn(colIdx++).width = 18;  // Incident Type
            sheet.getColumn(colIdx++).width = 35;  // Description
            if (showGuardNameCol) {
                sheet.getColumn(colIdx++).width = 20;  // Guard Name
            }
            if (showSiteNameCol) {
                sheet.getColumn(colIdx++).width = 20;  // Site Name
            }
            sheet.getColumn(colIdx++).width = 28;  // Assigned To
            sheet.getColumn(colIdx++).width = 20;  // Created At
            if (showSiteStatusCol) {
                sheet.getColumn(colIdx++).width = 15;  // Site Status
            }
            sheet.getColumn(colIdx++).width = 15;  // Company Status

            sheet.columns.forEach((column: any) => {
                column.alignment = { wrapText: true, vertical: "top" };
            });

            companyRow.getCell(3).alignment = { wrapText: false };
            subtitleRow.getCell(3).alignment = { wrapText: false };

            let rowIdx = 1;
            for (const r of exportReports) {
                const createdAtFormatted = formatLocalizedDateTime(r.createdAt, companyTimezone, lng);
                const isGuardReport = r.createdByType === UserType.GUARD;

                const rowData = [
                    localizeDigitString(String(rowIdx++), lng),
                    r.subject || "-",
                    resolveLocalizedTitle((r.incidentTypeId as any)?.title, lng) || "-",
                    r.description || "-",
                ];
                if (showGuardNameCol) {
                    rowData.push((r.guardId as any)?.name || "-");
                }
                if (showSiteNameCol) {
                    rowData.push(
                        reportType === UserType.SITE_SUPERVISOR
                            ? (r.siteSupervisorId as any)?.name ||
                                  (r.siteManagementId as any)?.name ||
                                  (r.siteId as any)?.name ||
                                  "-"
                            : (r.siteManagementId as any)?.name ||
                                  (r.siteId as any)?.name ||
                                  "-"
                    );
                }
                rowData.push(formatIncidentAssignedToLabel(r));
                rowData.push(createdAtFormatted);
                if (showSiteStatusCol) {
                    rowData.push(isGuardReport ? getStatusLabel(r.siteStatus || "pending") : "-");
                }
                rowData.push(getStatusLabel(r.status || "pending"));

                sheet.addRow(rowData);
            }

            const buffer = await workbook.xlsx.writeBuffer();
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="incident-report-${exportFileTimestamp()}.xlsx"`
            );
            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );
            return res.status(StatusCodes.OK).send(buffer);
        } else {
            // PDF Export
            const transformedReports = exportReports.map((r: any, idx: number) => {
                const isGuardReport = r.createdByType === UserType.GUARD;
                return {
                    rowNumber: localizeDigitString(String(idx + 1), lng),
                    subject: r.subject || "-",
                    incidentType: resolveLocalizedTitle((r.incidentTypeId as any)?.title, lng) || "-",
                    description: r.description || "-",
                    guardName: (r.guardId as any)?.name || "-",
                    siteName:
                        reportType === UserType.SITE_SUPERVISOR
                            ? (r.siteSupervisorId as any)?.name ||
                              (r.siteManagementId as any)?.name ||
                              (r.siteId as any)?.name ||
                              "-"
                            : (r.siteManagementId as any)?.name ||
                              (r.siteId as any)?.name ||
                              "-",
                    createdAt: formatLocalizedDateTime(r.createdAt, companyTimezone, lng),
                    assignedTo: formatIncidentAssignedToLabel(r),
                    showSiteStatus: isGuardReport,
                    siteStatus: getStatusLabel(r.siteStatus || "pending"),
                    siteStatusClass: getStatusClass(r.siteStatus || "pending"),
                    companyStatus: getStatusLabel(r.status || "pending"),
                    companyStatusClass: getStatusClass(r.status || "pending")
                };
            });

            const html = await ejs.renderFile(
                require("path").join(__dirname, "../../views/incidentReport.ejs"),
                {
                    reports: transformedReports,
                    companyName,
                    dateFilter: formattedDateRange,
                    generatedAt: generatedAtStr,
                    labels,
                    totalText,
                    isRtl: isRtlLanguage(lng),
                    showGuardNameCol,
                    showSiteNameCol,
                    showSiteStatusCol,
                }
            );

            const browser = await launchPuppeteerBrowser();
            const pdfPage = await browser.newPage();
            await pdfPage.setContent(html, { waitUntil: "domcontentloaded" });
            const pdfBuffer = await pdfPage.pdf({
                format: "A4",
                landscape: true,
                printBackground: true,
            });
            await browser.close();

            res.setHeader(
                "Content-Disposition",
                `attachment; filename="incident-report-${exportFileTimestamp()}.pdf"`
            );
            res.setHeader("Content-Type", "application/pdf");
            return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
        }
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const assignIncidentReport = async (req: Request, res: Response) => {
    try {
        const { incidentReportId, assignToUserIds, assignmentNotes, roleCode, assignToRoleId } = req.body;
        const { _id: userId } = req.user as UserPayload;

        const requestedUserIds: string[] = Array.isArray(assignToUserIds)
            ? assignToUserIds.filter((id: unknown) => typeof id === "string" && id.trim())
            : [];

        if (!incidentReportId || !mongoose.Types.ObjectId.isValid(incidentReportId)) {
            return await prepareErrorResponse(req, res, "incident.Invalid_incident_report_id", StatusCodes.BAD_REQUEST);
        }

        const invalidId = requestedUserIds.find((id) => !mongoose.Types.ObjectId.isValid(id));
        if (invalidId) {
            return await prepareErrorResponse(req, res, "incident.Invalid_incident_report_id", StatusCodes.BAD_REQUEST);
        }

        const { incident, companyId } = await findCompanyIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(req, res, "incident.Incident_not_found", StatusCodes.NOT_FOUND);
        }

        if (isIncidentClosedByCompany(incident)) {
            return await prepareErrorResponse(req, res, "incident.Incident_closed_by_company", StatusCodes.BAD_REQUEST);
        }

        const companyObjectId = new mongoose.Types.ObjectId(companyId.toString());
        const assignType =
            Number(req.body.assignType) === IncidentAssignType.SITE_MANAGEMENT
                ? IncidentAssignType.SITE_MANAGEMENT
                : IncidentAssignType.ROLE;
        let resolvedRoleId: mongoose.Types.ObjectId | null = null;
        let assignToUsers: { _id: mongoose.Types.ObjectId; name?: string }[] = [];

        if (assignType === IncidentAssignType.SITE_MANAGEMENT) {
            // Site Management–created reports cannot be assigned back to Site Management.
            if (Number(incident.createdByType) === UserType.SITE_MANAGEMENT) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incident.Cannot_assign_site_management_to_itself",
                    StatusCodes.BAD_REQUEST
                );
            }

            const bodySiteId =
                typeof req.body.assignToSiteManagementId === "string"
                    ? req.body.assignToSiteManagementId.trim()
                    : "";
            const incidentSiteId = incident.siteManagementId
                ? String(incident.siteManagementId)
                : "";

            if (bodySiteId && !mongoose.Types.ObjectId.isValid(bodySiteId)) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incident.Site_management_required",
                    StatusCodes.BAD_REQUEST
                );
            }
            if (incidentSiteId && bodySiteId && bodySiteId !== incidentSiteId) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incident.Site_management_not_found",
                    StatusCodes.BAD_REQUEST
                );
            }

            const targetSiteId = incidentSiteId || bodySiteId;
            if (!targetSiteId) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incident.Site_management_required",
                    StatusCodes.BAD_REQUEST
                );
            }

            const siteUser = await User.findOne({
                _id: new mongoose.Types.ObjectId(targetSiteId),
                companyId: companyObjectId,
                userType: UserType.SITE_MANAGEMENT,
                isDeleted: 0,
                isActive: 1,
            }).select("_id name");

            if (!siteUser) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "incident.Site_management_not_found",
                    StatusCodes.NOT_FOUND
                );
            }

            if (!incident.siteManagementId) {
                incident.siteManagementId = siteUser._id as any;
            }
            assignToUsers = [siteUser as { _id: mongoose.Types.ObjectId; name?: string }];
        } else if (assignToRoleId && mongoose.Types.ObjectId.isValid(assignToRoleId)) {
            const role = await Role.findOne({
                _id: assignToRoleId,
                userId: companyObjectId,
                isDeleted: 0,
                status: 1,
            }).select("_id");
            if (!role) {
                return await prepareErrorResponse(req, res, "incident.Invalid_assigned_role", StatusCodes.BAD_REQUEST);
            }
            resolvedRoleId = role._id as mongoose.Types.ObjectId;
        } else if (typeof roleCode === "string" && roleCode.trim()) {
            const role = await Role.findOne({
                roleName: roleCode.trim(),
                userId: companyObjectId,
                isDeleted: 0,
                status: 1,
            }).select("_id");
            resolvedRoleId = role?._id ? (role._id as mongoose.Types.ObjectId) : null;
        }

        if (assignType === IncidentAssignType.ROLE) {
            const userQuery: Record<string, unknown> = {
                companyId: companyObjectId,
                isDeleted: 0,
                isActive: 1,
                userType: UserType.COMPANY_ROLE,
            };
            if (requestedUserIds.length > 0) {
                userQuery._id = { $in: requestedUserIds.map((id) => new mongoose.Types.ObjectId(id)) };
            } else if (resolvedRoleId) {
                userQuery.roleId = resolvedRoleId;
            } else {
                return await prepareErrorResponse(req, res, "incident.Assign_to_role_required", StatusCodes.BAD_REQUEST);
            }
            if (resolvedRoleId && requestedUserIds.length > 0) {
                userQuery.roleId = resolvedRoleId;
            }

            const roleUsers = await User.find(userQuery).select("_id name userType");

            if (requestedUserIds.length > 0 && roleUsers.length !== requestedUserIds.length) {
                return await prepareErrorResponse(req, res, "user.User_not_found", StatusCodes.NOT_FOUND);
            }
            if (roleUsers.length === 0) {
                return await prepareErrorResponse(req, res, "incident.No_users_for_role", StatusCodes.BAD_REQUEST);
            }
            assignToUsers = roleUsers;
        }

        const assignedByUser = await User.findById(userId).select("_id name userType");

        const previousAssigneeIds = Array.isArray(incident.assignedTo) ? incident.assignedTo : [];
        const isReassignment = previousAssigneeIds.length > 0;
        const action = isReassignment ? IncidentAssignmentAction.REASSIGNED : IncidentAssignmentAction.ASSIGNED;

        incident.assignedTo = assignToUsers.map((u) => u._id) as any;
        incident.assignedToRoleId = (assignType === IncidentAssignType.SITE_MANAGEMENT
            ? null
            : resolvedRoleId) as any;
        incident.assignType = assignType;
        incident.incidentLastReminderAt = null;
        await incident.save();

        // Build previousAssignee list for history
        const previousAssigneeUsers = isReassignment
            ? await User.find({ _id: { $in: previousAssigneeIds } }).select("_id name userType").lean()
            : [];

        // Save one history entry listing all assignees
        const historyEntry = {
            assignedBy: {
                user: assignedByUser ? assignedByUser._id : new mongoose.Types.ObjectId(userId.toString()),
            },
            assignedTo: assignToUsers.map((u) => ({
                user: u._id,
            })),
            assignedToRoleId: assignType === IncidentAssignType.SITE_MANAGEMENT ? null : resolvedRoleId,
            previousAssignee: previousAssigneeUsers.map((u: any) => ({
                user: u._id,
            })),
            assignmentNotes: assignmentNotes ? assignmentNotes.trim() : null,
            action,
            createdAt: new Date(),
        };

        await IncidentAssignmentHistory.findOneAndUpdate(
            { incidentReportId: new mongoose.Types.ObjectId(incidentReportId) },
            { $push: { history: historyEntry } },
            { upsert: true, new: true }
        );

        // Send notification to each assigned user
        for (const assignToUser of assignToUsers) {
            await sendNotification({
                senderId: userId.toString(),
                recipientId: assignToUser._id.toString(),
                notificationType: NotificationType.INCIDENT_REPORT_ASSIGNED,
                message: incident.subject,
                incidentReportId: incident._id.toString(),
                siteManagementId: incident.siteManagementId
                    ? incident.siteManagementId.toString()
                    : null,
                siteSupervisorId: incident.siteSupervisorId
                    ? incident.siteSupervisorId.toString()
                    : null,
            });
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, isReassignment ? "incident.Incident_reassigned_successfully" : "incident.Incident_assigned_successfully", incident);
    } catch (error: any) {
        console.error("error in assign incident report", error);
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
};

export const getIncidentAssignmentHistory = async (req: Request, res: Response) => {
    try {
        const incidentReportId = (req.query.incidentReportId as string) || req.body.incidentReportId;

        if (!incidentReportId || !mongoose.Types.ObjectId.isValid(incidentReportId)) {
            return await prepareErrorResponse(req, res, "incident.Invalid_incident_report_id", StatusCodes.BAD_REQUEST);
        }

        const { incident } = await findCompanyIncidentReport(req, incidentReportId);

        if (!incident) {
            return await prepareErrorResponse(req, res, "incident.Incident_not_found", StatusCodes.NOT_FOUND);
        }

        const historyDoc = await IncidentAssignmentHistory.findOne({
            incidentReportId: new mongoose.Types.ObjectId(incidentReportId),
        });

        if (!historyDoc) {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "incident.Incident_assignment_history_fetched_successfully", []);
        }

        // Collect all unique user IDs from all history entries in one pass
        const allUserIdSet = new Set<string>();
        for (const entry of historyDoc.history as any[]) {
            if (entry.assignedBy?.user) allUserIdSet.add(entry.assignedBy.user.toString());
            for (const a of entry.assignedTo || []) if (a.user) allUserIdSet.add(a.user.toString());
            for (const p of entry.previousAssignee || []) if (p.user) allUserIdSet.add(p.user.toString());
        }

        const userDocs = await User.find({ _id: { $in: [...allUserIdSet] } })
            .select("_id name userType roleId")
            .lean();

        const userMap = new Map(
            userDocs.map((u: any) => [
                u._id.toString(),
                { name: u.name, userType: u.userType, roleId: u.roleId ? u.roleId.toString() : "" },
            ])
        );

        const roleIdSet = new Set<string>();
        for (const entry of historyDoc.history as any[]) {
            if (entry.assignedToRoleId) roleIdSet.add(entry.assignedToRoleId.toString());
            for (const assignee of entry.assignedTo || []) {
                const roleId = assignee.user ? userMap.get(assignee.user.toString())?.roleId : "";
                if (roleId) roleIdSet.add(roleId);
            }
        }

        const roleDocs = roleIdSet.size
            ? await Role.find({ _id: { $in: [...roleIdSet] }, isDeleted: 0 }).select("roleName").lean()
            : [];
        const roleNameById = new Map(roleDocs.map((role) => [role._id.toString(), role.roleName]));

        const enrichedHistory = (historyDoc.history as any[]).map((entry) => {
            const assignedTo = (entry.assignedTo || []).map((a: any) => ({
                user: a.user,
                ...(a.user ? userMap.get(a.user.toString()) : {}),
            }));
            const assigneeRoleIds = [
                ...new Set(assignedTo.map((user: any) => user.roleId).filter(Boolean)),
            ];
            const roleId = entry.assignedToRoleId
                ? entry.assignedToRoleId.toString()
                : assigneeRoleIds.length === 1
                  ? assigneeRoleIds[0]
                  : "";

            return {
                ...entry.toObject(),
                assignedToRoleName: roleId ? roleNameById.get(roleId) || "" : "",
                assignedBy: entry.assignedBy?.user
                    ? { user: entry.assignedBy.user, ...userMap.get(entry.assignedBy.user.toString()) }
                    : { user: null },
                assignedTo,
                previousAssignee: (entry.previousAssignee || []).map((p: any) => ({
                    user: p.user,
                    ...(p.user ? userMap.get(p.user.toString()) : {}),
                })),
            };
        });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "incident.Incident_assignment_history_fetched_successfully", enrichedHistory);
    } catch (error: any) {
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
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
    exportIncidentReports,
    assignIncidentReport,
    getIncidentAssignmentHistory,
    getIncidentReportDetails,
};
