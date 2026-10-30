import { Request, response, Response } from "express";
import { StatusCodes } from "http-status-codes";
import {
    ProfileUpdateRequest,
    ProfileUpdateRequestDoc,
    FieldChange,
} from "../../models/profileUpdateRequestModel";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { Scheduling } from "../../models/schedulingModel";
import { UserType, ProfileUpdateStatus, NotificationType } from "../../utils/enum";
import { throwError } from "../../utils/handler/errorHandler";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { getCompanyId, getCompanyAttendanceTimezone, findSupervisorsByCompany } from "../../utils/helper/userHelper";
import {
    getSiteSupervisorAssignedSiteIds,
    getSiteSupervisorUserIdsForSite,
} from "../../utils/helper/siteSupervisorHelper";
import { isPermission } from "../../middlewares/userPermission";
import {
    normalizeCompanyLocalDayEndToStoredInstant,
    normalizeJoinDateToStoredInstant,
} from "../../utils/helper/attendanceDateHelper";
import { sendNotification } from "../notification/notificationController";
import mongoose, { Types } from "mongoose";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import faceRecognitionService from "../../services/faceRecognitionService";
import countriesController from "../common/countriesController";

const ALLOWED_FIELDS = [
    "name", "email", "mobile", "profileImage",
    "gender", "dateOfBirth", "height", "weight", "nationalityId",
    "civilId", "civilIdExpiryDate", "passportNumber", "passportExpiryDate",
    "drivingLicence", "drivingLicenceExpiryDate", "presentAddress", "qualification", "experience",
    "presentAddressCountryId", "presentAddressStateId", "presentAddressCityId",
    "permanentAddress", "permanentAddressCountryId", "permanentAddressStateId", "permanentAddressCityId",
] as const;

type AllowedField = (typeof ALLOWED_FIELDS)[number];


const isPrimitiveEqual = (v1: any, v2: any) => {
    const val1 = v1 === null || v1 === undefined ? "" : String(v1).trim();
    const val2 = v2 === null || v2 === undefined ? "" : String(v2).trim();
    return val1 === val2;
};

const isDateEqual = (d1: any, d2: any) => {
    if (!d1 && !d2) return true;
    if (!d1 || !d2) return false;
    const time1 = new Date(d1).getTime();
    const time2 = new Date(d2).getTime();
    return time1 === time2;
};

const isAddressEqual = (addr1: any, addr2: any) => {
    if (!addr1 && !addr2) return true;
    if (!addr1 || !addr2) return false;
    const keys = ["fullAddress", "country", "state", "city"];
    for (const key of keys) {
        const val1 = addr1[key] === null || addr1[key] === undefined ? "" : String(addr1[key]).trim();
        const val2 = addr2[key] === null || addr2[key] === undefined ? "" : String(addr2[key]).trim();
        if (val1 !== val2) {
            return false;
        }
    }
    return true;
};

// Converts mongoose address object into normal object.
const getRawAddress = (addr: any) => {
    if (!addr) return {};
    if (typeof addr.toObject === "function") {
        return addr.toObject();
    }
    return addr;
};

//it would return requested value from the field object (Requested Value)
const getFieldRequestedValue = (field: any): any => {
    if (field !== null && field !== undefined) {
        const rawField = typeof field.toObject === "function" ? field.toObject() : field;
        if (typeof rawField === "object" && !(rawField instanceof Date) && !Array.isArray(rawField)) {
            if ("requestedValue" in rawField) {
                return rawField.requestedValue;
            }
            return undefined;
        }
    }
    return field;
};

//it would return current value from the field object (Current Value)
const getFieldCurrentValue = (field: any): any => {
    if (field !== null && field !== undefined) {
        const rawField = typeof field.toObject === "function" ? field.toObject() : field;
        if (typeof rawField === "object" && "currentValue" in rawField) {
            return rawField.currentValue;
        }
    }
    return undefined;
};


const getProfileCurrentValue = (
    key: AllowedField | "nationality",
    guardUser: any,
    guardProfile: any,
    previousNationalityName?: string | null
): any => {
    if (["name", "email", "mobile", "profileImage"].includes(key)) {
        return guardUser[key];
    }
    if (key === "permanentAddress") {
        return getRawAddress(guardUser.address);
    }
    if (["permanentAddressCountryId", "permanentAddressStateId", "permanentAddressCityId"].includes(key)) {
        const mapKeys: Record<string, string> = {
            permanentAddressCountryId: "countryId",
            permanentAddressStateId: "stateId",
            permanentAddressCityId: "cityId",
        };
        return guardUser[mapKeys[key]];
    }
    if (key === "presentAddress") {
        return getRawAddress(guardProfile.presentAddress);
    }
    if (key === "nationalityId") {
        const val = guardProfile.nationality;
        return val && mongoose.Types.ObjectId.isValid(String(val)) ? val : null;
    }
    if (key === "nationality") {
        if (previousNationalityName) return previousNationalityName;
        const val = guardProfile.nationality;
        return val && !mongoose.Types.ObjectId.isValid(String(val)) ? String(val) : null;
    }
    return guardProfile[key];
};

//it was giving current and requested value in a formated way
const buildAddressFieldChange = (
    currentAddr: any,
    requestedAddr: any,
    existingField?: FieldChange<any>
): FieldChange<any> => {
    const existingRequested = existingField ? getFieldRequestedValue(existingField) : {};
    const rawCurrent = getRawAddress(currentAddr);
    // If the guard has no existing address, store null instead of {}
    // Mongoose cannot cast an empty {} into its nested subdocument schema
    const existingCurrent = existingField ? getFieldCurrentValue(existingField) : undefined;
    const currentValue = existingCurrent !== null && existingCurrent !== undefined
        ? existingCurrent
        : (Object.keys(rawCurrent).length > 0 ? rawCurrent : null);
    const requestedValue = {
        ...getRawAddress(existingRequested),
        ...getRawAddress(requestedAddr),
    };
    return { currentValue, requestedValue };
};

const buildStoredFieldChange = (
    key: AllowedField | "nationality",
    requestedVal: any,
    guardUser: any,
    guardProfile: any,
    existingField?: FieldChange<any>,
    previousNationalityName?: string | null
): FieldChange<any> => {
    if (key === "presentAddress" || key === "permanentAddress") {
        const currentAddr = key === "presentAddress"
            ? guardProfile.presentAddress
            : guardUser.address;
        return buildAddressFieldChange(currentAddr, requestedVal, existingField);
    }

    const existingCurrent = existingField ? getFieldCurrentValue(existingField) : undefined;
    return {
        currentValue: existingCurrent !== null && existingCurrent !== undefined
            ? existingCurrent
            : getProfileCurrentValue(key, guardUser, guardProfile, previousNationalityName) ?? null,
        requestedValue: requestedVal,
    };
};

const fieldsAreEqual = (key: string, val1: any, val2: any): boolean => {
    if (["dateOfBirth", "civilIdExpiryDate", "passportExpiryDate", "drivingLicenceExpiryDate"].includes(key)) {
        return isDateEqual(val1, val2);
    }
    if (["presentAddress", "permanentAddress"].includes(key)) {
        return isAddressEqual(val1, val2);
    }
    return isPrimitiveEqual(val1, val2);
};

export const createProfileUpdateRequest = async (req: Request, res: Response) => {
    const { _id: userId, userType } = req.user as UserPayload;
    console.log("req.body", req.body);
    if (userType !== UserType.GUARD) {
        return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    const lockKey = `lock:profile-update:create:${userId}`;
    const lock = await acquireLock(lockKey);
    if (!lock) {
        return throwError("guard.profile_update_already_pending", StatusCodes.CONFLICT);
    }

    try {
        const updateFields: Record<string, any> = {};
        for (const field of ALLOWED_FIELDS) {
            if (req.body[field] !== undefined) {
                updateFields[field] = req.body[field];
            }
        }

        if (updateFields.nationalityId) {
            const country = await countriesController.getCountryById(updateFields.nationalityId);
            updateFields.nationality = country.nationality;
        }

        const existingRequest = await ProfileUpdateRequest.findOne({
            guardId: userId,
            status: ProfileUpdateStatus.PENDING,
        });

        const isUpdating = !!existingRequest;

        if (existingRequest) {
            // Allow edits while still awaiting site (PENDING) or already escalated to company
            const editableSiteStatuses = [
                ProfileUpdateStatus.PENDING,
                ProfileUpdateStatus.ESCALATED,
            ];
            if (!editableSiteStatuses.includes(existingRequest.siteStatus)) {
                return throwError("guard.profile_update_already_pending", StatusCodes.BAD_REQUEST);
            }
        }

        const guardUser = await User.findById(userId);
        if (!guardUser || guardUser.isDeleted === 1) {
            return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }
        if (guardUser.isActive !== 1) {
            return throwError("user.inactive_account", StatusCodes.UNAUTHORIZED);
        }
        const companyId = guardUser.companyId;

        if (updateFields.profileImage && updateFields.profileImage !== guardUser.profileImage) {
            await faceRecognitionService.validateReferenceFaceImage(updateFields.profileImage);
        }

        const guardProfile = await Guard.findOne({ user: userId });
        if (!guardProfile) {
            return throwError("guard.guard_profile_not_found", StatusCodes.NOT_FOUND);
        }

        let previousNationalityName: string | null = null;
        if (guardProfile.nationality) {
            try {
                if (mongoose.Types.ObjectId.isValid(String(guardProfile.nationality))) {
                    const prevCountry = await countriesController.getCountryById(String(guardProfile.nationality));
                    previousNationalityName = prevCountry?.nationality || null;
                } else {
                    previousNationalityName = String(guardProfile.nationality);
                }
            } catch (err) {
                console.error("Error fetching previous country:", err);
            }
        }

        let siteManagementId = null;
        const now = new Date();
        const activeSchedule = await Scheduling.findOne({
            assigneeId: userId,
            fromDate: { $lte: now },
            toDate: { $gte: now },
            isCancel: 1,
            isDeleted: 0,
        });

        if (activeSchedule) {
            siteManagementId = activeSchedule.siteManagementId;
        } else {
            const lastSchedule = await Scheduling.findOne({
                assigneeId: userId,
                toDate: { $lt: now },
                isCancel: 1,
                isDeleted: 0,
            }).sort({ toDate: -1 });

            if (lastSchedule) {
                siteManagementId = lastSchedule.siteManagementId;
            } else {
                siteManagementId = guardProfile.siteManagementId;
            }
        }

        if (!siteManagementId) {
            return throwError("guard.default_site_required", StatusCodes.BAD_REQUEST);
        }

        // Resolve supervisors at notify time only — not stored on the request.
        const siteSupervisorIds = await getSiteSupervisorUserIdsForSite(
            siteManagementId,
            companyId
        );

        //it will update the fields for existing records
        const finalRequestedFields: Record<string, any> = {};
        for (const field of ALLOWED_FIELDS) {
            if (updateFields[field] !== undefined) {
                if (field === "presentAddress" || field === "permanentAddress") {
                    const existingField = isUpdating && (existingRequest as any)[field] && (existingRequest as any)[field].requestedValue !== undefined
                        ? (existingRequest as any)[field]
                        : undefined;
                    const existingRequested = existingField ? getFieldRequestedValue(existingField) : {};
                    finalRequestedFields[field] = {
                        ...getRawAddress(existingRequested),
                        ...getRawAddress(updateFields[field]),
                    };
                } else {
                    finalRequestedFields[field] = updateFields[field];
                }
            } else if (isUpdating && (existingRequest as any)[field] && (existingRequest as any)[field].requestedValue !== undefined) {
                finalRequestedFields[field] = getFieldRequestedValue((existingRequest as any)[field]);
            }
        }

        if (finalRequestedFields.email) {
            const emailExists = await User.findOne({
                email: String(finalRequestedFields.email).toLowerCase(),
                isDeleted: 0,
                _id: { $ne: userId },
            });
            if (emailExists) {
                return throwError("validation.email_already_exist", StatusCodes.BAD_REQUEST);
            }
        }
        if (finalRequestedFields.mobile) {
            const mobileExists = await User.findOne({
                mobile: finalRequestedFields.mobile,
                isDeleted: 0,
                _id: { $ne: userId },
            });
            if (mobileExists) {
                return throwError("validation.mobile_already_exist", StatusCodes.BAD_REQUEST);
            }
        }

        // it was checking that there is any change in the profile fields or pending request value
        let hasChanges = false;
        for (const key of Object.keys(updateFields)) {
            const incomingVal = updateFields[key];
            let compareVal: any;

            if (isUpdating && existingRequest && (existingRequest as any)[key] && (existingRequest as any)[key].requestedValue !== undefined) {
                compareVal = getFieldRequestedValue((existingRequest as any)[key]);
            } else {
                compareVal = getProfileCurrentValue(key as AllowedField, guardUser, guardProfile, previousNationalityName);
            }

            if (!fieldsAreEqual(key, incomingVal, compareVal)) {
                hasChanges = true;
                break;
            }
        }

        if (!hasChanges) {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.profile_update_no_changes");
        }

        //creating data in currentvalue and request value format
        const storedFields: Record<string, FieldChange<any>> = {};
        for (const field of ALLOWED_FIELDS) {
            if (updateFields[field] !== undefined) {
                const existingField = isUpdating && (existingRequest as any)[field] && (existingRequest as any)[field].requestedValue !== undefined
                    ? (existingRequest as any)[field]
                    : undefined;
                storedFields[field] = buildStoredFieldChange(
                    field,
                    updateFields[field],
                    guardUser,
                    guardProfile,
                    existingField,
                    previousNationalityName
                );
            }
        }

        if (updateFields.nationality) {
            const existingNationality = isUpdating && (existingRequest as any).nationality && (existingRequest as any).nationality.requestedValue !== undefined
                ? (existingRequest as any).nationality
                : undefined;
            storedFields.nationality = buildStoredFieldChange(
                "nationality" as AllowedField,
                updateFields.nationality,
                guardUser,
                guardProfile,
                existingNationality,
                previousNationalityName
            );
        }

        // No active site supervisor for this site → escalate immediately so company can act
        const escalateToCompany = siteSupervisorIds.length === 0;

        if (isUpdating && existingRequest) {
            const updateSet: Record<string, any> = { ...storedFields };
            const shouldEscalateNow =
                escalateToCompany &&
                existingRequest.siteStatus === ProfileUpdateStatus.PENDING;

            if (shouldEscalateNow) {
                updateSet.siteStatus = ProfileUpdateStatus.ESCALATED;
                updateSet.escalatedAt = now;
            }

            await ProfileUpdateRequest.updateOne(
                { _id: existingRequest._id },
                { $set: updateSet }
            );

            if (shouldEscalateNow && companyId) {
                await sendNotification({
                    senderId: String(siteManagementId),
                    recipientId: String(companyId),
                    notificationType: NotificationType.PROFILE_UPDATE_ESCALATED,
                    profileRequestId: existingRequest._id,
                    guardId: String(userId),
                    siteManagementId,
                    message: `A profile update request for employee ${guardUser.name || "Employee"} has been escalated to the company (no site supervisor assigned).`,
                });
            }

            return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.profile_update_requested");
        }

        const request = await ProfileUpdateRequest.create({
            guardId: userId,
            companyId,
            siteManagementId,
            ...storedFields,
            siteStatus: escalateToCompany
                ? ProfileUpdateStatus.ESCALATED
                : ProfileUpdateStatus.PENDING,
            companyStatus: ProfileUpdateStatus.PENDING,
            status: ProfileUpdateStatus.PENDING,
            ...(escalateToCompany ? { escalatedAt: now } : {}),
        });

        if (escalateToCompany) {
            await sendNotification({
                senderId: String(siteManagementId),
                recipientId: String(companyId),
                notificationType: NotificationType.PROFILE_UPDATE_ESCALATED,
                profileRequestId: request._id,
                guardId: String(userId),
                siteManagementId,
                message: `A profile update request for employee ${guardUser.name || "Employee"} has been escalated to the company (no site supervisor assigned).`,
            });
        } else {
            const notifyMessage = `Guard ${guardUser.name} has requested a profile update. Please review and approve.`;
            for (const recipientId of [...new Set(siteSupervisorIds.map((id) => String(id)))]) {
                await sendNotification({
                    senderId: userId,
                    recipientId,
                    notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
                    profileRequestId: request._id,
                    message: notifyMessage,
                    siteManagementId,
                    siteSupervisorId: recipientId,
                });
            }
        }

        return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "guard.profile_update_requested");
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

export const getProfileUpdateRequests = async (req: Request, res: Response) => {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const match: any = {};

        if (userType === UserType.GUARD) {
            match.guardId = new Types.ObjectId(userId);
        } else if (userType === UserType.SITE_MANAGEMENT) {
            match.siteManagementId = new Types.ObjectId(userId);
        } else if (userType === UserType.SITE_SUPERVISOR) {
            const companyId = await getCompanyId(req);
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                userId,
                companyId
            );
            match.siteManagementId = { $in: assignedSiteIds };
        } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
            const companyId = await getCompanyId(req);
            match.companyId = new Types.ObjectId(String(companyId));
            match.siteStatus = { $in: [ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED] };
        } else {
            return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
        }

        if (req.query.status) {
            match.status = parseInt(req.query.status as string);
        }
        if (req.query.siteStatus) {
            const siteStatusVal = parseInt(req.query.siteStatus as string);
            if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
                if ([ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED].includes(siteStatusVal)) {
                    match.siteStatus = siteStatusVal;
                } else {
                    match.siteStatus = -1;
                }
            } else {
                match.siteStatus = siteStatusVal;
            }
        }
        if (req.query.companyStatus) {
            match.companyStatus = parseInt(req.query.companyStatus as string);
        }
        const tzCompanyId = await getCompanyId(req);
        if (req.query.siteId || req.query.siteManagementId) {
            const rawSiteId = (req.query.siteManagementId || req.query.siteId) as string;
            if (Types.ObjectId.isValid(rawSiteId)) {
                const filterObjId = new Types.ObjectId(rawSiteId);
                const supervisorUser = await User.findOne({
                    _id: filterObjId,
                    userType: UserType.SITE_SUPERVISOR,
                    isDeleted: 0,
                }).select("_id").lean();

                if (supervisorUser) {
                    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                        supervisorUser._id,
                        tzCompanyId
                    );
                    match.siteManagementId = { $in: assignedSiteIds };
                } else {
                    match.siteManagementId = filterObjId;
                }
            }
        }
        const companyAttendanceTz = await getCompanyAttendanceTimezone(String(tzCompanyId));
        if (req.query.startDate && req.query.endDate) {
            const filterStart = normalizeJoinDateToStoredInstant(req.query.startDate as string, companyAttendanceTz);
            const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(req.query.endDate as string, companyAttendanceTz);
            match.createdAt = {
                $gte: filterStart,
                $lte: filterEnd,
            };
        } else if (req.query.startDate) {
            match.createdAt = {
                $gte: normalizeJoinDateToStoredInstant(req.query.startDate as string, companyAttendanceTz),
            };
        } else if (req.query.endDate) {
            match.createdAt = {
                $lte: normalizeCompanyLocalDayEndToStoredInstant(req.query.endDate as string, companyAttendanceTz),
            };
        }
        if (req.query.search) {
            const searchRegex = new RegExp(String(req.query.search).trim(), "i");
            const matchingUsers = await User.find({
                name: searchRegex,
                isDeleted: 0,
            }).select("_id").lean();
            const userIds = matchingUsers.map((u) => u._id);
            if (userType === UserType.GUARD) {
                if (!userIds.some((id) => id.toString() === userId.toString())) {
                    match.guardId = new Types.ObjectId();
                }
            } else {
                match.guardId = { $in: userIds };
            }
        }

        // Explicit type breaks TS circular inference on mongoose find().populate().lean()
        const list: Array<
            ProfileUpdateRequestDoc & {
                guardId?: { _id?: Types.ObjectId; name?: string } | Types.ObjectId;
                siteManagementId?: { _id?: Types.ObjectId; name?: string } | Types.ObjectId;
                siteActionBy?: { _id?: Types.ObjectId; name?: string; userType?: number } | Types.ObjectId;
                companyApprovedBy?: { _id?: Types.ObjectId; name?: string; userType?: number } | Types.ObjectId;
            }
        > = await ProfileUpdateRequest.find(match)
            .select(
                "-presentAddressCountryId -presentAddressStateId -presentAddressCityId " +
                "-permanentAddressCountryId -permanentAddressStateId -permanentAddressCityId"
            )
            .populate({
                path: "guardId",
                select: "name",
            })
            .populate({
                path: "siteManagementId",
                select: "name",
            })
            .populate({
                path: "siteActionBy",
                select: "name userType",
            })
            .populate({
                path: "companyApprovedBy",
                select: "name userType",
            })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const totalCount = await ProfileUpdateRequest.countDocuments(match);

        return await preparePaginationResponse(StatusCodes.OK, req, res, list, {
            total: totalCount,
            page,
            limit,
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

export const getProfileUpdateRequestById = async (req: Request, res: Response) => {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const { requestId } = req.params as any;

        if (!mongoose.Types.ObjectId.isValid(requestId)) {
            return throwError("common.invalid_request_id", StatusCodes.BAD_REQUEST);
        }

        const request = await ProfileUpdateRequest.findById(requestId)
            .populate({
                path: "guardId",
                select: "name",
            })
            .populate({
                path: "siteManagementId",
                select: "name",
            })
            .populate({
                path: "siteActionBy",
                select: "name userType",
            })
            .populate({
                path: "companyApprovedBy",
                select: "name userType",
            })
            .lean();

        if (!request) {
            return throwError("guard.profile_request_not_found", StatusCodes.NOT_FOUND);
        }

        // Authorization check
        if (userType === UserType.GUARD) {
            const reqGuardId = (request.guardId as any)?._id || request.guardId;
            if (String(reqGuardId) !== String(userId)) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }
        } else if (userType === UserType.SITE_MANAGEMENT) {
            const reqSiteManagementId =
                (request.siteManagementId as any)?._id || request.siteManagementId;
            if (String(reqSiteManagementId) !== String(userId)) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }
        } else if (userType === UserType.SITE_SUPERVISOR) {
            const companyId = await getCompanyId(req);
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                userId,
                companyId
            );
            const reqSiteManagementId =
                (request.siteManagementId as any)?._id || request.siteManagementId;
            const canView = assignedSiteIds.some(
                (id) => String(id) === String(reqSiteManagementId)
            );
            if (!canView) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }
        } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
            const companyId = await getCompanyId(req);
            if (String(request.companyId) !== String(companyId)) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }
            if (![ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED].includes(request.siteStatus)) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }
        } else {
            return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
        }

        return res.status(StatusCodes.OK).json(request);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const actionProfileUpdateRequest = async (req: Request, res: Response) => {
    const { requestId } = req.params as any;

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
        return throwError("common.invalid_request_id", StatusCodes.BAD_REQUEST);
    }

    const lockKey = `lock:profile-update:action:${requestId}`;
    const lock = await acquireLock(lockKey);
    if (!lock) {
        return throwError("guard.profile_request_already_processed", StatusCodes.CONFLICT);
    }

    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const { action, rejectionReason } = req.body;

        if (![UserType.SITE_SUPERVISOR, UserType.COMPANY_ROLE, UserType.COMPANY].includes(userType)) {
            return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
        }

        if (action === ProfileUpdateStatus.REJECTED) {
            const reason = rejectionReason?.trim();
            if (!reason) {
                return throwError("validation.rejection_reason_required", StatusCodes.BAD_REQUEST);
            }
            if (reason.length < 10) {
                return throwError("validation.rejectionReason_too_short", StatusCodes.BAD_REQUEST);
            }
            if (reason.length > 250) {
                return throwError("validation.rejectionReason_too_long", StatusCodes.BAD_REQUEST);
            }
        }

        const request = await ProfileUpdateRequest.findById(requestId);
        if (!request) {
            return throwError("guard.profile_request_not_found", StatusCodes.NOT_FOUND);
        }

        if (request.status !== ProfileUpdateStatus.PENDING) {
            return throwError("guard.profile_request_already_processed", StatusCodes.BAD_REQUEST);
        }

        const companyUser = await User.findOne({ _id: request.companyId, isActive: 1, isDeleted: 0 });
        if (!companyUser) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        const siteUser = await User.findOne({
            _id: request.siteManagementId,
            isActive: 1,
            isDeleted: 0,
        });
        if (!siteUser) {
            return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        }

        const guardUser = await User.findOne({ _id: request.guardId, isActive: 1, isDeleted: 0 });
        if (!guardUser) {
            return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }

        if (String(guardUser.companyId) !== String(request.companyId)) {
            return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
        }

        const requestedEmail = getFieldRequestedValue(request.email);
        const requestedMobile = getFieldRequestedValue(request.mobile);

        if (action === ProfileUpdateStatus.APPROVED) {
            if (requestedEmail) {
                const emailExists = await User.findOne({
                    email: String(requestedEmail).toLowerCase(),
                    isDeleted: 0,
                    _id: { $ne: request.guardId },
                });
                if (emailExists) {
                    return throwError("validation.email_already_exist", StatusCodes.BAD_REQUEST);
                }
            }
            if (requestedMobile) {
                const mobileExists = await User.findOne({
                    mobile: requestedMobile,
                    isDeleted: 0,
                    _id: { $ne: request.guardId },
                });
                if (mobileExists) {
                    return throwError("validation.mobile_already_exist", StatusCodes.BAD_REQUEST);
                }
            }
        }

        const now = new Date();
        const isEscalated = request.siteStatus === ProfileUpdateStatus.ESCALATED;
        // Defer notifications until after save so company list/count refetch sees the new status.
        let notifyAfterSave: (() => Promise<void>) | null = null;

        if (userType === UserType.SITE_SUPERVISOR) {
            const companyId = await getCompanyId(req);
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                userId,
                companyId
            );
            const canAct = assignedSiteIds.some(
                (id) => String(id) === String(request.siteManagementId)
            );
            if (!canAct) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }

            if (isEscalated) {
                return throwError("guard.profile_request_escalated", StatusCodes.BAD_REQUEST);
            }

            if (request.siteStatus !== ProfileUpdateStatus.PENDING) {
                return throwError("guard.profile_request_already_processed", StatusCodes.BAD_REQUEST);
            }

            if (action === ProfileUpdateStatus.APPROVED) {
                request.siteStatus = ProfileUpdateStatus.APPROVED;
                request.siteActionBy = new mongoose.Types.ObjectId(userId) as any;
                request.siteActionedAt = now;

                if (requestedEmail) {
                    await ProfileUpdateRequest.updateMany(
                        {
                            _id: { $ne: request._id },
                            status: ProfileUpdateStatus.PENDING,
                            "email.requestedValue": String(requestedEmail).toLowerCase(),
                        },
                        {
                            $set: {
                                status: ProfileUpdateStatus.REJECTED,
                                siteStatus: ProfileUpdateStatus.REJECTED,
                                companyStatus: ProfileUpdateStatus.REJECTED,
                                rejectionReason: "Email is already taken by another user.",
                            },
                        }
                    );
                }
                if (requestedMobile) {
                    await ProfileUpdateRequest.updateMany(
                        {
                            _id: { $ne: request._id },
                            status: ProfileUpdateStatus.PENDING,
                            "mobile.requestedValue": requestedMobile,
                        },
                        {
                            $set: {
                                status: ProfileUpdateStatus.REJECTED,
                                siteStatus: ProfileUpdateStatus.REJECTED,
                                companyStatus: ProfileUpdateStatus.REJECTED,
                                rejectionReason: "Mobile number is already taken by another user.",
                            },
                        }
                    );
                }

                notifyAfterSave = async () => {
                    await sendNotification({
                        senderId: userId,
                        recipientId: request.companyId,
                        notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
                        profileRequestId: request._id,
                        guardId: request.guardId,
                        siteManagementId: request.siteManagementId,
                        siteSupervisorId:
                          userType === UserType.SITE_SUPERVISOR ? userId : undefined,
                        message: `${guardUser?.name || "Employee"}'s profile update request has been approved by the site supervisor and is pending your approval.`,
                    });

                    const supervisors = await findSupervisorsByCompany(request.companyId.toString());
                    if (supervisors.length > 0) {
                        for (const supervisor of supervisors) {
                            const isUserPermission = await isPermission(
                                supervisor?._id.toString(),
                                UserType.COMPANY_ROLE,
                                { [UserType.COMPANY_ROLE]: ["view_request_profile_list"] }
                            );
                            if (isUserPermission) {
                                await sendNotification({
                                    senderId: userId,
                                    recipientId: supervisor?._id.toString(),
                                    notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
                                    profileRequestId: request._id,
                                    guardId: request.guardId,
                                    siteManagementId: request.siteManagementId,
                                    siteSupervisorId:
                                      userType === UserType.SITE_SUPERVISOR ? userId : undefined,
                                    message: `${guardUser?.name || "Employee"}'s profile update request has been approved by the site supervisor and is pending your approval.`,
                                });
                            }
                        }
                    }
                };
            } else {
                request.siteStatus = ProfileUpdateStatus.REJECTED;
                request.status = ProfileUpdateStatus.REJECTED;
                request.rejectionReason = rejectionReason;
                request.siteActionBy = new mongoose.Types.ObjectId(userId) as any;
                request.siteActionedAt = now;

                notifyAfterSave = async () => {
                    await sendNotification({
                        senderId: userId,
                        recipientId: request.guardId,
                        notificationType: NotificationType.PROFILE_UPDATE_REJECTED,
                        profileRequestId: request._id,
                        siteManagementId: request.siteManagementId,
                        siteSupervisorId:
                          userType === UserType.SITE_SUPERVISOR ? userId : undefined,
                        message: `Your profile update request has been rejected by the site supervisor. Reason: ${rejectionReason}`,
                        rejectionReason,
                    });
                };
            }
        }

        if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
            const companyId = await getCompanyId(req);
            if (String(request.companyId) !== String(companyId)) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }

            const isSiteApproved = request.siteStatus === ProfileUpdateStatus.APPROVED;
            if (!isSiteApproved && !isEscalated) {
                return throwError("guard.profile_request_pending_site_approval", StatusCodes.BAD_REQUEST);
            }

            if (action === ProfileUpdateStatus.APPROVED) {
                request.companyStatus = ProfileUpdateStatus.APPROVED;
                request.companyApprovedBy = new mongoose.Types.ObjectId(userId) as any;
                request.companyActionedAt = now;
                request.status = ProfileUpdateStatus.APPROVED;

                const userUpdate: any = {};
                const requestedName = getFieldRequestedValue(request.name);
                const requestedProfileImage = getFieldRequestedValue(request.profileImage);

                if (requestedName !== null && requestedName !== undefined) userUpdate.name = requestedName;
                if (requestedEmail !== null && requestedEmail !== undefined) userUpdate.email = requestedEmail;
                if (requestedMobile !== null && requestedMobile !== undefined) userUpdate.mobile = requestedMobile;
                if (requestedProfileImage !== null && requestedProfileImage !== undefined) {
                    userUpdate.profileImage = requestedProfileImage;
                }

                const requestedPermanentAddress = getFieldRequestedValue(request.permanentAddress);
                if (requestedPermanentAddress) {
                    const addressVal = getRawAddress(requestedPermanentAddress);
                    userUpdate.address = {
                        ...getRawAddress(guardUser.address),
                        ...Object.keys(addressVal).reduce((acc: any, key) => {
                            const val = (addressVal as any)[key];
                            if (val !== null && val !== undefined) {
                                acc[key] = val;
                            }
                            return acc;
                        }, {}),
                    };
                }

                const requestedPermanentCountryId = getFieldRequestedValue(request.permanentAddressCountryId);
                const requestedPermanentStateId = getFieldRequestedValue(request.permanentAddressStateId);
                const requestedPermanentCityId = getFieldRequestedValue(request.permanentAddressCityId);

                if (requestedPermanentCountryId !== undefined && requestedPermanentCountryId !== null) {
                    userUpdate.countryId = requestedPermanentCountryId;
                }
                if (requestedPermanentStateId !== undefined) {
                    userUpdate.stateId = requestedPermanentStateId;
                }
                if (requestedPermanentCityId !== undefined) {
                    userUpdate.cityId = requestedPermanentCityId;
                }

                if (Object.keys(userUpdate).length > 0) {
                    await User.updateOne({ _id: request.guardId }, { $set: userUpdate });
                }

                const guardUpdate: any = {};
                const guardKeys = [
                    "gender", "dateOfBirth", "height", "weight", "language", "joinDate",
                    "nationalityId", "civilId", "civilIdExpiryDate", "passportNumber", "passportExpiryDate",
                    "drivingLicence", "drivingLicenceExpiryDate", "qualification", "experience",
                    "presentAddressCountryId", "presentAddressStateId", "presentAddressCityId",
                ] as const;

                for (const key of guardKeys) {
                    const val = getFieldRequestedValue((request as any)[key]);
                    if (val !== null && val !== undefined) {
                        if (key === "nationalityId") {
                            guardUpdate.nationality = val;
                        } else {
                            guardUpdate[key] = val;
                        }
                    }
                }

                const requestedPresentAddress = getFieldRequestedValue(request.presentAddress);
                if (requestedPresentAddress) {
                    const guardProfile = await Guard.findOne({ user: request.guardId });
                    if (guardProfile) {
                        const addressVal = getRawAddress(requestedPresentAddress);
                        guardUpdate.presentAddress = {
                            ...getRawAddress(guardProfile.presentAddress),
                            ...Object.keys(addressVal).reduce((acc: any, key) => {
                                const val = (addressVal as any)[key];
                                if (val !== null && val !== undefined) {
                                    acc[key] = val;
                                }
                                return acc;
                            }, {}),
                        };
                    }
                }

                if (Object.keys(guardUpdate).length > 0) {
                    await Guard.updateOne({ user: request.guardId }, { $set: guardUpdate });
                }

                notifyAfterSave = async () => {
                    await sendNotification({
                        senderId: userId,
                        recipientId: request.guardId,
                        notificationType: NotificationType.PROFILE_UPDATE_APPROVED,
                        profileRequestId: request._id,
                        siteManagementId: request.siteManagementId,
                        message: "Your profile update request has been approved and successfully updated.",
                    });
                };
            } else {
                request.companyStatus = ProfileUpdateStatus.REJECTED;
                request.status = ProfileUpdateStatus.REJECTED;
                request.rejectionReason = rejectionReason;
                request.companyApprovedBy = new mongoose.Types.ObjectId(userId) as any;
                request.companyActionedAt = now;

                notifyAfterSave = async () => {
                    await sendNotification({
                        senderId: userId,
                        recipientId: request.guardId,
                        notificationType: NotificationType.PROFILE_UPDATE_REJECTED,
                        profileRequestId: request._id,
                        siteManagementId: request.siteManagementId,
                        message: `Your profile update request has been rejected by the company. Reason: ${rejectionReason}`,
                        rejectionReason,
                    });
                };
            }
        }

        await request.save();
        if (notifyAfterSave) {
            await notifyAfterSave();
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.profile_request_updated");
    } catch (error: any) {
        console.log(error.message);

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
