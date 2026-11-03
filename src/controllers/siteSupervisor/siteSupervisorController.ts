import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { User } from "../../models/userModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { Document, UserDocumentType } from "../../models/documentModel";
import { CompanyLeavePolicy } from "../../models/companyLeavePolicyModel";
import { Country } from "../../models/countriesModel";
import { State } from "../../models/statesModel";
import { City } from "../../models/citiesModel";
import { PayrollSetting } from "../../models/payrollSettingModel";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { ChatStopReason, UserType } from "../../utils/enum";
import { Company } from "../../models/companyModel";
import { sendEmailAndPwdUser } from "../../email";
import { UserPayload } from "../../utils/interface/user";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { normalizeJoinDateToStoredInstant } from "../../utils/helper/attendanceDateHelper";
import { normalizeWeekOffDays } from "../../utils/helper/weekOffDaysHelper";
import { invalidateAllUserTokens } from "../../utils/helper/redisHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
import uploadHelper from "../../utils/helper/uploadHelper";
import countriesController from "../common/countriesController";
import { extractAddressFields, resolvePresentAddress } from "../guard/guardController";
import {
    generateUniqueSupervisorNumber,
    supervisorNumberExistsInCompany,
} from "../../utils/helper/siteSupervisorHelper";
import {
    handleSiteSupervisorReassignedForChat,
    handleSiteSupervisorUnassignedForChat,
    handleUserLifecycleStopForChat,
    handleUserReactivatedForChat,
} from "../../utils/helper/chatSiteChangeHelper";
import {
    createAssignmentFromPolicy,
    hasPendingLeaves,
} from "../../services/guardLeavePolicyService";
import { io } from "../../server";

const optionalTrimmed = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
};

const optionalDate = (value: unknown): Date | null => {
    if (value === undefined || value === null || value === "") return null;
    const parsed = value instanceof Date ? value : new Date(String(value));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const resolveMobile = (mobile: unknown): string | null =>
    typeof mobile === "string" && mobile.trim().replace(/^\+\d+\s*/, "").replace(/\D/g, "").length > 0
        ? mobile.trim()
        : null;

const toSiteObjectIds = (siteIds: unknown): Types.ObjectId[] =>
    [...new Set((Array.isArray(siteIds) ? siteIds : []).map(String))]
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

async function validateLocationIds(body: Record<string, any>, fallback?: { countryId?: any; stateId?: any }) {
    const { countryId, stateId, cityId, nationality, presentAddressCountryId, presentAddressStateId, presentAddressCityId } =
        body;
    if (countryId) await countriesController.getCountryById(countryId);
    if (stateId) await countriesController.getStateById(countryId || fallback?.countryId, stateId);
    if (cityId) await countriesController.getCityById(countryId || fallback?.countryId, stateId || fallback?.stateId, cityId);
    if (nationality) await countriesController.getCountryById(nationality);
    if (presentAddressCountryId) await countriesController.getCountryById(presentAddressCountryId);
    if (presentAddressStateId) await countriesController.getStateById(presentAddressCountryId, presentAddressStateId);
    if (presentAddressCityId)
        await countriesController.getCityById(presentAddressCountryId, presentAddressStateId, presentAddressCityId);
}

/**
 * Uses the entered Site Supervisor Id when present.
 * On create (or when the record has none), generates SS + 6 digits unique per company.
 * On update, an empty value keeps the existing id.
 */
async function resolveSupervisorNumber(
    companyId: Types.ObjectId,
    input: unknown,
    options?: { excludeUserId?: string; existingNumber?: string | null }
): Promise<string> {
    const provided = optionalTrimmed(input);
    if (provided) {
        if (await supervisorNumberExistsInCompany(companyId, provided, options?.excludeUserId)) {
            return throwError("siteSupervisor.Supervisor_number_already_exists", StatusCodes.BAD_REQUEST);
        }
        return provided;
    }

    const existing = options?.existingNumber?.trim();
    if (existing) return existing;

    return generateUniqueSupervisorNumber(companyId, options?.excludeUserId);
}

/** Supervisor profile fields shared by create and update. */
function buildProfileFields(body: Record<string, any>, supervisorNumber: string) {
    const civilId = optionalTrimmed(body.civilId);
    const passportNumber = optionalTrimmed(body.passportNumber);
    const drivingLicence = optionalTrimmed(body.drivingLicence);
    const presentAddress = resolvePresentAddress(body);

    return {
        siteManagementIds: toSiteObjectIds(body.siteManagementIds),
        supervisorNumber,
        gender: body.gender,
        dateOfBirth: body.dateOfBirth,
        height: optionalTrimmed(body.height) ?? undefined,
        weight: optionalTrimmed(body.weight) ?? undefined,
        notes: optionalTrimmed(body.notes) ?? undefined,
        nationality: body.nationality,
        civilId,
        civilIdExpiryDate: civilId ? optionalDate(body.civilIdExpiryDate) : null,
        passportNumber,
        passportExpiryDate: passportNumber ? optionalDate(body.passportExpiryDate) : null,
        drivingLicence,
        drivingLicenceExpiryDate: drivingLicence ? optionalDate(body.drivingLicenceExpiryDate) : null,
        ...(presentAddress !== undefined ? { presentAddress } : {}),
        presentAddressCountryId: body.presentAddressCountryId || null,
        presentAddressStateId: body.presentAddressStateId || null,
        presentAddressCityId: body.presentAddressCityId || null,
        isPresentSameAsPermanent: Boolean(body.isPresentSameAsPermanent),
        qualification: optionalTrimmed(body.qualification),
        experience:
            body.experience !== undefined && body.experience !== null && body.experience !== ""
                ? Number(body.experience)
                : null,
        leavePolicyId: body.leavePolicyId || null,
        weekOffDays: normalizeWeekOffDays(body.weekOffDays),
    };
}

async function findCompanySiteSupervisor(siteSupervisorId: unknown, companyId: Types.ObjectId | string) {
    if (!siteSupervisorId || !Types.ObjectId.isValid(String(siteSupervisorId))) {
        return throwError("siteSupervisor.Invalid_site_supervisor_id", StatusCodes.BAD_REQUEST);
    }
    const user = await User.findOne({
        _id: siteSupervisorId,
        companyId,
        userType: UserType.SITE_SUPERVISOR,
        isDeleted: 0,
    });
    if (!user) return throwError("siteSupervisor.Site_supervisor_not_found", StatusCodes.NOT_FOUND);
    return user;
}

async function createSiteSupervisor(req: Request, res: Response) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
        const { _id: addedBy } = req.user as UserPayload;
        const companyId = new Types.ObjectId(String(await getCompanyId(req)));
        const body = req.body;

        await validateLocationIds(body);
        const supervisorNumber = await resolveSupervisorNumber(companyId, body.supervisorNumber);

        const [user] = await User.create(
            [
                {
                    name: body.name?.trim(),
                    email: optionalTrimmed(body.email),
                    mobile: resolveMobile(body.mobile),
                    profileImage: body.profileImage || null,
                    userType: UserType.SITE_SUPERVISOR,
                    password: bcryptPassword(body.password),
                    companyId,
                    countryId: body.countryId,
                    stateId: body.stateId || null,
                    cityId: body.cityId || null,
                    address: {
                        fullAddress: body.address,
                        city: body.city,
                        state: body.state,
                        country: body.country,
                    },
                },
            ],
            { session }
        );

        if (Array.isArray(body.siteSupervisorDocument) && body.siteSupervisorDocument.length > 0) {
            await uploadHelper.createDocumentsWithSession(
                body.siteSupervisorDocument,
                user._id,
                UserDocumentType.SITE_SUPERVISOR,
                session
            );
        }

        const attendanceTz = await getCompanyAttendanceTimezone(companyId.toString());
        const profileFields = buildProfileFields(body, supervisorNumber);
        await SiteSupervisor.create(
            [
                {
                    ...profileFields,
                    user: user._id,
                    addedBy,
                    companyId,
                    joinDate: normalizeJoinDateToStoredInstant(body.joinDate, attendanceTz),
                },
            ],
            { session }
        );

        if (profileFields.leavePolicyId) {
            await createAssignmentFromPolicy(
                user._id.toString(),
                companyId.toString(),
                String(profileFields.leavePolicyId),
                session
            );
        }

        // Same default payroll setting as Employee create flow
        await PayrollSetting.create(
            [
                {
                    assigneeId: user._id,
                    company: companyId,
                    basicWage: 0,
                    grossWage: 0,
                    netWage: 0,
                    pfContribution: 0,
                    pfContributionType: 2,
                    bankDetails: {
                        accountNumber: "",
                        accountHolderName: "",
                        bankName: "",
                        swiftCode: "",
                    },
                },
            ],
            { session }
        );

        await session.commitTransaction();
        const supervisorEmail = optionalTrimmed(body.email);
        if (supervisorEmail && body.password) {
            const findCmp: any = await Company.findOne({
                company: companyId,
                isDeleted: 0,
            }).populate({ path: "company", select: "email" });
            await sendEmailAndPwdUser(
                supervisorEmail,
                body.password,
                body.name?.trim(),
                findCmp?.companyName,
                findCmp?.company?.email,
                UserType.SITE_SUPERVISOR
            );
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "siteSupervisor.Site_supervisor_created");
    } catch (error: any) {
        if (session.inTransaction()) await session.abortTransaction();
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    } finally {
        session.endSession();
    }
}

async function getAllSiteSupervisors(req: Request, res: Response) {
    try {
        const { userType, _id: loggedInUserId } = req.user as UserPayload;
        const companyId = new Types.ObjectId(String(await getCompanyId(req)));
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const isActive = req.query.isActive as string;
        const siteIdParam = (req.query.siteId as string)?.trim();

        const matchStage: Record<string, any> = {
            userType: UserType.SITE_SUPERVISOR,
            companyId,
            isDeleted: 0,
        };
        if (isActive === "1" || isActive === "2") matchStage.isActive = +isActive;

        const pipeline: any[] = [
            { $match: matchStage },
            {
                $lookup: {
                    from: SiteSupervisor.collection.name,
                    localField: "_id",
                    foreignField: "user",
                    as: "profile",
                },
            },
            { $unwind: { path: "$profile", preserveNullAndEmptyArrays: true } },
        ];

        // Site management: only supervisors assigned to this site
        if (userType === UserType.SITE_MANAGEMENT) {
            pipeline.push({
                $match: {
                    "profile.siteManagementIds": new Types.ObjectId(String(loggedInUserId)),
                },
            });
        } else if (
            siteIdParam &&
            Types.ObjectId.isValid(siteIdParam) &&
            [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)
        ) {
            pipeline.push({
                $match: {
                    "profile.siteManagementIds": new Types.ObjectId(siteIdParam),
                },
            });
        }

        if (search) {
            const searchRegex = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
            pipeline.push({
                $match: {
                    $or: [
                        { name: searchRegex },
                        { email: searchRegex },
                        { mobile: searchRegex },
                        { "profile.supervisorNumber": searchRegex },
                    ],
                },
            });
        }

        pipeline.push({
            $facet: {
                data: [
                    { $sort: { createdAt: -1 } },
                    ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
                    {
                        $lookup: {
                            from: User.collection.name,
                            let: {
                                siteManagementIds: { $ifNull: ["$profile.siteManagementIds", []] },
                            },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: { $in: ["$_id", "$$siteManagementIds"] },
                                        isDeleted: 0,
                                    },
                                },
                                { $project: { _id: 1, name: 1 } },
                            ],
                            as: "sites",
                        },
                    },
                    {
                        $project: {
                            name: 1,
                            email: 1,
                            mobile: 1,
                            profileImage: 1,
                            isActive: 1,
                            createdAt: 1,
                            supervisorNumber: "$profile.supervisorNumber",
                            joinDate: "$profile.joinDate",
                            sites: 1,
                        },
                    },
                ],
                total: [{ $count: "count" }],
            },
        });

        const result = await User.aggregate(pipeline);
        const data = result[0]?.data || [];
        const total = result[0]?.total[0]?.count || 0;
        return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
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

async function getSiteSupervisorById(req: Request, res: Response) {
    try {
        const { userType, _id: loggedInUserId } = req.user as UserPayload;
        const companyId = new Types.ObjectId(String(await getCompanyId(req)));
        const user = await findCompanySiteSupervisor(req.query.siteSupervisorId, companyId);
        const profile = await SiteSupervisor.findOne({ user: user._id }).lean();

        if (userType === UserType.SITE_MANAGEMENT) {
            const isAssignedToSite = (profile?.siteManagementIds ?? []).some(
                (siteId) => String(siteId) === String(loggedInUserId)
            );
            if (!isAssignedToSite) {
                return throwError("auth.unauthorized_access", StatusCodes.FORBIDDEN);
            }
        }

        const [sites, leavePolicy, nationality, country, state, city, presentCountry, presentState, presentCity, documents] =
            await Promise.all([
                User.find({ _id: { $in: profile?.siteManagementIds ?? [] }, isDeleted: 0 })
                    .select("_id name isActive")
                    .lean(),
                profile?.leavePolicyId
                    ? CompanyLeavePolicy.findById(profile.leavePolicyId).select("_id policyName").lean()
                    : null,
                profile?.nationality ? Country.findById(profile.nationality).select("name nationality").lean() : null,
                user.countryId ? Country.findById(user.countryId).select("name").lean() : null,
                user.stateId ? State.findById(user.stateId).select("name").lean() : null,
                user.cityId ? City.findById(user.cityId).select("name").lean() : null,
                profile?.presentAddressCountryId ? Country.findById(profile.presentAddressCountryId).select("name").lean() : null,
                profile?.presentAddressStateId ? State.findById(profile.presentAddressStateId).select("name").lean() : null,
                profile?.presentAddressCityId ? City.findById(profile.presentAddressCityId).select("name").lean() : null,
                Document.find({ user: user._id, type: UserDocumentType.SITE_SUPERVISOR, isDeleted: 0 }).lean(),
            ]);

        const data = {
            _id: user._id,
            name: user.name,
            email: user.email,
            mobile: user.mobile,
            profileImage: user.profileImage,
            address: user.address,
            isActive: user.isActive,
            createdAt: (user as any).createdAt,
            countryId: user.countryId,
            stateId: user.stateId,
            cityId: user.cityId,
            permanentAddressLocation: { country: country?.name, state: state?.name, city: city?.name },
            presentAddressLocation: { country: presentCountry?.name, state: presentState?.name, city: presentCity?.name },
            nationalityDisplay: (nationality as any)?.nationality || nationality?.name,
            supervisor: profile
                ? {
                      supervisorNumber: profile.supervisorNumber,
                      gender: profile.gender,
                      dateOfBirth: profile.dateOfBirth,
                      height: profile.height,
                      weight: profile.weight,
                      joinDate: profile.joinDate,
                      notes: profile.notes,
                      nationality: profile.nationality,
                      civilId: profile.civilId,
                      civilIdExpiryDate: profile.civilIdExpiryDate,
                      passportNumber: profile.passportNumber,
                      passportExpiryDate: profile.passportExpiryDate,
                      drivingLicence: profile.drivingLicence,
                      drivingLicenceExpiryDate: profile.drivingLicenceExpiryDate,
                      presentAddress: profile.presentAddress,
                      presentAddressCountryId: profile.presentAddressCountryId,
                      presentAddressStateId: profile.presentAddressStateId,
                      presentAddressCityId: profile.presentAddressCityId,
                      isPresentSameAsPermanent: profile.isPresentSameAsPermanent,
                      qualification: profile.qualification,
                      experience: profile.experience,
                      leavePolicyId: profile.leavePolicyId,
                      weekOffDays: profile.weekOffDays,
                      siteManagementIds: sites.map((site) => site._id),
                  }
                : null,
            sites,
            leavePolicy,
            documents,
        };

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "siteSupervisor.Site_supervisor_fetched", data);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function updateSiteSupervisor(req: Request, res: Response) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
        const companyId = new Types.ObjectId(String(await getCompanyId(req)));
        const body = req.body;
        const user = await findCompanySiteSupervisor(body.siteSupervisorId, companyId);
        const userId = user._id as Types.ObjectId;

        await validateLocationIds(body, { countryId: user.countryId, stateId: user.stateId });

        const originalEmail = user.email;
        const originalMobile = user.mobile;
        const email = optionalTrimmed(body.email);
        const mobile = resolveMobile(body.mobile);

        const addressFields = extractAddressFields(body);
        const userUpdate: Record<string, unknown> = {
            name: body.name?.trim(),
            email,
            mobile,
            countryId: body.countryId,
            stateId: body.stateId || null,
            cityId: body.cityId || null,
            ...(Object.keys(addressFields).length
                ? { address: { ...((user.address as any)?.toObject?.() ?? user.address ?? {}), ...addressFields } }
                : {}),
        };
        if (body.profileImage !== undefined) userUpdate.profileImage = body.profileImage || null;

        await User.updateOne({ _id: userId }, { $set: userUpdate }, { session });

        if (Array.isArray(body.siteSupervisorDocument) && body.siteSupervisorDocument.length > 0) {
            await uploadHelper.createDocumentsWithSession(
                body.siteSupervisorDocument,
                userId,
                UserDocumentType.SITE_SUPERVISOR,
                session
            );
        }
        if (Array.isArray(body.removeDocument) && body.removeDocument.length > 0) {
            await uploadHelper.removeDocumentsWithSession(
                body.removeDocument,
                userId.toString(),
                UserDocumentType.SITE_SUPERVISOR,
                session
            );
        }

        const attendanceTz = await getCompanyAttendanceTimezone(companyId.toString());
        const existingProfile = await SiteSupervisor.findOne({ user: userId })
            .select("supervisorNumber siteManagementIds leavePolicyId")
            .session(session)
            .lean();
        const previousSiteIds = (existingProfile?.siteManagementIds ?? []).map((id) => String(id));
        const nextSiteIds = toSiteObjectIds(body.siteManagementIds).map((id) => String(id));
        const removedSiteIds = previousSiteIds.filter((id) => !nextSiteIds.includes(id));
        const addedSiteIds = nextSiteIds.filter((id) => !previousSiteIds.includes(id));

        const supervisorNumber = await resolveSupervisorNumber(companyId, body.supervisorNumber, {
            excludeUserId: userId.toString(),
            existingNumber: existingProfile?.supervisorNumber,
        });
        const profileFields = buildProfileFields(body, supervisorNumber);
        const profileUpdate: Record<string, unknown> = {
            ...profileFields,
            companyId,
            joinDate: normalizeJoinDateToStoredInstant(body.joinDate, attendanceTz),
        };

        if (body.leavePolicyId !== undefined) {
            const currentPolicyId = existingProfile?.leavePolicyId
                ? String(existingProfile.leavePolicyId)
                : null;
            const nextPolicyId = body.leavePolicyId ? String(body.leavePolicyId) : null;

            if (nextPolicyId !== currentPolicyId) {
                if (currentPolicyId && nextPolicyId) {
                    if (session.inTransaction()) await session.abortTransaction();
                    return await prepareErrorResponse(
                        req,
                        res,
                        "guard.leave_policy_use_confirm_endpoint",
                        StatusCodes.CONFLICT
                    );
                }

                if (!currentPolicyId && nextPolicyId) {
                    if (await hasPendingLeaves(userId)) {
                        if (session.inTransaction()) await session.abortTransaction();
                        return await prepareErrorResponse(
                            req,
                            res,
                            "guard.leave_policy_change_blocked_pending",
                            StatusCodes.CONFLICT
                        );
                    }
                    await createAssignmentFromPolicy(
                        userId.toString(),
                        companyId.toString(),
                        nextPolicyId,
                        session
                    );
                } else if (currentPolicyId && !nextPolicyId) {
                    profileUpdate.leavePolicyId = null;
                    profileUpdate.activeLeaveAssignmentId = null;
                }
            }
        }

        await SiteSupervisor.updateOne(
            { user: userId },
            { $set: profileUpdate },
            { session, upsert: true }
        );

        // Same as Employee update: create payroll setting if missing
        const existingPayroll = await PayrollSetting.findOne({
            assigneeId: userId,
            company: companyId,
        }).session(session);

        if (!existingPayroll) {
            await PayrollSetting.create(
                [
                    {
                        assigneeId: userId,
                        company: companyId,
                        basicWage: 0,
                        grossWage: 0,
                        netWage: 0,
                        pfContribution: 0,
                        pfContributionType: 2,
                        bankDetails: {
                            accountNumber: "",
                            accountHolderName: "",
                            bankName: "",
                            swiftCode: "",
                        },
                    },
                ],
                { session }
            );
        }

        await session.commitTransaction();

        if (removedSiteIds.length) {
            await handleSiteSupervisorUnassignedForChat({
                siteSupervisorUserId: userId.toString(),
                removedSiteManagementIds: removedSiteIds,
                io,
            });
        }
        if (addedSiteIds.length) {
            await handleSiteSupervisorReassignedForChat({
                siteSupervisorUserId: userId.toString(),
                addedSiteManagementIds: addedSiteIds,
                io,
            });
        }

        if ((email ?? null) !== (originalEmail ?? null) || (mobile ?? null) !== (originalMobile ?? null)) {
            await invalidateAllUserTokens(userId.toString());
            await emitForceLogout(userId.toString(), "Your credentials were updated. Please log in again.");
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "siteSupervisor.Site_supervisor_updated");
    } catch (error: any) {
        if (session.inTransaction()) await session.abortTransaction();
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    } finally {
        session.endSession();
    }
}

async function deleteSiteSupervisor(req: Request, res: Response) {
    try {
        const companyId = new Types.ObjectId(String(await getCompanyId(req)));
        const user = await findCompanySiteSupervisor(req.query.siteSupervisorId, companyId);
        const userId = String(user._id);

        user.isDeleted = 1;
        await user.save();

        await handleUserLifecycleStopForChat({
            userId,
            stopReason: ChatStopReason.USER_DELETED,
            io,
        });
        await emitForceLogout(userId, "Your account has been deactivated");
        await invalidateAllUserTokens(userId);

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "siteSupervisor.Site_supervisor_deleted");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

async function updateSiteSupervisorStatus(req: Request, res: Response) {
    try {
        const companyId = new Types.ObjectId(String(await getCompanyId(req)));
        const user = await findCompanySiteSupervisor(req.query.siteSupervisorId, companyId);
        const userId = String(user._id);

        const newStatus = user.isActive === 1 ? 2 : 1;
        user.isActive = newStatus;
        await user.save();

        if (newStatus === 2) {
            await handleUserLifecycleStopForChat({
                userId,
                stopReason: ChatStopReason.USER_DEACTIVATED,
                io,
            });
            await emitForceLogout(userId, "Your account has been deactivated");
            await invalidateAllUserTokens(userId);
        } else if (newStatus === 1) {
            await handleUserReactivatedForChat({ userId, io });
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            newStatus === 1
                ? "siteSupervisor.Site_supervisor_activated_successfully"
                : "siteSupervisor.Site_supervisor_deactivated_successfully"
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

export default {
    createSiteSupervisor,
    getAllSiteSupervisors,
    getSiteSupervisorById,
    updateSiteSupervisor,
    deleteSiteSupervisor,
    updateSiteSupervisorStatus,
};
