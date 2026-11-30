import { Request, Response } from "express";
import { ChatStopReason, UserType } from "../../utils/enum";
import {
    handleUserLifecycleStopForChat,
    handleUserReactivatedForChat,
} from "../../utils/helper/chatSiteChangeHelper";
import { io } from "../../server";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import mongoose, { Types } from "mongoose";
import {
    getCompanyId,
    checkSiteActiveSchedules,
    inactiveShifting,
    findActiveUserByCompany,
    checkPackageLimits,
    checkSitePendingRequests,
} from "../../utils/helper/userHelper";
import { UserPayload } from "../../utils/interface/user";
import { invalidateAllUserTokens } from "../../utils/helper/redisHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
import countriesController from "../common/countriesController";
import { sendEmailAndPwdUser } from "../../email";
import { Company } from "../../models/companyModel";
import QRCodeService from "../../services/qrCodeService";
import { cancelAndDeactivateTasksForUser } from "../../utils/helper/taskHelper";
import { softDeleteGraceConfigsForOwner } from "../../services/graceConfigService";
import { isPermission } from "../../middlewares/userPermission";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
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

// Create site
async function createSite(req: Request, res: Response) {
    try {
        const companyIdFromUser: any = await getCompanyId(req);
        // const { name, email, mobile, password, address, city, state, country, street, zipcode, countryId, stateId, cityId, coordinates } = req.body;
        const {
            mobile,
            password,
            city,
            state,
            country,
            countryId,
            stateId,
            cityId,
            latitude,
            longitude,
            allowedRadius,
            selfieReminderCount,
            selfieActionTimeoutMinutes,
            displayAddress,
        } = req.body;
        const name = typeof req.body.name === "string" ? req.body.name.trim() : req.body.name;
        const email = typeof req.body.email === "string" ? req.body.email.trim() : req.body.email;
        const address = typeof req.body.address === "string" ? req.body.address.trim() : req.body.address;

        if (countryId) await countriesController.getCountryById(countryId);
        if (stateId) await countriesController.getStateById(countryId, stateId);
        if (cityId) await countriesController.getCityById(countryId, stateId, cityId);

        const hashedPassword = bcryptPassword(password);
        const geo = parseGeoPoint(latitude, longitude);
        if (!geo) {
            return throwError("site.Location_required", StatusCodes.BAD_REQUEST);
        }
        // User creation payload (allowedRadius stored in kilometers)
        const userPayload = {
            name,
            email,
            mobile,
            userType: UserType.SITE_MANAGEMENT,
            password: hashedPassword,
            companyId: companyIdFromUser,
            countryId,
            stateId: stateId || null,
            cityId: cityId || null,
            address: { fullAddress: address, city, state, country, displayAddress },
            location: geo,
            allowedRadius: typeof allowedRadius === "number" ? allowedRadius : Number(allowedRadius),
            ...(selfieReminderCount !== undefined &&
            selfieReminderCount !== null &&
            selfieReminderCount !== ""
                ? {
                      selfieReminderCount: Number(selfieReminderCount),
                  }
                : {}),
            ...(selfieActionTimeoutMinutes !== undefined &&
            selfieActionTimeoutMinutes !== null &&
            selfieActionTimeoutMinutes !== ""
                ? {
                      selfieActionTimeoutMinutes: Number(selfieActionTimeoutMinutes),
                  }
                : {}),
        };
        const findCmp: any = await Company.findOne({
            company: companyIdFromUser,
            isDeleted: 0,
        }).populate({ path: "company", select: "email" });
        const newSite = await User.create(userPayload);

        // Auto-generate QR key for the new site and store it on the User document.
        // Wrapped in try/catch so a QR generation failure never rolls back site creation.
        try {
            await QRCodeService.generateForSite(
                newSite._id.toString(),
                (req.user as UserPayload)._id.toString()
            );
        } catch (qrError: any) {
            console.error(`[QRCodeService] Failed to generate QR key for site ${newSite._id}:`, qrError?.message);
        }

        await sendEmailAndPwdUser(
            email,
            password,
            name,
            findCmp?.companyName,
            findCmp?.company?.email,
            UserType.SITE_MANAGEMENT
        );
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "site.Site_created");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Company wise get all sites
async function getAllSites(req: Request, res: Response) {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const isActive = req.query.isActive as string;
        const companyqueryId = (req.query.companyId as string)?.trim();

        let companyIdFromUser = await getCompanyId(req);
        if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
            companyIdFromUser = new mongoose.Types.ObjectId(companyqueryId);
        }
        const matchStage: any = {
            userType: UserType.SITE_MANAGEMENT,
            companyId: companyIdFromUser,
            isDeleted: 0,
        };

        if (isActive === "1" || isActive === "2") {
            matchStage.isActive = +isActive;
        }

        if (userType === UserType.SITE_SUPERVISOR) {
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyIdFromUser);
            matchStage._id = { $in: assignedSiteIds };
        }

        // Add $or search conditions if search query exists
        if (search) {
            const searchRegex = { $regex: search, $options: "i" };
            matchStage["$or"] = [
                { name: searchRegex },
                { email: searchRegex },
                { mobile: searchRegex },
                { "address.fullAddress": searchRegex },
                { "address.city": searchRegex },
                { "address.state": searchRegex },
                { "address.country": searchRegex },
                { "address.street": searchRegex },
                { "address.displayAddress": searchRegex },
            ];
        }

        const pipeline: any[] = [
            { $match: matchStage },
            {
                $facet: {
                    data: [
                        { $sort: { createdAt: -1 } },
                        ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
                        {
                            $project: {
                                name: 1,
                                email: 1,
                                mobile: 1,
                                profileImage: 1,
                                address: 1,
                                location: 1,
                                allowedRadius: 1,
                                selfieReminderCount: 1,
                                selfieActionTimeoutMinutes: 1,
                                isActive: 1,
                                createdAt: 1,
                                updatedAt: 1,
                            },
                        },
                    ],
                    total: [{ $count: "count" }],
                },
            },
        ];

        const result = await User.aggregate(pipeline);
        const sites = result[0]?.data || [];
        const total = result[0]?.total[0]?.count || 0;
        return await preparePaginationResponse(StatusCodes.OK, req, res, sites, {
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

// Get site by ID
async function getSiteById(req: Request, res: Response) {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const companyIdFromUser = await getCompanyId(req);
        const siteId = req.query.siteId as string;

        if (!siteId || !mongoose.Types.ObjectId.isValid(siteId)) {
            return throwError("site.Invalid_site_id", StatusCodes.BAD_REQUEST);
        }

        // Site Management may only fetch their own site record.
        if (userType === UserType.SITE_MANAGEMENT && String(siteId) !== String(userId)) {
            return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        }

        const matchStage: any = {
            _id: siteId,
            userType: UserType.SITE_MANAGEMENT,
            isDeleted: 0,
        };

        if ([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(userType)) {
            matchStage.companyId = companyIdFromUser;
        }

        // Supervisors need site_qr to receive the QR secret; others keep existing access.
        const canAccessQR =
            userType !== UserType.COMPANY_ROLE ||
            (await isPermission(userId.toString(), userType, {
                [UserType.COMPANY_ROLE]: ["site_qr"],
            }));

        const site = await User.findOne(matchStage).select({
            name: 1,
            email: 1,
            mobile: 1,
            profileImage: 1,
            address: 1,
            isActive: 1,
            createdAt: 1,
            updatedAt: 1,
            countryId: 1,
            stateId: 1,
            cityId: 1,
            location: 1,
            allowedRadius: 1,
            selfieReminderCount: 1,
            selfieActionTimeoutMinutes: 1,
            ...(canAccessQR
                ? { qrKey: 1, qrGeneratedAt: 1, qrGeneratedBy: 1 }
                : {}),
        });

        if (!site) {
            return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "site.Site_fetched", site);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Update site
async function updateSite(req: Request, res: Response) {
    try {
        const companyIdFromUser: any = await getCompanyId(req);
        const {
            siteId,
            mobile,
            city,
            state,
            country,
            countryId,
            stateId,
            cityId,
            latitude,
            longitude,
            allowedRadius,
            selfieReminderCount,
            selfieActionTimeoutMinutes,
            displayAddress,
        } = req.body;
        const name = typeof req.body.name === "string" ? req.body.name.trim() : req.body.name;
        const email = typeof req.body.email === "string" ? req.body.email.trim() : req.body.email;
        const address = typeof req.body.address === "string" ? req.body.address.trim() : req.body.address;

        const site = await findActiveUserByCompany(siteId, companyIdFromUser, UserType.SITE_MANAGEMENT);
        if (!site) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);

        // Store original email and mobile before update
        const originalEmail = site.email;
        const originalMobile = site.mobile;

        if (countryId) await countriesController.getCountryById(countryId);
        if (stateId) await countriesController.getStateById(countryId || site.countryId, stateId);
        if (cityId)
            await countriesController.getCityById(
                countryId || site.countryId,
                stateId || site.stateId,
                cityId
            );

        // Build address object
        const addressFields: any = {};
        if (address !== undefined) addressFields.fullAddress = address;
        if (city !== undefined) addressFields.city = city;
        if (state !== undefined) addressFields.state = state;
        if (country !== undefined) addressFields.country = country;
        // if (street !== undefined) addressFields.street = street;
        // if (zipcode !== undefined) addressFields.zipCode = zipcode;
        if (displayAddress !== undefined) addressFields.displayAddress = displayAddress;

        // Merge with existing address
        const mergedAddress = Object.keys(addressFields).length
            ? { address: { ...(site.address || {}), ...addressFields } }
            : {};

        const updateData = Object.fromEntries(
            Object.entries({
                name,
                email,
                mobile,
                ...mergedAddress,
                countryId,
            }).filter(([_, v]) => v !== undefined && v !== null && v !== "")
        );

        updateData.stateId = stateId || null;
        updateData.cityId = cityId || null;

        const geo = parseGeoPoint(latitude, longitude);
        if (geo) {
            updateData.location = geo;
        }

        if (allowedRadius !== undefined && allowedRadius !== null && allowedRadius !== "") {
            const r =
                typeof allowedRadius === "number" ? allowedRadius : parseFloat(String(allowedRadius).trim());
            if (Number.isFinite(r)) {
                updateData.allowedRadius = r;
            }
        }

        if (selfieReminderCount !== undefined) {
            if (selfieReminderCount === null || selfieReminderCount === "") {
                updateData.selfieReminderCount = null;
            } else {
                const n = Number(selfieReminderCount);
                if (Number.isFinite(n)) updateData.selfieReminderCount = n;
            }
        }

        if (selfieActionTimeoutMinutes !== undefined) {
            if (selfieActionTimeoutMinutes === null || selfieActionTimeoutMinutes === "") {
                updateData.selfieActionTimeoutMinutes = null;
            } else {
                const n = Number(selfieActionTimeoutMinutes);
                if (Number.isFinite(n)) updateData.selfieActionTimeoutMinutes = n;
            }
        }

        if (Object.keys(updateData).length) {
            await User.findByIdAndUpdate(siteId, { $set: updateData });
        }

        // Check for logout condition
        const mobileChanged = mobile && mobile !== originalMobile;
        const emailChanged = email && email !== originalEmail;

        if (mobileChanged || emailChanged) {
            await invalidateAllUserTokens(siteId);
            await emitForceLogout(siteId, "Your credentials were updated. Please log in again.");
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "site.Site_updated");
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Delete site
async function deleteSite(req: Request, res: Response) {
    try {
        const { siteId } = req.query;
        const companyIdFromUser = await getCompanyId(req);

        if (!mongoose.Types.ObjectId.isValid(siteId as string)) {
            return throwError("site.Invalid_site_id", StatusCodes.BAD_REQUEST);
        }

        const site = await User.findOne({
            _id: siteId,
            companyId: companyIdFromUser,
            userType: UserType.SITE_MANAGEMENT,
            // isActive: 1
        });

        if (!site) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        if (site.isDeleted === 1)
            return throwError("site.Site_already_deleted", StatusCodes.BAD_REQUEST);

        // Check for existing schedules using helper function
        const existingSchedule = await checkSiteActiveSchedules(siteId as string);
        if (existingSchedule) {
            return throwError("site.Cannot_delete_site_with_active_schedules", StatusCodes.BAD_REQUEST);
        }

        // Check if site is assigned to any guard (not deleted)
        const guardAssigned = await Guard.findOne({ siteManagementId: siteId }).populate({
            path: "user",
            match: {
                isDeleted: 0,
            },
            select: "_id isDeleted isActive",
        });
        if (guardAssigned && guardAssigned.user) {
            return throwError("site.Cannot_delete_site_assigned_to_guard", StatusCodes.BAD_REQUEST);
        }

        await softDeleteGraceConfigsForOwner({
            companyId: companyIdFromUser,
            siteManagmentId: site._id,
            updatedBy: req.user?._id,
        });

        site.isDeleted = 1;
        await handleUserLifecycleStopForChat({
            userId: siteId.toString(),
            stopReason: ChatStopReason.USER_DELETED,
            io,
        });
        await emitForceLogout(siteId.toString(), "Your account has been deactivated");
        await invalidateAllUserTokens(siteId.toString());

        // inactive shiftings
        await inactiveShifting(siteId.toString());

        // Cancel all tasks associated with this site
        await cancelAndDeactivateTasksForUser(siteId.toString(), UserType.SITE_SUPERVISOR);

        // Close pending support tickets and complaints for this site
        await checkSitePendingRequests(siteId.toString());

        await site.save();

        return prepareSuccessResponse(StatusCodes.OK, req, res, "site.Site_deleted");
    } catch (error: any) {
        return prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Site active deactive
async function updateSiteStatus(req: Request, res: Response) {
    try {
        const siteId = req.query.siteId as string;
        if (!siteId || !Types.ObjectId.isValid(siteId)) {
            return throwError("site.Invalid_site_id", StatusCodes.BAD_REQUEST);
        }
        const companyIdFromUser = await getCompanyId(req);

        const site = await User.findOne({
            _id: siteId,
            companyId: companyIdFromUser,
            userType: UserType.SITE_MANAGEMENT,
            isDeleted: 0,
        });

        if (!site) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);

        // Toggle isActive
        const newStatus = site.isActive === 1 ? 2 : 1;

        // If activating, check package limit
        if (newStatus === 1) await checkPackageLimits(companyIdFromUser.toString(), UserType.SITE_MANAGEMENT);

        // If trying to deactivate, check for existing schedules using helper function
        if (newStatus === 2) {
            const existingSchedule = await checkSiteActiveSchedules(siteId);
            if (existingSchedule) {
                return throwError(
                    "site.Cannot_deactivate_site_with_active_schedules",
                    StatusCodes.BAD_REQUEST
                );
            }

            // Check if site is assigned to any guard (not deleted)
            const guardAssigned = await Guard.findOne({ siteManagementId: siteId }).populate({
                path: "user",
                match: {
                    isDeleted: 0,
                },
                select: "_id isDeleted isActive",
            });
            if (guardAssigned && guardAssigned.user) {
                return throwError(
                    "site.Cannot_deactivate_site_assigned_to_guard",
                    StatusCodes.BAD_REQUEST
                );
            }

            // inactive shiftings
            await inactiveShifting(siteId.toString());

            // Cancel all tasks associated with this site
            await cancelAndDeactivateTasksForUser(siteId.toString(), UserType.SITE_SUPERVISOR);

            // Add this: Check if site has any active shifts assigned
            // const activeShifts = await Shifting.findOne({
            //     siteId: siteId,
            //     isActive: 1,
            //     isDeleted: 0,
            //     companyId: companyIdFromUser
            // });

            // if (activeShifts) {
            //     return throwError("site.Cannot_deactivate_site_with_active_shifts", StatusCodes.BAD_REQUEST);
            // }

            await handleUserLifecycleStopForChat({
                userId: siteId,
                stopReason: ChatStopReason.USER_DEACTIVATED,
                io,
            });
            // Invalidate tokens and emit logout
            await emitForceLogout(siteId, "Your account has been deactivated");
            await invalidateAllUserTokens(siteId);
            // Close pending support tickets and complaints for this site
            await checkSitePendingRequests(siteId);
        }

        site.isActive = newStatus;
        await site.save();

        if (newStatus === 1) {
            await handleUserReactivatedForChat({ userId: siteId, io });
        }

        const message =
            newStatus === 1 ? "site.Site_activated_successfully" : "site.Site_deactivated_successfully";

        return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error.message || "error.internal_server_error",
            error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Regenerate QR code key for a site (overwrites old key — old key immediately invalid)
async function regenerateSiteQRCode(req: Request, res: Response) {
    try {
        const companyIdFromUser = await getCompanyId(req);
        const { siteId } = req.body;

        if (!siteId || !mongoose.Types.ObjectId.isValid(siteId)) {
            return throwError("site.Invalid_site_id", StatusCodes.BAD_REQUEST);
        }

        const result = await QRCodeService.regenerateForSite(
            siteId,
            companyIdFromUser.toString(),
            (req.user as UserPayload)._id.toString()
        );
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "qr.Qr_code_regenerated", result);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Self-service: site user generates/regenerates their own QR from the site settings panel
async function generateMySiteQRCode(req: Request, res: Response) {
    try {
        const { _id: siteId } = req.user as UserPayload;

        const result = await QRCodeService.regenerateForSite(
            siteId.toString(),
            // companyId not needed for self-service — skip the company check by passing the site's own companyId
            undefined as any,
            siteId.toString(),
            true // selfService flag — skip companyId validation
        );
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "qr.Qr_code_regenerated", result);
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
    createSite,
    getAllSites,
    getSiteById,
    updateSite,
    deleteSite,
    updateSiteStatus,
    regenerateSiteQRCode,
    generateMySiteQRCode,
};
