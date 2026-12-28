import { Request, Response } from "express";
import { prepareErrorResponse, prepareSuccessResponse, preparePaginationResponse } from "../../utils/handler/responseHandler";
import { User } from "../../models/userModel";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { generateOtpToken } from "../../utils/helper/otpHelper";
import { checkAvailable, getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import {
    AccountDeleteRequestStatus,
    NotificationType,
    tokenVerificationType,
    UserType,
} from "../../utils/enum";
import { ChangeCredentialPayload, UserPayload } from "../../utils/interface/user";
import redisClient, {
    safeDecrement,
} from "../../utils/helper/redisHelper";
import { Company } from "../../models/companyModel";
import { Guard } from "../../models/guardModel";
import { Salary } from "../../models/salaryModel";
import { CompnaySetting } from "../../models/SettingModel";
import { getUnreadNotificationCount } from "../../utils/helper/notificationHelper";
import faceRecognitionService from "../../services/faceRecognitionService";
import { AccountDeleteRequest } from "../../models/accountDeleteRequestModel";
import { sendNotification } from "../notification/notificationController";
import { assertGuardHasNoPendingRequests } from "../../services/guardDeleteValidationService";
import {
    getSiteSupervisorAssignedSiteIds,
    getSiteSupervisorUserIdsForSite,
} from "../../utils/helper/siteSupervisorHelper";
import {
    normalizeCompanyLocalDayEndToStoredInstant,
    normalizeJoinDateToStoredInstant,
} from "../../utils/helper/attendanceDateHelper";
import {
    ACCOUNT_DELETE_REQUEST_ONLY_TYPES,
    ADMIN_INBOX_REQUESTER_TYPES,
    COMPANY_INBOX_REQUESTER_TYPES,
    COMPANY_ROLE_ACTABLE_REQUESTER_TYPES,
    findAdminAndSubAdminUserIds,
    findAdminUserIds,
    notifyAccountDeleteRecipients,
    notifyCompanyAccountDeleteInbox,
    softDeleteAccountDeleteTarget,
    softDeleteCompanyAccountCascade,
} from "../../utils/helper/accountDeleteRequestHelper";
// Get user profile
async function getProfile(req: Request, res: Response) {
    try {
        const { _id, userType } = req.user;

        // Validate _id exists and is a valid ObjectId
        if (!_id || !mongoose.Types.ObjectId.isValid(_id)) {
            throwError("user.invalid_user_id", StatusCodes.BAD_REQUEST);
        }

        let userData: any = {};

        // Get base user data
        const [user] = await User.aggregate([
            { $match: { _id: new mongoose.Types.ObjectId(_id), isDeleted: 0 } },
            {
                $project: {
                    password: 0,
                    isDeleted: 0,
                    updatedAt: 0,
                    __v: 0,
                    google2faSecret: 0, // Exclude secret but we'll add a flag below
                },
            },
        ]);

        if (!user) {
            throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }

        // Check if google2faSecret exists (without exposing the actual secret)
        const userWithSecret = await User.findById(_id).select("google2faSecret google2faStatus").lean();
        const has2faSecret = !!(userWithSecret?.google2faSecret && userWithSecret.google2faSecret.trim());

        // If 2FA is enabled but secret is missing, it's an inconsistent state
        const is2faInconsistent = userWithSecret?.google2faStatus === 1 && !has2faSecret;

        userData = {
            ...user,
            allowedRadius: user.allowedRadius ?? null,
            has2faSecret,
            is2faInconsistent
        };

        // Get additional data based on user type
        switch (userType) {
            case UserType.COMPANY:
                const company = await Company.findOne({ company: _id })
                    .select("-isDeleted -__v -updatedAt")
                    .lean();
                if (company) userData.companyDetails = company;
                break;

            case UserType.COMPANY_ROLE:
                const companyId = await getCompanyId(req);
                const supervisor: any = await User.findOne({ _id: companyId });
                userData.startDate = supervisor.createdAt;
                if (companyId) {
                    userData.attendanceTimezone = await getCompanyAttendanceTimezone(companyId);
                    const roleCompany = await Company.findOne({ company: companyId })
                        .select("companyName _id company")
                        .lean();
                    if (roleCompany) userData.companyDetails = roleCompany;
                }
                break;

            case UserType.GUARD:
                const guard = await Guard.findOne({ user: _id })
                    .select("-isDeleted -__v -updatedAt")
                    .lean();

                const lastSalary = await Salary.findOne({ assigneeId: _id }, "month year")
                    .sort({ createdAt: -1 })
                    .lean();
                if (lastSalary) userData.lastSalary = lastSalary;
                if (guard) userData.guardDetails = guard;
                const companyUserId = await getCompanyId(req);
                userData.attendanceTimezone = await getCompanyAttendanceTimezone(companyUserId);
                if (companyUserId) {
                    const companyDetails = await Company.findOne({ company: companyUserId })
                        .select("companyName _id company")
                        .lean();
                    if (companyDetails) userData.companyDetails = companyDetails;
                    const companySetting = await CompnaySetting.findOne({
                        companyId: companyUserId,
                        isDeleted: 0,
                    })
                        .select("guardLeavePolicyVisible")
                        .lean();
                    userData.guardLeavePolicyVisible = Boolean(
                        companySetting?.guardLeavePolicyVisible
                    );
                } else {
                    userData.guardLeavePolicyVisible = false;
                }
                break;
            case UserType.SITE_MANAGEMENT:
            case UserType.SITE_SUPERVISOR:
                const siteCompanyId = await getCompanyId(req);
                userData.attendanceTimezone = await getCompanyAttendanceTimezone(siteCompanyId);
                if (siteCompanyId) {
                    const siteCompany = await Company.findOne({ company: siteCompanyId })
                        .select("companyName _id company")
                        .lean();
                    if (siteCompany) userData.companyDetails = siteCompany;
                }
                break;
        }

        const unreadNotificationCount = await getUnreadNotificationCount(_id.toString());
        userData.notificationCount = unreadNotificationCount;
        return await prepareSuccessResponse(StatusCodes.OK, req, res, null, userData);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Update user profile
async function updatePersonalDetails(req: Request, res: Response) {
    try {
        const user = req.user;
        const { emailToken, mobileToken, name, address, coordinates, email, mobile, profileImage, language } =
            req.body;
        let tokensToDelete: string[] = [];

        // Remove undefined fields
        let updateData = Object.fromEntries(
            Object.entries({
                name,
                address,
                profileImage,
                language,
            }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
        );

        if (language !== undefined && language !== null && language !== "") {
            const allowed = [
                "en",
                "ar",
                "hi",
                "ur",
                // "ne", // Nepali — temporarily disabled
                // "ta", // Tamil — temporarily disabled
            ];
            if (!allowed.includes(String(language))) {
                throwError("validation.lang_invalid", StatusCodes.BAD_REQUEST);
            }
            updateData.language = String(language);
        }

        // ONLY validate the profile image using face recognition if the user is a Guard and image has changed
        if (profileImage && user.userType === UserType.GUARD) {
            const currentUser = await User.findById(user._id).select("profileImage");
            if (currentUser && currentUser.profileImage !== profileImage) {
                await faceRecognitionService.validateReferenceFaceImage(profileImage);
            }
        }

        // Validate emailToken if provided
        if (emailToken) {
            const tokenData = await redisClient.get(emailToken);
            if (!tokenData) throwError("validation.invalid_email_token", StatusCodes.BAD_REQUEST);

            const {
                data,
                type: tokenType,
                verifyType: tokenVerifyType,
                isEmailVerified,
            } = JSON.parse(tokenData);

            // token verification
            if (tokenVerifyType !== 3 || tokenType !== 2 || !isEmailVerified || data !== email) {
                throwError("validation.invalid_email_token", StatusCodes.BAD_REQUEST);
            }
            updateData.email = data;
            tokensToDelete.push(emailToken);
        }

        // Validate mobileToken if provided
        if (mobileToken) {
            const tokenData = await redisClient.get(mobileToken);
            if (!tokenData) throwError("validation.invalid_mobile_token", StatusCodes.BAD_REQUEST);
            const {
                data,
                type: tokenType,
                verifyType: tokenVerifyType,
                isMobileVerified,
            } = JSON.parse(tokenData);
            if (tokenVerifyType !== 3 || tokenType !== 1 || !isMobileVerified || data !== mobile) {
                throwError("validation.invalid_mobile_token", StatusCodes.BAD_REQUEST);
            }

            updateData.mobile = data;
            tokensToDelete.push(mobileToken);
        }

        if (Array.isArray(coordinates) && coordinates.length === 2) {
            updateData.location = {
                type: "Point",
                coordinates: coordinates,
            };
        }

        const updatedUser = await User.findByIdAndUpdate(
            user._id,
            { $set: updateData },
            {
                new: true,
                projection: {
                    password: 0,
                    isDeleted: 0,
                    updatedAt: 0,
                    __v: 0,
                },
            }
        );

        if (!updatedUser) {
            throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }
        // Remove token from redis
        if (tokensToDelete.length > 0) await redisClient.del(...tokensToDelete);

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "user.profile_updated");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Send otp to user old credential
async function sendOtpToOldCredential(req: Request, res: Response) {
    try {
        const user = req.user;
        const { type } = req.body as { type: number };

        let token: string;
        let messageKey: string;

        if (type === 1) {
            const phoneCheck = checkValidPhoneNumber(user.mobile);
            if (!phoneCheck) throwError("validation.mobile_invalid", StatusCodes.UNPROCESSABLE_ENTITY);

            token = await generateOtpToken(
                user.mobile,
                type,
                tokenVerificationType.VERIFY_OLD_CREDS,
                req.user._id.toString()
            );
            messageKey = "auth.mobile_otp_send";
            return await prepareSuccessResponse(StatusCodes.OK, req, res, messageKey, {
                token,
                verifyType: tokenVerificationType.VERIFY_OLD_CREDS,
            });
        } else if (type === 2) {
            token = await generateOtpToken(
                user.email,
                type,
                tokenVerificationType.VERIFY_OLD_CREDS,
                req.user._id.toString()
            );
            messageKey = "auth.email_otp_send";
            return await prepareSuccessResponse(StatusCodes.OK, req, res, messageKey, {
                token,
                verifyType: tokenVerificationType.VERIFY_OLD_CREDS,
            });
        }
    } catch (error: any) {
        const redisKey = (req as any)?.rateLimitKey;
        if (redisKey) await safeDecrement(redisKey);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Change user old credential
async function changeCredential(req: Request, res: Response) {
    try {
        const { type, email, mobile, token } = <ChangeCredentialPayload>req.body;

        let newToken: string;
        const tokenData = await redisClient.get(token);
        if (!tokenData) return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

        const {
            type: tokenType,
            isEmailVerified,
            isMobileVerified,
            isOldCedsVerified,
            verifyType,
        } = JSON.parse(tokenData);

        // Token validation checks
        validateTokenData(tokenType, type, verifyType, isOldCedsVerified, {
            isEmailVerified,
            isMobileVerified,
        });

        if (type === 1) {
            const { status: mobileExist } = await checkAvailable(mobile, 1);
            if (mobileExist)
                throwError("validation.mobile_already_exist", StatusCodes.UNPROCESSABLE_ENTITY);

            newToken = await generateOtpToken(
                mobile,
                type,
                tokenVerificationType.VERIFY_NEW_CREDS,
                req.user._id.toString()
            );
            await redisClient.del([token]);
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.mobile_otp_send", {
                token: newToken,
                verifyType: tokenVerificationType.VERIFY_NEW_CREDS,
            });
        } else if (type === 2) {
            const { status: emailExist } = await checkAvailable(email, 2);
            if (emailExist)
                throwError("validation.email_already_exist", StatusCodes.UNPROCESSABLE_ENTITY);

            newToken = await generateOtpToken(
                email,
                type,
                tokenVerificationType.VERIFY_NEW_CREDS,
                req.user._id.toString()
            );
            await redisClient.del([token]);
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.email_otp_send", {
                token: newToken,
                verifyType: tokenVerificationType.VERIFY_NEW_CREDS,
            });
        }
    } catch (error: any) {
        const redisKey = (req as any)?.rateLimitKey;
        if (redisKey) await safeDecrement(redisKey);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Delete Account — request-flow roles must use account-delete-request (no bypass).
async function deleteAccount(req: Request, res: Response) {
    try {
        const { _id: userId } = req.user as UserPayload;
        const user = await User.findOne({ _id: userId, isActive: 1, isDeleted: 0 });

        if (!user) {
            return await prepareErrorResponse(req, res, "user.user_not_found", StatusCodes.NOT_FOUND);
        }

        if (ACCOUNT_DELETE_REQUEST_ONLY_TYPES.includes(user.userType)) {
            return throwError(
                "user.use_account_delete_request",
                StatusCodes.BAD_REQUEST
            );
        }

        return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// delete account request
async function accountDeleteRequest(req: Request, res: Response) {
    try {
        const user = await User.findOne({ _id: req.user._id, isActive: 1, isDeleted: 0 });

        if (!user) {
            return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }

        if (!ACCOUNT_DELETE_REQUEST_ONLY_TYPES.includes(user.userType)) {
            return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
        }

        const pendingAccountDeleteRequest = await AccountDeleteRequest.findOne({
            userId: user._id,
            status: AccountDeleteRequestStatus.PENDING,
            isDeleted: 0,
        });

        if (pendingAccountDeleteRequest) {
            return throwError("user.account_delete_request_already_pending", StatusCodes.BAD_REQUEST);
        }

        const deleteReason =
            req.body.accountDeleteReason ||
            req.body.accountDeleteReson ||
            null;
        const now = new Date();

        // ── Guard: Site → Company (existing) ───────────────────────────────
        if (user.userType === UserType.GUARD) {
            const guard = await Guard.findOne({ user: user._id });
            if (!guard || (!guard.companyId && !guard.siteManagementId)) {
                return throwError("user.user_not_found", StatusCodes.BAD_REQUEST);
            }

            const { companyId, siteManagementId } = guard;
            const siteSupervisorIds = siteManagementId
                ? await getSiteSupervisorUserIdsForSite(siteManagementId, companyId)
                : [];
            const escalateToCompany =
                Boolean(companyId) && siteSupervisorIds.length === 0;

            const deleteRequest = new AccountDeleteRequest({
                userId: user._id,
                companyId: companyId || null,
                siteManagementId: siteManagementId || null,
                requesterUserType: UserType.GUARD,
                accountDeleteReason: deleteReason,
                companyStatus: AccountDeleteRequestStatus.PENDING,
                siteStatus: escalateToCompany
                    ? AccountDeleteRequestStatus.ESCALATED
                    : AccountDeleteRequestStatus.PENDING,
                status: AccountDeleteRequestStatus.PENDING,
                ...(escalateToCompany ? { escalatedAt: now } : {}),
            });
            await deleteRequest.save();

            if (escalateToCompany) {
                await notifyCompanyAccountDeleteInbox({
                    companyId: String(companyId),
                    senderId: String(siteManagementId || user._id),
                    title: "Account Deletion Request Escalated",
                    message: `An account deletion request for employee ${user.name || "Employee"} has been escalated to the company (no site supervisor assigned).`,
                    notificationType: NotificationType.ACCOUNT_DELETE_ESCALATED,
                    siteManagementId: siteManagementId
                        ? String(siteManagementId)
                        : undefined,
                });
            } else {
                const notifyMessage = `Guard ${user.name || "User"} has requested account deletion.`;
                for (const recipientId of [...new Set(siteSupervisorIds.map((id) => String(id)))]) {
                    await sendNotification({
                        title: "Account Deletion Request",
                        message: notifyMessage,
                        senderId: user._id,
                        recipientId,
                        notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
                        siteManagementId,
                        siteSupervisorId: recipientId,
                    });
                }
            }

            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "user.account_deleted_request"
            );
        }

        // ── SM / SS / Company Role → Company ───────────────────────────────
        if (
            user.userType === UserType.SITE_MANAGEMENT ||
            user.userType === UserType.SITE_SUPERVISOR ||
            user.userType === UserType.COMPANY_ROLE
        ) {
            const companyId = user.companyId;
            if (!companyId) {
                return throwError("company.Company_not_found", StatusCodes.BAD_REQUEST);
            }

            const deleteRequest = new AccountDeleteRequest({
                userId: user._id,
                companyId,
                siteManagementId:
                    user.userType === UserType.SITE_MANAGEMENT ? user._id : null,
                requesterUserType: user.userType,
                accountDeleteReason: deleteReason,
                companyStatus: AccountDeleteRequestStatus.PENDING,
                siteStatus: AccountDeleteRequestStatus.ESCALATED,
                status: AccountDeleteRequestStatus.PENDING,
                escalatedAt: now,
            });
            await deleteRequest.save();

            const roleLabel =
                user.userType === UserType.SITE_MANAGEMENT
                    ? "Site Management"
                    : user.userType === UserType.SITE_SUPERVISOR
                      ? "Site Supervisor"
                      : "Company Role";

            // Company Role self-delete is Company-only (peers cannot act)
            await notifyCompanyAccountDeleteInbox({
                companyId: String(companyId),
                senderId: String(user._id),
                title: "Account Deletion Request",
                message: `${roleLabel} ${user.name || "User"} has requested account deletion.`,
                notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
                siteManagementId:
                    user.userType === UserType.SITE_MANAGEMENT
                        ? String(user._id)
                        : undefined,
                includeCompanyRoles: user.userType !== UserType.COMPANY_ROLE,
            });

            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "user.account_deleted_request"
            );
        }

        // ── Company → Admin + Sub-admin ────────────────────────────────────
        if (user.userType === UserType.COMPANY) {
            const deleteRequest = new AccountDeleteRequest({
                userId: user._id,
                companyId: user._id,
                siteManagementId: null,
                requesterUserType: UserType.COMPANY,
                accountDeleteReason: deleteReason,
                companyStatus: AccountDeleteRequestStatus.PENDING,
                siteStatus: AccountDeleteRequestStatus.PENDING,
                adminStatus: AccountDeleteRequestStatus.PENDING,
                status: AccountDeleteRequestStatus.PENDING,
            });
            await deleteRequest.save();

            const recipients = await findAdminAndSubAdminUserIds();
            await notifyAccountDeleteRecipients({
                recipientIds: recipients,
                senderId: user._id,
                title: "Account Deletion Request",
                message: `Company ${user.name || "User"} has requested account deletion.`,
                notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
            });

            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "user.account_deleted_request"
            );
        }

        // ── Sub-admin → Admin only ─────────────────────────────────────────
        if (user.userType === UserType.SUB_ADMIN) {
            const deleteRequest = new AccountDeleteRequest({
                userId: user._id,
                companyId: null,
                siteManagementId: null,
                requesterUserType: UserType.SUB_ADMIN,
                accountDeleteReason: deleteReason,
                companyStatus: AccountDeleteRequestStatus.PENDING,
                siteStatus: AccountDeleteRequestStatus.PENDING,
                adminStatus: AccountDeleteRequestStatus.PENDING,
                status: AccountDeleteRequestStatus.PENDING,
            });
            await deleteRequest.save();

            const recipients = await findAdminUserIds();
            await notifyAccountDeleteRecipients({
                recipientIds: recipients,
                senderId: user._id,
                title: "Account Deletion Request",
                message: `Sub-admin ${user.name || "User"} has requested account deletion.`,
                notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
            });

            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "user.account_deleted_request"
            );
        }

        return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Get list of account delete requests for company/site/admin
async function getAccountDeleteRequestList(req: Request, res: Response) {
    try {
        const { _id: userId, userType } = req.user as UserPayload;

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;
        const search = (req.query.search as string)?.trim();

        const isAdminActor =
            userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;
        const isCompanyActor =
            userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

        let companyId: any = null;
        if (!isAdminActor) {
            companyId = await getCompanyId(req);
        }

        const matchFilter: any = { isDeleted: 0 };

        switch (userType) {
            case UserType.ADMIN:
                matchFilter.requesterUserType = { $in: ADMIN_INBOX_REQUESTER_TYPES };
                matchFilter.adminStatus = { $ne: null };
                break;

            case UserType.SUB_ADMIN:
                // Company requests for approval inbox + own Sub-admin request
                matchFilter.$or = [
                    {
                        requesterUserType: UserType.COMPANY,
                        adminStatus: { $ne: null },
                    },
                    { userId },
                ];
                break;

            case UserType.COMPANY:
                matchFilter.companyId = companyId;
                matchFilter.siteStatus = {
                    $in: [
                        AccountDeleteRequestStatus.APPROVED,
                        AccountDeleteRequestStatus.ESCALATED,
                    ],
                };
                // Guard + SM/SS/Role only (exclude Company/Sub-admin admin-inbox rows)
                matchFilter.$and = [
                    {
                        $or: [
                            { requesterUserType: { $in: COMPANY_INBOX_REQUESTER_TYPES } },
                            { requesterUserType: null },
                            { requesterUserType: { $exists: false } },
                        ],
                    },
                ];
                break;

            case UserType.COMPANY_ROLE:
                // Company Role can act on Guard/SM/SS; Company Role self-delete is Company-only
                matchFilter.companyId = companyId;
                matchFilter.siteStatus = {
                    $in: [
                        AccountDeleteRequestStatus.APPROVED,
                        AccountDeleteRequestStatus.ESCALATED,
                    ],
                };
                matchFilter.$and = [
                    {
                        $or: [
                            {
                                requesterUserType: {
                                    $in: COMPANY_ROLE_ACTABLE_REQUESTER_TYPES,
                                },
                            },
                            { requesterUserType: null },
                            { requesterUserType: { $exists: false } },
                        ],
                    },
                ];
                break;

            case UserType.SITE_MANAGEMENT:
                matchFilter.$or = [
                    { siteManagementId: userId },
                    { userId },
                ];
                break;

            case UserType.SITE_SUPERVISOR: {
                const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                    userId,
                    companyId
                );
                matchFilter.$or = [
                    { siteManagementId: { $in: assignedSiteIds } },
                    { userId },
                ];
                break;
            }

            case UserType.GUARD:
                matchFilter.userId = userId;
                break;

            default:
                return throwError(
                    "error.you_are_not_authorized",
                    StatusCodes.FORBIDDEN
                );
        }

        if (req.query.siteStatus) {
            const siteStatusVal = parseInt(req.query.siteStatus as string);
            if (!Number.isNaN(siteStatusVal)) {
                if (isCompanyActor) {
                    if (
                        [
                            AccountDeleteRequestStatus.APPROVED,
                            AccountDeleteRequestStatus.ESCALATED,
                        ].includes(siteStatusVal)
                    ) {
                        matchFilter.siteStatus = siteStatusVal;
                    } else {
                        matchFilter.siteStatus = -1;
                    }
                } else if (!isAdminActor) {
                    matchFilter.siteStatus = siteStatusVal;
                }
            }
        }

        if (req.query.companyStatus) {
            const companyStatusVal = parseInt(req.query.companyStatus as string);
            if (!Number.isNaN(companyStatusVal)) {
                matchFilter.companyStatus = companyStatusVal;
            }
        }

        if (req.query.adminStatus) {
            const adminStatusVal = parseInt(req.query.adminStatus as string);
            if (!Number.isNaN(adminStatusVal)) {
                matchFilter.adminStatus = adminStatusVal;
            }
        }

        if (req.query.requesterUserType) {
            const requesterTypeVal = parseInt(req.query.requesterUserType as string);
            if (!Number.isNaN(requesterTypeVal)) {
                if (requesterTypeVal === UserType.GUARD) {
                    // Legacy guard rows may not have requesterUserType set
                    matchFilter.$and = [
                        ...(matchFilter.$and || []),
                        {
                            $or: [
                                { requesterUserType: UserType.GUARD },
                                { requesterUserType: null },
                                { requesterUserType: { $exists: false } },
                            ],
                        },
                    ];
                } else {
                    matchFilter.requesterUserType = requesterTypeVal;
                }
            }
        }

        if (!isAdminActor && (req.query.siteId || req.query.siteManagementId)) {
            const rawSiteId = (req.query.siteManagementId || req.query.siteId) as string;
            if (mongoose.Types.ObjectId.isValid(rawSiteId)) {
                const filterObjId = new mongoose.Types.ObjectId(rawSiteId);
                const supervisorUser = await User.findOne({
                    _id: filterObjId,
                    userType: UserType.SITE_SUPERVISOR,
                    isDeleted: 0,
                })
                    .select("_id")
                    .lean();

                if (supervisorUser) {
                    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                        supervisorUser._id,
                        companyId
                    );
                    matchFilter.siteManagementId = { $in: assignedSiteIds };
                } else {
                    matchFilter.siteManagementId = filterObjId;
                }
            }
        }

        if (companyId || req.query.startDate || req.query.endDate) {
            const companyAttendanceTz = companyId
                ? await getCompanyAttendanceTimezone(String(companyId))
                : "UTC";
            if (req.query.startDate && req.query.endDate) {
                matchFilter.createdAt = {
                    $gte: normalizeJoinDateToStoredInstant(
                        req.query.startDate as string,
                        companyAttendanceTz
                    ),
                    $lte: normalizeCompanyLocalDayEndToStoredInstant(
                        req.query.endDate as string,
                        companyAttendanceTz
                    ),
                };
            } else if (req.query.startDate) {
                matchFilter.createdAt = {
                    $gte: normalizeJoinDateToStoredInstant(
                        req.query.startDate as string,
                        companyAttendanceTz
                    ),
                };
            } else if (req.query.endDate) {
                matchFilter.createdAt = {
                    $lte: normalizeCompanyLocalDayEndToStoredInstant(
                        req.query.endDate as string,
                        companyAttendanceTz
                    ),
                };
            }
        }

        if (search) {
            const searchRegex = new RegExp(search, "i");
            const matchingUsers = await User.find({
                name: searchRegex,
                isDeleted: 0,
            })
                .select("_id")
                .lean();
            const userIds = matchingUsers.map((u) => u._id);
            if (userType === UserType.GUARD) {
                if (!userIds.some((id) => String(id) === String(userId))) {
                    matchFilter.userId = new mongoose.Types.ObjectId();
                }
            } else {
                matchFilter.userId = { $in: userIds };
            }
        }

        const data: any = await AccountDeleteRequest.find(matchFilter)
            .populate({
                path: "userId",
                select: "name userType",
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
                path: "companyActionBy",
                select: "name userType",
            })
            .populate({
                path: "adminActionBy",
                select: "name userType",
            })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const response = data.map((item: any) => {
            const requesterUserType =
                item.requesterUserType ?? item.userId?.userType ?? null;
            return {
                _id: item._id,
                userId: item.userId?._id,
                name: item.userId?.name || "",
                requesterUserType,
                siteManagementId: item.siteManagementId?._id ?? item.siteManagementId,
                siteId: item.siteManagementId?._id ?? item.siteManagementId,
                siteName: item.siteManagementId?.name || "",
                status: item.status,
                companyStatus: item.companyStatus,
                companyActionBy: item.companyActionBy
                    ? {
                          _id: item.companyActionBy._id,
                          name: item.companyActionBy.name,
                          userType: item.companyActionBy.userType,
                      }
                    : null,
                companyRejectReason: item.companyRejectReason,
                siteStatus: item.siteStatus,
                siteActionBy: item.siteActionBy
                    ? {
                          _id: item.siteActionBy._id,
                          name: item.siteActionBy.name,
                          userType: item.siteActionBy.userType,
                      }
                    : null,
                siteRejectReason: item.siteRejectReason,
                adminStatus: item.adminStatus ?? null,
                adminActionBy: item.adminActionBy
                    ? {
                          _id: item.adminActionBy._id,
                          name: item.adminActionBy.name,
                          userType: item.adminActionBy.userType,
                      }
                    : null,
                adminRejectReason: item.adminRejectReason ?? null,
                accountDeleteReason: item.accountDeleteReason || null,
                escalatedAt: item.escalatedAt || null,
                createdAt: item.createdAt,
                canSiteAct:
                    (requesterUserType === UserType.GUARD ||
                        requesterUserType == null) &&
                    item.siteStatus === AccountDeleteRequestStatus.PENDING &&
                    item.companyStatus === AccountDeleteRequestStatus.PENDING &&
                    item.status === AccountDeleteRequestStatus.PENDING,
                canAdminAct:
                    item.adminStatus === AccountDeleteRequestStatus.PENDING &&
                    item.status === AccountDeleteRequestStatus.PENDING &&
                    ADMIN_INBOX_REQUESTER_TYPES.includes(Number(requesterUserType)),
            };
        });

        const total = await AccountDeleteRequest.countDocuments(matchFilter);

        return await preparePaginationResponse(StatusCodes.OK, req, res, response, {
            total,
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
}

async function accountDeleteRequestApprovalReject(req: Request, res: Response) {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const { requestId, status, rejectReason } = req.body;

        const accountDeleteRequest = await AccountDeleteRequest.findById(requestId);

        if (!accountDeleteRequest) {
            return throwError("error.account_delete_request_not_found", StatusCodes.NOT_FOUND);
        }

        if (status === AccountDeleteRequestStatus.REJECTED && !rejectReason?.trim()) {
            return throwError("error.reject_reason_required", StatusCodes.BAD_REQUEST);
        }

        // Never approve/reject own request
        if (String(accountDeleteRequest.userId) === String(userId)) {
            return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
        }

        const requesterType = Number(
            accountDeleteRequest.requesterUserType ?? UserType.GUARD
        );

        let isCompanyActor = false;
        let isSiteActor = false;
        let isAdminActor = false;
        let companyId: any = null;

        if (userType === UserType.ADMIN) {
            isAdminActor =
                accountDeleteRequest.adminStatus != null &&
                ADMIN_INBOX_REQUESTER_TYPES.includes(requesterType);
        } else if (userType === UserType.SUB_ADMIN) {
            // Sub-admin may only act on Company requests (not Sub-admin / own)
            isAdminActor =
                requesterType === UserType.COMPANY &&
                accountDeleteRequest.adminStatus != null;
        } else if (userType === UserType.COMPANY) {
            companyId = await getCompanyId(req);
            isCompanyActor =
                Boolean(accountDeleteRequest.companyId) &&
                accountDeleteRequest.companyId?.toString() === companyId.toString() &&
                (COMPANY_INBOX_REQUESTER_TYPES.includes(requesterType) ||
                    accountDeleteRequest.requesterUserType == null);
        } else if (userType === UserType.COMPANY_ROLE) {
            // Company Role may approve Guard/SM/SS — not peer Company Role deletes
            companyId = await getCompanyId(req);
            isCompanyActor =
                Boolean(accountDeleteRequest.companyId) &&
                accountDeleteRequest.companyId?.toString() === companyId.toString() &&
                (COMPANY_ROLE_ACTABLE_REQUESTER_TYPES.includes(requesterType) ||
                    accountDeleteRequest.requesterUserType == null);
        } else if (userType === UserType.SITE_SUPERVISOR) {
            companyId = await getCompanyId(req);
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                userId,
                companyId
            );
            isSiteActor =
                (requesterType === UserType.GUARD ||
                    accountDeleteRequest.requesterUserType == null) &&
                assignedSiteIds.some(
                    (id) =>
                        String(id) === String(accountDeleteRequest.siteManagementId)
                );
        } else {
            return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
        }

        if (!isCompanyActor && !isSiteActor && !isAdminActor) {
            return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
        }

        if (
            status === AccountDeleteRequestStatus.APPROVED &&
            isCompanyActor &&
            (requesterType === UserType.GUARD ||
                accountDeleteRequest.requesterUserType == null)
        ) {
            const targetCompanyId = accountDeleteRequest.companyId ?? companyId;
            await assertGuardHasNoPendingRequests(
                accountDeleteRequest.userId,
                targetCompanyId
            );
        }

        // ── ADMIN ACTION RULES ───────────────────────────────────────────────
        if (isAdminActor) {
            if (accountDeleteRequest.adminStatus !== AccountDeleteRequestStatus.PENDING) {
                return throwError(
                    "error.company_already_acted_cannot_change",
                    StatusCodes.CONFLICT
                );
            }

            accountDeleteRequest.adminStatus = status;
            accountDeleteRequest.adminActionBy = new mongoose.Types.ObjectId(String(userId));

            if (status === AccountDeleteRequestStatus.REJECTED) {
                accountDeleteRequest.adminRejectReason = rejectReason;
                accountDeleteRequest.status = AccountDeleteRequestStatus.REJECTED;
            } else {
                accountDeleteRequest.adminRejectReason = null;
            }
        }

        // ── SITE ACTION RULES ────────────────────────────────────────────────
        if (isSiteActor) {
            if (accountDeleteRequest.siteStatus === AccountDeleteRequestStatus.ESCALATED) {
                return throwError("user.account_delete_request_escalated", StatusCodes.BAD_REQUEST);
            }

            if (
                accountDeleteRequest.companyId &&
                accountDeleteRequest.companyStatus !== AccountDeleteRequestStatus.PENDING
            ) {
                return throwError(
                    "error.company_already_acted_cannot_change",
                    StatusCodes.BAD_REQUEST
                );
            }

            if (accountDeleteRequest.siteStatus !== AccountDeleteRequestStatus.PENDING) {
                return throwError("attendance.Site_approval_already_acted", StatusCodes.CONFLICT);
            }

            accountDeleteRequest.siteStatus = status;
            accountDeleteRequest.siteActionBy = new mongoose.Types.ObjectId(String(userId));

            if (status === AccountDeleteRequestStatus.REJECTED) {
                accountDeleteRequest.siteRejectReason = rejectReason;
                accountDeleteRequest.status = AccountDeleteRequestStatus.REJECTED;
            } else {
                accountDeleteRequest.siteRejectReason = null;
            }
        }

        // ── COMPANY ACTION RULES ─────────────────────────────────────────────
        if (isCompanyActor) {
            const siteReadyForCompany =
                accountDeleteRequest.siteStatus === AccountDeleteRequestStatus.APPROVED ||
                accountDeleteRequest.siteStatus === AccountDeleteRequestStatus.ESCALATED;

            if (!siteReadyForCompany) {
                return throwError(
                    "user.account_delete_request_pending_site_approval",
                    StatusCodes.BAD_REQUEST
                );
            }

            if (accountDeleteRequest.companyStatus !== AccountDeleteRequestStatus.PENDING) {
                return throwError(
                    "error.company_already_acted_cannot_change",
                    StatusCodes.CONFLICT
                );
            }

            accountDeleteRequest.companyStatus = status;
            accountDeleteRequest.companyActionBy = new mongoose.Types.ObjectId(String(userId));

            if (status === AccountDeleteRequestStatus.REJECTED) {
                accountDeleteRequest.companyRejectReason = rejectReason;
                accountDeleteRequest.status = AccountDeleteRequestStatus.REJECTED;
            } else {
                accountDeleteRequest.companyRejectReason = null;
            }
        }

        const isCompanyApproved =
            isCompanyActor &&
            accountDeleteRequest.companyStatus === AccountDeleteRequestStatus.APPROVED;

        const isAdminApproved =
            isAdminActor &&
            accountDeleteRequest.adminStatus === AccountDeleteRequestStatus.APPROVED;

        const actor = isAdminActor
            ? userType === UserType.ADMIN
                ? "Admin"
                : "Sub-admin"
            : isCompanyActor
              ? "Company"
              : "Site Supervisor";

        if (isAdminApproved) {
            accountDeleteRequest.status = AccountDeleteRequestStatus.APPROVED;

            if (requesterType === UserType.COMPANY) {
                await softDeleteCompanyAccountCascade({
                    companyUserId: accountDeleteRequest.userId,
                    performedBy: userId,
                });
            } else {
                await softDeleteAccountDeleteTarget({
                    userId: accountDeleteRequest.userId,
                    performedBy: userId,
                    companyId: accountDeleteRequest.companyId,
                });
            }

            await sendNotification({
                title: "Account Deletion Approved",
                message: `Your account deletion request has been approved by ${actor}. Your account has been deleted.`,
                senderId: userId,
                recipientId: accountDeleteRequest.userId,
                notificationType: NotificationType.ACCOUNT_DELETE_APPROVED,
            });
        } else if (isCompanyApproved) {
            accountDeleteRequest.status = AccountDeleteRequestStatus.APPROVED;

            await softDeleteAccountDeleteTarget({
                userId: accountDeleteRequest.userId,
                performedBy: userId,
                companyId: accountDeleteRequest.companyId,
            });

            await sendNotification({
                title: "Account Deletion Approved",
                message: `Your account deletion request has been approved by ${actor}. Your account has been deleted.`,
                senderId: userId,
                recipientId: accountDeleteRequest.userId,
                notificationType: NotificationType.ACCOUNT_DELETE_APPROVED,
            });
        } else if (isSiteActor && status === AccountDeleteRequestStatus.APPROVED) {
            if (accountDeleteRequest.companyId) {
                const guardUser = await User.findById(accountDeleteRequest.userId)
                    .select("name")
                    .lean();
                await notifyCompanyAccountDeleteInbox({
                    companyId: String(accountDeleteRequest.companyId),
                    senderId: String(userId),
                    title: "Account Deletion Request",
                    message: `A site-approved account deletion request for ${guardUser?.name || "Employee"} is ready for company review.`,
                    notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
                    siteManagementId: accountDeleteRequest.siteManagementId
                        ? String(accountDeleteRequest.siteManagementId)
                        : undefined,
                });
            }
        } else if (status === AccountDeleteRequestStatus.REJECTED) {
            await sendNotification({
                title: "Account Deletion Rejected",
                message: `Your account deletion request was rejected by ${actor}. Reason: ${rejectReason}`,
                senderId: userId,
                recipientId: accountDeleteRequest.userId,
                notificationType: NotificationType.ACCOUNT_DELETE_REJECTED,
                rejectionReason: rejectReason,
            });
        }

        await accountDeleteRequest.save();

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "user.account_delete_request_updated_successfully"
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

async function deleteAccountRequest(req: Request, res: Response) {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const { requestId } = req.body;

        if (!ACCOUNT_DELETE_REQUEST_ONLY_TYPES.includes(userType)) {
            return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
        }

        const accountDeleteRequest = await AccountDeleteRequest.findOne({
            _id: requestId,
            userId,
            isDeleted: 0,
        });

        if (!accountDeleteRequest) {
            return throwError(
                "error.account_delete_request_already_deleted",
                StatusCodes.BAD_REQUEST
            );
        }

        if (accountDeleteRequest.userId.toString() !== userId.toString()) {
            return throwError(
                "error.you_are_not_authorized_to_delete_this_request",
                StatusCodes.FORBIDDEN
            );
        }

        const requesterType = Number(
            accountDeleteRequest.requesterUserType ?? userType
        );

        if (
            requesterType === UserType.COMPANY ||
            requesterType === UserType.SUB_ADMIN
        ) {
            if (accountDeleteRequest.adminStatus !== AccountDeleteRequestStatus.PENDING) {
                return throwError(
                    "error.company_already_acted_cannot_delete_request",
                    StatusCodes.BAD_REQUEST
                );
            }
        } else if (
            accountDeleteRequest.companyStatus !== AccountDeleteRequestStatus.PENDING
        ) {
            return throwError(
                "error.company_already_acted_cannot_delete_request",
                StatusCodes.BAD_REQUEST
            );
        }

        accountDeleteRequest.isDeleted = 1;
        await accountDeleteRequest.save();

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "user.account_delete_request_deleted"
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

function validateTokenData(
    tokenType: number,
    requestType: number,
    verifyType: number,
    isOldVerified: boolean,
    flags: { isEmailVerified: boolean; isMobileVerified: boolean }
) {
    if (verifyType !== tokenVerificationType.VERIFY_OLD_CREDS)
        throwError("auth.invalid_token", StatusCodes.UNPROCESSABLE_ENTITY);

    if (!isOldVerified) throwError("validation.creds_not_verified", StatusCodes.UNPROCESSABLE_ENTITY);

    if (tokenType !== requestType) throwError("auth.invalid_type", StatusCodes.UNPROCESSABLE_ENTITY);

    if (tokenType === 1 && !flags.isMobileVerified)
        throwError("auth.mobile_not_verified", StatusCodes.BAD_REQUEST);

    if (tokenType === 2 && !flags.isEmailVerified)
        throwError("auth.email_not_verified", StatusCodes.BAD_REQUEST);
}

export default {
    getProfile,
    updatePersonalDetails,
    sendOtpToOldCredential,
    changeCredential,
    deleteAccount,
    accountDeleteRequest,
    accountDeleteRequestApprovalReject,
    getAccountDeleteRequestList,
    deleteAccountRequest
};
