import { Request, Response } from "express";
import { prepareErrorResponse, prepareSuccessResponse, preparePaginationResponse } from "../../utils/handler/responseHandler";
import { User } from "../../models/userModel";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { generateOtpToken } from "../../utils/helper/otpHelper";
import { checkAvailable, getCompanyAttendanceTimezone, getCompanyId, checkGuardPendingRequests, checkSitePendingRequests } from "../../utils/helper/userHelper";
import {
    AccountDeleteRequestStatus,
    ChatStopReason,
    NotificationType,
    tokenVerificationType,
    UserType,
} from "../../utils/enum";
import { ChangeCredentialPayload, UserPayload } from "../../utils/interface/user";
import redisClient, {
    invalidateAllUserTokens,
    safeDecrement,
} from "../../utils/helper/redisHelper";
import { Company } from "../../models/companyModel";
import { Guard } from "../../models/guardModel";
import { Salary } from "../../models/salaryModel";
import { CompnaySetting } from "../../models/SettingModel";
import { getUnreadNotificationCount } from "../../utils/helper/notificationHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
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
import { softDeleteGraceConfigsForOwner } from "../../services/graceConfigService";
import { handleUserLifecycleStopForChat } from "../../utils/helper/chatSiteChangeHelper";
import { io } from "../../server";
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

// Delete Account
async function deleteAccount(req: Request, res: Response) {
    try {
        const { _id: userId } = req.user as UserPayload;
        const user = await User.findOne({ _id: userId, isActive: 1, isDeleted: 0 });

        if (!user) {
            return await prepareErrorResponse(req, res, "user.user_not_found", StatusCodes.NOT_FOUND);
        }

        const usersToLogout: string[] = [];

        switch (user.userType) {
            case UserType.COMPANY: {
                const relatedUsers = await User.find({
                    $or: [{ _id: user._id }, { companyId: user._id }],
                    isDeleted: 0,
                }).select("_id");

                await User.updateMany(
                    {
                        _id: { $in: relatedUsers.map((u) => u._id) },
                    },
                    {
                        $set: {
                            isActive: 2,
                        },
                    }
                );

                usersToLogout.push(...relatedUsers.map((u) => u._id.toString()));
                break;
            }

            case UserType.SITE_MANAGEMENT:
            case UserType.SITE_SUPERVISOR:
            case UserType.GUARD:
            case UserType.COMPANY_ROLE:
                user.isActive = 2;
                await user.save();
                usersToLogout.push(user._id.toString());
                break;
        }

        // Respond first so the client gets success before socket force-logout redirects.
        const successResponse = await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "user.account_deleted"
        );

        // Delay logout slightly so the HTTP success response reaches the client first.
        setTimeout(() => {
            void Promise.all(
                usersToLogout.map(async (id) => {
                    await emitForceLogout(id, "Your account has been deleted");
                    await invalidateAllUserTokens(id);
                })
            );
        }, 300);

        return successResponse;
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

        const pendingAccountDeleteRequest = await AccountDeleteRequest.findOne({
            userId: user._id,
            status: AccountDeleteRequestStatus.PENDING,
            isDeleted: 0,
        });

        if (pendingAccountDeleteRequest) {
            return throwError("user.account_delete_request_already_pending", StatusCodes.BAD_REQUEST);
        }

        if (user.userType === UserType.GUARD) {
            const guard = await Guard.findOne({ user: user._id });
            if (guard) {
                const { companyId, siteManagementId } = guard;
                const deleteReason = req.body.accountDeleteReson;
                // Resolve supervisors at notify time only — not stored on the request.
                const siteSupervisorIds = siteManagementId
                    ? await getSiteSupervisorUserIdsForSite(siteManagementId, companyId)
                    : [];

                if (companyId || siteManagementId) {
                    // No site supervisor for this site → escalate immediately so company can act
                    const escalateToCompany =
                        Boolean(companyId) && siteSupervisorIds.length === 0;
                    const now = new Date();

                    const deleteRequest = new AccountDeleteRequest({
                        userId: user._id,
                        companyId: companyId || null,
                        siteManagementId: siteManagementId || null,
                        accountDeleteReason: deleteReason || null,
                        companyStatus: AccountDeleteRequestStatus.PENDING,
                        siteStatus: escalateToCompany
                            ? AccountDeleteRequestStatus.ESCALATED
                            : AccountDeleteRequestStatus.PENDING,
                        status: AccountDeleteRequestStatus.PENDING,
                        ...(escalateToCompany ? { escalatedAt: now } : {}),
                    });
                    await deleteRequest.save();

                    if (escalateToCompany) {
                        await sendNotification({
                            title: "Account Deletion Request Escalated",
                            message: `An account deletion request for employee ${user.name || "Employee"} has been escalated to the company (no site supervisor assigned).`,
                            senderId: String(siteManagementId || user._id),
                            recipientId: String(companyId),
                            notificationType: NotificationType.ACCOUNT_DELETE_ESCALATED,
                            siteManagementId: siteManagementId || undefined,
                        });
                    } else {
                        // Notify site side only — company sees after site approve or threshold escalation
                        const notifyMessage = `Guard ${user.name || "User"} has requested account deletion.`;
                        const notifyRecipients = [
                            ...(siteManagementId ? [siteManagementId] : []),
                            ...siteSupervisorIds,
                        ];
                        const uniqueRecipients = [
                            ...new Set(notifyRecipients.map((id) => String(id))),
                        ];

                        const supervisorIdSet = new Set(
                            siteSupervisorIds.map((id) => String(id))
                        );
                        for (const recipientId of uniqueRecipients) {
                            await sendNotification({
                                title: "Account Deletion Request",
                                message: notifyMessage,
                                senderId: user._id,
                                recipientId,
                                notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
                                siteManagementId,
                                siteSupervisorId: supervisorIdSet.has(String(recipientId))
                                    ? recipientId
                                    : undefined,
                            });
                        }
                    }
                }
            }
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "user.account_deleted_request");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Get list of account delete requests for company/site
async function getAccountDeleteRequestList(req: Request, res: Response) {
    try {
        const { _id: userId, userType } = req.user as UserPayload;

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;
        const search = (req.query.search as string)?.trim();

        const companyId: any = await getCompanyId(req);
        const isCompanyActor =
            userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

        const matchFilter: any = { isDeleted: 0 };

        switch (userType) {
            case UserType.COMPANY:
            case UserType.COMPANY_ROLE:
                matchFilter.companyId = companyId;
                // Company only sees site-approved or escalated requests (profile-update parity)
                matchFilter.siteStatus = {
                    $in: [
                        AccountDeleteRequestStatus.APPROVED,
                        AccountDeleteRequestStatus.ESCALATED,
                    ],
                };
                break;

            case UserType.SITE_MANAGEMENT:
                matchFilter.siteManagementId = userId;
                break;

            case UserType.SITE_SUPERVISOR: {
                const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                    userId,
                    companyId
                );
                matchFilter.siteManagementId = { $in: assignedSiteIds };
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
                } else {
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

        if (req.query.siteId || req.query.siteManagementId) {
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

        const companyAttendanceTz = await getCompanyAttendanceTimezone(String(companyId));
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

        let query = AccountDeleteRequest.find(matchFilter)
            .populate({
                path: "userId",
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
                path: "companyActionBy",
                select: "name userType",
            })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const data: any = await query;

        const response = data.map((item: any) => ({
            _id: item._id,
            userId: item.userId?._id,
            name: item.userId?.name || "",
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
            accountDeleteReason: item.accountDeleteReason || null,
            escalatedAt: item.escalatedAt || null,
            createdAt: item.createdAt,
            canSiteAct:
                item.siteStatus === AccountDeleteRequestStatus.PENDING &&
                item.companyStatus === AccountDeleteRequestStatus.PENDING &&
                item.status === AccountDeleteRequestStatus.PENDING,
        }));

        const total = await AccountDeleteRequest.countDocuments(matchFilter);

        return await preparePaginationResponse(StatusCodes.OK,
            req,
            res,
            response,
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
}

async function accountDeleteRequestApprovalReject(req: Request, res: Response) {
    try {
        const { _id: userId, userType } = req.user as UserPayload;
        const { requestId, status, rejectReason } = req.body;
        const companyId: any = await getCompanyId(req);

        const accountDeleteRequest = await AccountDeleteRequest.findById(requestId);

        if (!accountDeleteRequest) {
            return throwError("error.account_delete_request_not_found", StatusCodes.NOT_FOUND);
        }

        if (status === AccountDeleteRequestStatus.REJECTED && !rejectReason?.trim()) {
            return throwError("error.reject_reason_required", StatusCodes.BAD_REQUEST);
        }

        let isCompanyActor = false;
        let isSiteActor = false;

        if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
            isCompanyActor = accountDeleteRequest.companyId?.toString() === companyId.toString();
        } else if (userType === UserType.SITE_SUPERVISOR) {
            const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                userId,
                companyId
            );
            isSiteActor = assignedSiteIds.some(
                (id) =>
                    String(id) === String(accountDeleteRequest.siteManagementId)
            );
        } else {
            return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
        }

        if (!isCompanyActor && !isSiteActor) {
            return throwError("error.you_are_not_authorized", StatusCodes.FORBIDDEN);
        }

        if (status === AccountDeleteRequestStatus.APPROVED) {
            const targetCompanyId = accountDeleteRequest.companyId ?? companyId;
            await assertGuardHasNoPendingRequests(
                accountDeleteRequest.userId,
                targetCompanyId
            );
        }

        // ── SITE ACTION RULES ────────────────────────────────────────────────
        if (isSiteActor) {
            if (accountDeleteRequest.siteStatus === AccountDeleteRequestStatus.ESCALATED) {
                return throwError("user.account_delete_request_escalated", StatusCodes.BAD_REQUEST);
            }

            if (accountDeleteRequest.companyId && accountDeleteRequest.companyStatus !== AccountDeleteRequestStatus.PENDING) {
                return throwError( "error.company_already_acted_cannot_change", StatusCodes.BAD_REQUEST );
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
                return throwError("error.company_already_acted_cannot_change", StatusCodes.CONFLICT);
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

        // ── FINAL STATUS CHECK ───────────────────────────────────────────────
        // Final delete is company-driven. Site supervisor only updates siteStatus.
        const isCompanyApproved =
            isCompanyActor &&
            accountDeleteRequest.companyStatus === AccountDeleteRequestStatus.APPROVED;

        const actor = isCompanyActor ? "Company" : "Site Supervisor";

        if (isCompanyApproved) {
            accountDeleteRequest.status = AccountDeleteRequestStatus.APPROVED;

            const targetUser = await User.findById(accountDeleteRequest.userId);
            if (targetUser && targetUser.isDeleted === 0) {
                const ownerCompanyId = targetUser.companyId || accountDeleteRequest.companyId;
                if (ownerCompanyId && targetUser.userType === UserType.GUARD) {
                    await softDeleteGraceConfigsForOwner({
                        companyId: ownerCompanyId,
                        guardId: targetUser._id,
                        updatedBy: userId,
                    });
                } else if (ownerCompanyId && targetUser.userType === UserType.SITE_MANAGEMENT) {
                    await softDeleteGraceConfigsForOwner({
                        companyId: ownerCompanyId,
                        siteManagmentId: targetUser._id,
                        updatedBy: userId,
                    });
                }

                targetUser.isActive = 2;
                targetUser.isDeleted = 1;
                targetUser.deletedAt = new Date();
                await targetUser.save();

                if (targetUser.userType === UserType.GUARD) {
                    await checkGuardPendingRequests(targetUser._id.toString());
                }

                if (targetUser._id) {
                    await handleUserLifecycleStopForChat({
                        userId: targetUser._id.toString(),
                        stopReason: ChatStopReason.USER_DELETED,
                        io,
                    });
                    emitForceLogout(targetUser._id.toString());
                    await invalidateAllUserTokens(targetUser._id.toString());

                    // Close pending support tickets and complaints for guard or site
                    if (targetUser.userType === UserType.GUARD) {
                        await checkGuardPendingRequests(targetUser._id.toString());
                    } else if (targetUser.userType === UserType.SITE_SUPERVISOR) {
                        await checkSitePendingRequests(targetUser._id.toString());
                    }
                }
            }

            await sendNotification({
                title: "Account Deletion Approved",
                message: `Your account deletion request has been approved by ${actor}. Your account has been deleted.`,
                senderId: userId,
                recipientId: accountDeleteRequest.userId,
                notificationType: NotificationType.ACCOUNT_DELETE_APPROVED,
            });
        } else if (isSiteActor && status === AccountDeleteRequestStatus.APPROVED) {
            // Site approved — notify company that the request is ready for company action
            if (accountDeleteRequest.companyId) {
                const guardUser = await User.findById(accountDeleteRequest.userId).select("name").lean();
                await sendNotification({
                    title: "Account Deletion Request",
                    message: `A site-approved account deletion request for ${guardUser?.name || "Employee"} is ready for company review.`,
                    senderId: userId,
                    recipientId: accountDeleteRequest.companyId,
                    notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
                    siteManagementId: accountDeleteRequest.siteManagementId || undefined,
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

        // Only Guard can delete request
        if (userType !== UserType.GUARD) {
            return throwError( "error.you_are_not_authorized", StatusCodes.FORBIDDEN );
        }

        const accountDeleteRequest = await AccountDeleteRequest.findOne({ _id: requestId, userId: userId, isDeleted: 0 });

        if (!accountDeleteRequest) {
            return throwError("error.account_delete_request_already_deleted", StatusCodes.BAD_REQUEST);
        }

        if (accountDeleteRequest.isDeleted === 1) {
            return throwError(
                "error.account_delete_request_already_deleted",
                StatusCodes.BAD_REQUEST
            );
        }

        // Guard can delete only own request
        if (accountDeleteRequest.userId.toString() !== userId.toString()) {
            return throwError("error.you_are_not_authorized_to_delete_this_request", StatusCodes.FORBIDDEN);
        }

        // Company/Supervisor has already taken action
        if (
            accountDeleteRequest.companyStatus !==
            AccountDeleteRequestStatus.PENDING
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
        return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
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
