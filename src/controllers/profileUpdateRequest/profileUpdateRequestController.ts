import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { ProfileUpdateRequest } from "../../models/profileUpdateRequestModel";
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
import { getCompanyId } from "../../utils/helper/userHelper";
import { sendNotification } from "../notification/notificationController";
import mongoose, { Types } from "mongoose";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import faceRecognitionService from "../../services/faceRecognitionService";
import countriesController from "../common/countriesController";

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
    const keys = ["fullAddress", "country", "state", "city", "street", "zipCode", "zipcode"];
    for (const key of keys) {
        const val1 = addr1[key] === null || addr1[key] === undefined ? "" : String(addr1[key]).trim();
        const val2 = addr2[key] === null || addr2[key] === undefined ? "" : String(addr2[key]).trim();
        if (val1 !== val2) {
            if ((key === "zipCode" || key === "zipcode") &&
                (addr1.zipCode || addr1.zipcode) &&
                (addr2.zipCode || addr2.zipcode)) {
                const z1 = String(addr1.zipCode || addr1.zipcode).trim();
                const z2 = String(addr2.zipCode || addr2.zipcode).trim();
                if (z1 === z2) continue;
            }
            return false;
        }
    }
    return true;
};

const getRawAddress = (addr: any) => {
    if (!addr) return {};
    if (typeof addr.toObject === "function") {
        return addr.toObject();
    }
    return addr;
};

export const createProfileUpdateRequest = async (req: Request, res: Response) => {
    const { _id: userId, userType } = req.user as UserPayload;
    if (userType !== UserType.GUARD) {
        return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    const lockKey = `lock:profile-update:create:${userId}`;
    const lock = await acquireLock(lockKey);
    if (!lock) {
        return throwError("guard.profile_update_already_pending", StatusCodes.CONFLICT);
    }

    try {
        const updateFields: any = {};
        const allowedFields = [
            "name", "email", "mobile", "profileImage",
            "gender", "dateOfBirth", "height", "weight", "nationality", "nationalityId",
            "civilId", "civilIdExpiryDate", "passportNumber", "passportExpiryDate",
            "drivingLicence", "drivingLicenceExpiryDate", "presentAddress", "qualification", "experience",
            "presentAddressCountryId", "presentAddressStateId", "presentAddressCityId",
            "permanentAddress", "permanentAddressCountryId", "permanentAddressStateId", "permanentAddressCityId"
        ];
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updateFields[field] = req.body[field];
            }
        }

        if (updateFields.nationalityId) {
            const country = await countriesController.getCountryById(updateFields.nationalityId);
            updateFields.nationality = country.nationality;
        }

        // Check if there is already a pending request
        const existingRequest = await ProfileUpdateRequest.findOne({
            guardId: userId,
            status: ProfileUpdateStatus.PENDING,
        });

        const isUpdating = !!existingRequest;

        if (existingRequest) {
            if (existingRequest.siteStatus !== ProfileUpdateStatus.PENDING) {
                return throwError("guard.profile_update_already_pending", StatusCodes.BAD_REQUEST);
            }
        }

        // Retrieve guard information
        const guardUser = await User.findById(userId);
        if (!guardUser || guardUser.isDeleted === 1) {
            return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }
        if (guardUser.isActive !== 1) {
            return throwError("user.inactive_account", StatusCodes.UNAUTHORIZED);
        }
        const companyId = guardUser.companyId;

        // Validate face image if new one is provided
        if (updateFields.profileImage && updateFields.profileImage !== guardUser.profileImage) {
            await faceRecognitionService.validateReferenceFaceImage(updateFields.profileImage);
        }

        const guardProfile = await Guard.findOne({ user: userId });
        if (!guardProfile) {
            return throwError("guard.guard_profile_not_found", StatusCodes.NOT_FOUND);
        }

        // Determine request routing based on scheduling
        let siteId = null;
        const now = new Date();
        const activeSchedule = await Scheduling.findOne({
            guardId: userId,
            fromDate: { $lte: now },
            toDate: { $gte: now },
            isCancel: 1,
            isDeleted: 0,
        });

        if (activeSchedule) {
            siteId = activeSchedule.siteId;
        } else {
            // Check if guard has schedules but no active schedule for the current date
            // Send request to the Last Scheduled Site (most recent schedule in the past)
            const lastSchedule = await Scheduling.findOne({
                guardId: userId,
                toDate: { $lt: now },
                isCancel: 1,
                isDeleted: 0,
            }).sort({ toDate: -1 });

            if (lastSchedule) {
                siteId = lastSchedule.siteId;
            } else {
                // If the guard has no schedules at all (or none in the past), route to Default Site
                siteId = guardProfile.siteId;
            }
        }

        if (!siteId) {
            return throwError("guard.default_site_required", StatusCodes.BAD_REQUEST);
        }

        // Construct merged fields to validate and check changes
        const finalFields: any = {};
        for (const field of allowedFields) {
            if (updateFields[field] !== undefined) {
                if (field === "presentAddress") {
                    finalFields.presentAddress = {
                        ...(isUpdating ? getRawAddress(existingRequest.presentAddress) : {}),
                        ...updateFields.presentAddress
                    };
                } else if (field === "permanentAddress") {
                    finalFields.permanentAddress = {
                        ...(isUpdating ? getRawAddress(existingRequest.permanentAddress) : {}),
                        ...updateFields.permanentAddress
                    };
                } else {
                    finalFields[field] = updateFields[field];
                }
            } else if (isUpdating && (existingRequest as any)[field] !== undefined) {
                if (field === "presentAddress") {
                    finalFields.presentAddress = getRawAddress(existingRequest.presentAddress);
                } else if (field === "permanentAddress") {
                    finalFields.permanentAddress = getRawAddress(existingRequest.permanentAddress);
                } else {
                    finalFields[field] = (existingRequest as any)[field];
                }
            }
        }

        // Check email/mobile uniqueness for final fields
        if (finalFields.email) {
            const emailExists = await User.findOne({
                email: finalFields.email.toLowerCase(),
                isDeleted: 0,
                _id: { $ne: userId }
            });
            if (emailExists) {
                return throwError("validation.email_already_exist", StatusCodes.BAD_REQUEST);
            }
        }
        if (finalFields.mobile) {
            const mobileExists = await User.findOne({
                mobile: finalFields.mobile,
                isDeleted: 0,
                _id: { $ne: userId }
            });
            if (mobileExists) {
                return throwError("validation.mobile_already_exist", StatusCodes.BAD_REQUEST);
            }
        }

        // Check if the incoming fields differ from the current active profile (or the existing pending request if updating)
        let hasChanges = false;
        for (const key of Object.keys(updateFields)) {
            const incomingVal = updateFields[key];
            let currentVal: any;
            let equal = true;

            if (isUpdating && existingRequest) {
                // Compare directly against the existing pending request
                currentVal = (existingRequest as any)[key];
            } else {
                // Compare against the active database profile
                if (["name", "email", "mobile", "profileImage"].includes(key)) {
                    currentVal = (guardUser as any)[key];
                } else if (key === "permanentAddress") {
                    currentVal = guardUser.address;
                } else if (["permanentAddressCountryId", "permanentAddressStateId", "permanentAddressCityId"].includes(key)) {
                    const mapKeys: Record<string, string> = {
                        permanentAddressCountryId: "countryId",
                        permanentAddressStateId: "stateId",
                        permanentAddressCityId: "cityId",
                    };
                    currentVal = (guardUser as any)[mapKeys[key]];
                } else if (key === "presentAddress") {
                    currentVal = guardProfile.presentAddress;
                } else {
                    currentVal = (guardProfile as any)[key];
                }
            }

            // Perform equivalence checks based on type
            if (["dateOfBirth", "civilIdExpiryDate", "passportExpiryDate", "drivingLicenceExpiryDate"].includes(key)) {
                equal = isDateEqual(incomingVal, currentVal);
            } else if (["presentAddress", "permanentAddress"].includes(key)) {
                equal = isAddressEqual(incomingVal, currentVal);
            } else {
                equal = isPrimitiveEqual(incomingVal, currentVal);
            }

            if (!equal) {
                hasChanges = true;
                break;
            }
        }

        if (!hasChanges) {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.profile_update_no_changes");
        }

        if (isUpdating && existingRequest) {
            // Update existing request
            for (const key of allowedFields) {
                if (updateFields[key] !== undefined) {
                    if (key === "presentAddress") {
                        existingRequest.presentAddress = {
                            ...getRawAddress(existingRequest.presentAddress),
                            ...updateFields.presentAddress
                        };
                    } else if (key === "permanentAddress") {
                        existingRequest.permanentAddress = {
                            ...getRawAddress(existingRequest.permanentAddress),
                            ...updateFields.permanentAddress
                        };
                    } else {
                        (existingRequest as any)[key] = updateFields[key];
                    }
                }
            }
            await existingRequest.save();


            return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.profile_update_requested");
        } else {
            // Create new request
            const request = await ProfileUpdateRequest.create({
                guardId: userId,
                companyId,
                siteId,
                ...updateFields,
                siteStatus: ProfileUpdateStatus.PENDING,
                companyStatus: ProfileUpdateStatus.PENDING,
                status: ProfileUpdateStatus.PENDING,
            });

            // Send notification to Site Supervisor / Site User
            await sendNotification({
                senderId: userId,
                recipientId: siteId,
                notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
                profileRequestId: request._id,
                message: `Guard ${guardUser.name} has requested a profile update. Please review and approve.`,
            });

            return await prepareSuccessResponse(StatusCodes.CREATED, req, res, "guard.profile_update_requested");
        }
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
        } else if (userType === UserType.SITES) {
            match.siteId = new Types.ObjectId(userId);
        } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            const companyId = await getCompanyId(req);
            match.companyId = new Types.ObjectId(String(companyId));
            match.siteStatus = { $in: [ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED] };
        } else {
            return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
        }
        // Apply filters
        if (req.query.status) {
            match.status = parseInt(req.query.status as string);
        }
        if (req.query.siteStatus) {
            const siteStatusVal = parseInt(req.query.siteStatus as string);
            if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
                if ([ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED].includes(siteStatusVal)) {
                    match.siteStatus = siteStatusVal;
                } else {
                    match.siteStatus = -1; // restrict unauthorized values
                }
            } else {
                match.siteStatus = siteStatusVal;
            }
        }
        if (req.query.companyStatus) {
            match.companyStatus = parseInt(req.query.companyStatus as string);
        }
        if (req.query.siteId) {
            match.siteId = new Types.ObjectId(req.query.siteId as string);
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

        const list = await ProfileUpdateRequest.find(match)
            .populate({
                path: "guardId",
                select: "name",
            })
            .populate({
                path: "siteId",
                select: "name",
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

        if (![UserType.SITES, UserType.SUPERVISOR, UserType.COMPANY].includes(userType)) {
            return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
        }

        if (![ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.REJECTED].includes(action)) {
            return throwError("validation.invalid_action", StatusCodes.BAD_REQUEST);
        }

        if (action === ProfileUpdateStatus.REJECTED && !rejectionReason?.trim()) {
            return throwError("validation.rejection_reason_required", StatusCodes.BAD_REQUEST);
        }

        const request = await ProfileUpdateRequest.findById(requestId);
        if (!request) {
            return throwError("guard.profile_request_not_found", StatusCodes.NOT_FOUND);
        }

        if (request.status !== ProfileUpdateStatus.PENDING) {
            return throwError("guard.profile_request_already_processed", StatusCodes.BAD_REQUEST);
        }

        // Check if company and site supervisor are active and not deleted
        const companyUser = await User.findOne({ _id: request.companyId, isActive: 1, isDeleted: 0 });
        if (!companyUser) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        const siteUser = await User.findOne({ _id: request.siteId, isActive: 1, isDeleted: 0 });
        if (!siteUser) {
            return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        }

        // Check if guard is active and not deleted at the time of approval
        const guardUser = await User.findOne({ _id: request.guardId, isActive: 1, isDeleted: 0 });
        if (!guardUser) {
            return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }

        // Verify guard still belongs to the same company
        if (String(guardUser.companyId) !== String(request.companyId)) {
            return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
        }


        // Check email/mobile uniqueness for other active/non-deleted users at approval time
        if (action === ProfileUpdateStatus.APPROVED) {
            if (request.email) {
                const emailExists = await User.findOne({
                    email: request.email.toLowerCase(),
                    isDeleted: 0,
                    _id: { $ne: request.guardId }
                });
                if (emailExists) {
                    return throwError("validation.email_already_exist", StatusCodes.BAD_REQUEST);
                }
            }
            if (request.mobile) {
                const mobileExists = await User.findOne({
                    mobile: request.mobile,
                    isDeleted: 0,
                    _id: { $ne: request.guardId }
                });
                if (mobileExists) {
                    return throwError("validation.mobile_already_exist", StatusCodes.BAD_REQUEST);
                }
            }
        }

        const now = new Date();
        const isEscalated = request.siteStatus === ProfileUpdateStatus.ESCALATED;

        // Site Supervisor action logic
        if (userType === UserType.SITES) {
            if (String(request.siteId) !== String(userId)) {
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
                request.siteActionedAt = now;

                // Auto-reject other pending requests with the same email or mobile
                if (request.email) {
                    await ProfileUpdateRequest.updateMany(
                        {
                            _id: { $ne: request._id },
                            status: ProfileUpdateStatus.PENDING,
                            email: request.email.toLowerCase()
                        },
                        {
                            $set: {
                                status: ProfileUpdateStatus.REJECTED,
                                siteStatus: ProfileUpdateStatus.REJECTED,
                                companyStatus: ProfileUpdateStatus.REJECTED,
                                rejectionReason: "Email is already taken by another user."
                            }
                        }
                    );
                }
                if (request.mobile) {
                    await ProfileUpdateRequest.updateMany(
                        {
                            _id: { $ne: request._id },
                            status: ProfileUpdateStatus.PENDING,
                            mobile: request.mobile
                        },
                        {
                            $set: {
                                status: ProfileUpdateStatus.REJECTED,
                                siteStatus: ProfileUpdateStatus.REJECTED,
                                companyStatus: ProfileUpdateStatus.REJECTED,
                                rejectionReason: "Mobile number is already taken by another user."
                            }
                        }
                    );
                }

                // Send notification to Company
                await sendNotification({
                    senderId: userId,
                    recipientId: request.companyId,
                    notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
                    profileRequestId: request._id,
                    message: "A profile update request has been approved by the site supervisor and is pending your approval.",
                });
            } else {
                request.siteStatus = ProfileUpdateStatus.REJECTED;
                request.status = ProfileUpdateStatus.REJECTED;
                request.rejectionReason = rejectionReason;
                request.siteActionedAt = now;

                // Send notification to Guard
                await sendNotification({
                    senderId: userId,
                    recipientId: request.guardId,
                    notificationType: NotificationType.PROFILE_UPDATE_REJECTED,
                    profileRequestId: request._id,
                    message: `Your profile update request has been rejected by the site supervisor. Reason: ${rejectionReason}`,
                });
            }
        }

        // Company / Supervisor action logic
        if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
            const companyId = await getCompanyId(req);
            if (String(request.companyId) !== String(companyId)) {
                return throwError("error.unauthorized_access", StatusCodes.FORBIDDEN);
            }

            // Ensure Site phase has been resolved, either by approval or threshold timeout
            const isSiteApproved = request.siteStatus === ProfileUpdateStatus.APPROVED;
            if (!isSiteApproved && !isEscalated) {
                return throwError("guard.profile_request_pending_site_approval", StatusCodes.BAD_REQUEST);
            }

            if (action === ProfileUpdateStatus.APPROVED) {
                request.companyStatus = ProfileUpdateStatus.APPROVED;
                request.companyApprovedBy = new mongoose.Types.ObjectId(userId) as any;
                request.companyActionedAt = now;
                request.status = ProfileUpdateStatus.APPROVED;

                // Apply changes to User and Guard documents
                const userUpdate: any = {};
                if (request.name !== null && request.name !== undefined) userUpdate.name = request.name;
                if (request.email !== null && request.email !== undefined) userUpdate.email = request.email;
                if (request.mobile !== null && request.mobile !== undefined) userUpdate.mobile = request.mobile;
                if (request.profileImage !== null && request.profileImage !== undefined) userUpdate.profileImage = request.profileImage;

                if (request.permanentAddress) {
                    const addressVal = getRawAddress(request.permanentAddress);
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
                if (request.permanentAddressCountryId !== undefined && request.permanentAddressCountryId !== null) {
                    userUpdate.countryId = request.permanentAddressCountryId;
                }
                if (request.permanentAddressStateId !== undefined) {
                    userUpdate.stateId = request.permanentAddressStateId;
                }
                if (request.permanentAddressCityId !== undefined) {
                    userUpdate.cityId = request.permanentAddressCityId;
                }

                if (Object.keys(userUpdate).length > 0) {
                    await User.updateOne({ _id: request.guardId }, { $set: userUpdate });
                }

                const guardUpdate: any = {};
                const guardKeys = [
                    "gender", "dateOfBirth", "height", "weight", "language", "joinDate",
                    "nationality", "nationalityId", "civilId", "civilIdExpiryDate", "passportNumber", "passportExpiryDate",
                    "drivingLicence", "drivingLicenceExpiryDate", "qualification", "experience",
                    "presentAddressCountryId", "presentAddressStateId", "presentAddressCityId"
                ];
                for (const key of guardKeys) {
                    const val = (request as any)[key];
                    if (val !== null && val !== undefined) {
                        guardUpdate[key] = val;
                    }
                }

                if (request.presentAddress) {
                    const guardProfile = await Guard.findOne({ user: request.guardId });
                    if (guardProfile) {
                        const addressVal = getRawAddress(request.presentAddress);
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

                // Send notification to Guard
                await sendNotification({
                    senderId: userId,
                    recipientId: request.guardId,
                    notificationType: NotificationType.PROFILE_UPDATE_APPROVED,
                    profileRequestId: request._id,
                    message: "Your profile update request has been approved and successfully updated.",
                });
            } else {
                request.companyStatus = ProfileUpdateStatus.REJECTED;
                request.status = ProfileUpdateStatus.REJECTED;
                request.rejectionReason = rejectionReason;
                request.companyActionedAt = now;

                // Send notification to Guard
                await sendNotification({
                    senderId: userId,
                    recipientId: request.guardId,
                    notificationType: NotificationType.PROFILE_UPDATE_REJECTED,
                    profileRequestId: request._id,
                    message: `Your profile update request has been rejected by the company. Reason: ${rejectionReason}`,
                });
            }
        }

        await request.save();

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
