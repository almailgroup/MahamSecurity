import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import { Company } from "../../models/companyModel";
import dotenv from "dotenv";
import moment from "moment-timezone";
import { DateFormat } from "../../models/dateFormatModel";
import { TimeFormat } from "../../models/timeFormatModel";
import { throwError } from "../../utils/handler/errorHandler";
import { User } from "../../models/userModel";
import { Task } from "../../models/taskModel";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { ChatStopReason, Days, SettingType, UserType, TaskActiveStatus } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import mongoose, { Types } from "mongoose";
import { isEmpty } from "lodash";
import { Package } from "../../models/packageModel";
import { PackageSummary } from "../../models/packageSummuryModel";
import { invalidateAllUserTokens } from "../../utils/helper/redisHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
import countriesController from "../common/countriesController";
import { getCompanyId } from "../../utils/helper/userHelper";
import { AvailabilitySetting } from "../../models/availabilitySettingModel";
import { sendEmailAndPwdUser } from "../../email";
import { CompnaySetting } from "../../models/SettingModel";
import { createDefaultCompanyRoles } from "../../utils/helper/roleHelper";
import { handleUserLifecycleStopForChat } from "../../utils/helper/chatSiteChangeHelper";
import { canonicalizeTimezone } from "../../utils/helper/timezoneCanonicalHelper";
import { io } from "../../server";
dotenv.config();

// Create Company
export const createCompany = async (req: Request, res: Response) => {
    try {
        const {
            name,
            cmpName,
            email,
            password,
            mobile,
            packageId,
            expiryDate,
            attendanceTimezone,
            profileImage,
        } = req.body;
        // Validate packageId
        const packageExists = await Package.findById(packageId);
        if (!packageExists)
            return await prepareErrorResponse(
                req,
                res,
                "error.package_not_found",
                StatusCodes.BAD_REQUEST
            );

        // Parse expiry date and today's date
        const expiry = new Date(expiryDate);
        const today = new Date();

        // Only compare year/month/day by stripping time
        const expiryDateOnly = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate());
        const todayDateOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        // Disallow if expiry date is today or in the past
        if (expiryDateOnly <= todayDateOnly)
            return await prepareErrorResponse(
                req,
                res,
                "error.expiry_date_must_be_future",
                StatusCodes.BAD_REQUEST
            );

        const hashedPassword = bcryptPassword(password);

        const company = await User.create({
            name: name.trim(),
            email,
            password: hashedPassword,
            mobile,
            userType: UserType.COMPANY,
            packageId,
            guardLimit: packageExists.guardLimit,
            siteLimit: packageExists.siteLimit,
            expiryDate,
            ...(profileImage !== undefined ? { profileImage: profileImage || null } : {}),
        });
        await AvailabilitySetting.create({
            user: company._id,
            days: Object.values(Days).filter((d) => typeof d === "number" && d !== Days.SUNDAY),
        });
        await PackageSummary.create({
            company: company._id,
            package: packageId,
            amount: packageExists.amount,
        });

        await CompnaySetting.create({
            companyId: company._id,
            type: SettingType.ADTTENDANCEDAY,
            isDeleted: 0,
        });

        await Company.findOneAndUpdate(
            { company: company._id, isDeleted: 0 },
            {
                $set: {
                    companyName: cmpName,
                    attendanceTimezone: canonicalizeTimezone(attendanceTimezone || "UTC"),
                },
            },
            { new: true, upsert: true, runValidators: true }
        );

        await createDefaultCompanyRoles(company._id);

        await sendEmailAndPwdUser(email, password, name, cmpName, email, UserType.COMPANY);
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "company.Company_created");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// Get All Company
export const getAllCompany = async (req: Request, res: Response) => {
    try {
        let page = parseInt(req.query.page as string);
        let limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = (req.query.search as string)?.trim();
        const isActive = parseInt(req.query.isActive as string);
        const currentUser = req.user;
        const isCompanyUser = currentUser?.userType === UserType.COMPANY;

        const matchFilter: any = {
            isDeleted: 0,
            userType: UserType.COMPANY,
        };

        if (isCompanyUser) matchFilter._id = currentUser._id;

        if (search)
            matchFilter.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
                { mobile: { $regex: search, $options: "i" } },
            ];

        if ([1, 2].includes(isActive)) matchFilter.isActive = isActive;

        const aggregationPipeline: any[] = [
            { $match: matchFilter },
            {
                $lookup: {
                    from: "packages", // replace if actual collection name differs
                    localField: "packageId",
                    foreignField: "_id",
                    as: "packageId",
                },
            },
            {
                $unwind: {
                    path: "$packageId",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $lookup: {
                    from: "companies",
                    localField: "_id",
                    foreignField: "company",
                    as: "cmpData",
                },
            },
            {
                $unwind: {
                    path: "$cmpData",
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $facet: {
                    data: [
                        { $sort: { createdAt: -1, _id: -1 } },
                        ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
                        {
                            $project: {
                                name: 1,
                                email: 1,
                                mobile: 1,
                                isActive: 1,
                                expiryDate: 1,
                                guardLimit: 1,
                                siteLimit: 1,
                                profileImage: 1,
                                companyId: 1,
                                cmpName: "$cmpData.companyName",
                                attendanceTimezone: "$cmpData.attendanceTimezone",
                                packageId: {
                                    _id: "$packageId._id",
                                    title: "$packageId.title",
                                    amount: "$packageId.amount",
                                    guardLimit: "$packageId.guardLimit",
                                    siteLimit: "$packageId.siteLimit",
                                },
                            },
                        },
                    ],
                    totalCount: [{ $count: "count" }],
                },
            },
        ];

        const result = await User.aggregate(aggregationPipeline);
        const companies = result[0]?.data || [];
        const total = result[0]?.totalCount?.[0]?.count || 0;

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, companies, meta);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// Update Company
export const updateCompany = async (req: Request, res: Response) => {
    try {
        const {
            userId,
            name,
            email,
            cmpName,
            mobile,
            password,
            packageId,
            expiryDate,
            attendanceTimezone,
            profileImage,
        } = req.body;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId))
            return throwError("company.Invalid_user_id", StatusCodes.UNPROCESSABLE_ENTITY);

        const packageExists = await Package.findById(packageId);
        if (!packageExists && packageId)
            return await prepareErrorResponse(
                req,
                res,
                "company.package_not_found",
                StatusCodes.BAD_REQUEST
            );

        // Only company accounts: this route must never edit (or set the password of) another kind of account.
        const company = await User.findOne({ _id: userId, userType: UserType.COMPANY });
        if (!company) return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);

        // Store original email/mobile for comparison
        const originalEmail = company.email;
        const originalMobile = company.mobile;

        const todayOnly = new Date();
        const currentExpiryOnly = new Date(company.expiryDate);

        if (packageId) {
            if (!expiryDate)
                return await prepareErrorResponse(
                    req,
                    res,
                    "company.expiry_date_required_for_package_change",
                    StatusCodes.BAD_REQUEST
                );

            const providedExpiryOnly = new Date(expiryDate);

            const oldGuardLimit = company.guardLimit || 0;
            const oldSiteLimit = company.siteLimit || 0;

            if (todayOnly > currentExpiryOnly) {
                company.packageId = packageId;
                company.expiryDate = providedExpiryOnly;
                company.siteLimit = packageExists.siteLimit;
                company.guardLimit = packageExists.guardLimit;
            }

            if (expiryDate <= todayOnly)
                return await prepareErrorResponse(
                    req,
                    res,
                    "company.expiry_date_must_be_today_or_future_for_package_change",
                    StatusCodes.BAD_REQUEST
                );

            if (company.expiryDate < providedExpiryOnly) {
                await PackageSummary.create({
                    company: company._id,
                    package: packageId,
                    amount: packageExists.amount,
                });
            } else {
                await PackageSummary.updateOne(
                    { company: company._id },
                    { $set: { amount: packageExists.amount, package: packageId } }
                );
            }

            // Deactivate extra guards
            if (oldGuardLimit > packageExists.guardLimit) {
                const excessGuards = await User.find({
                    companyId: company._id,
                    userType: UserType.GUARD,
                    isActive: 1,
                    isDeleted: 0,
                })
                    .sort({ createdAt: -1 })
                    .skip(packageExists.guardLimit);

                if (excessGuards.length > 0) {
                    const ids = excessGuards.map((g) => g._id);
                    await User.updateMany({ _id: { $in: ids } }, { $set: { isActive: 2 } });
                    const promises = ids.map(async (id) => {
                        await emitForceLogout(id.toString(), "Your company account has been deactivated");
                        await invalidateAllUserTokens(id.toString());
                    });
                    await Promise.all(promises);
                }
            }

            // Deactivate extra sites
            if (oldSiteLimit > packageExists.siteLimit) {
                const excessSites = await User.find({
                    companyId: company._id,
                    userType: UserType.SITE_MANAGEMENT,
                    isActive: 1,
                    isDeleted: 0,
                })
                    .sort({ createdAt: -1 })
                    .skip(packageExists.siteLimit);

                if (excessSites.length > 0) {
                    const ids = excessSites.map((s) => s._id);
                    await User.updateMany({ _id: { $in: ids } }, { $set: { isActive: 2 } });
                    const promises = ids.map(async (id) => {
                        await emitForceLogout(id.toString(), "Your company account has been deactivated");
                        await invalidateAllUserTokens(id.toString());
                    });
                    await Promise.all(promises);
                }
            }
        }

        // Update other fields
        company.name = name?.trim() || company.name.trim();
        company.email = email || company.email;
        company.mobile = mobile || company.mobile;
        if (profileImage !== undefined) {
            company.profileImage = profileImage || null;
        }

        if (password) {
            company.password = bcryptPassword(password);
        }

        // Logout from all sessions if email or mobile changed
        const mobileChanged = mobile && mobile !== originalMobile;
        const emailChanged = email && email !== originalEmail;

        if (mobileChanged || emailChanged) {
            await invalidateAllUserTokens(userId);
            await emitForceLogout(userId, "Your credentials were updated. Please log in again.");
        }

        await company.save();

        await Company.findOneAndUpdate(
            { company: userId, isDeleted: 0 },
            {
                $set: {
                    companyName: cmpName,
                    ...(attendanceTimezone !== undefined && {
                        attendanceTimezone: canonicalizeTimezone(attendanceTimezone),
                    }),
                },
            },
            { new: true, upsert: true, runValidators: true }
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "company.Company_updated");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// Delete Company
export const deleteCompany = async (req: Request, res: Response) => {
    try {
        const userId = req.query.userId as string;
        if (!userId || !Types.ObjectId.isValid(userId))
            return throwError("company.Invalid_user_id", StatusCodes.UNPROCESSABLE_ENTITY);

        // Only company accounts: deleting another kind of account (an admin, a sub admin) through
        // this route would also delete every user whose companyId matches it.
        const company = await User.findOne({ _id: userId, userType: UserType.COMPANY });

        if (!company) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        if (company.isDeleted === 1) {
            return throwError("company.Company_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        company.isDeleted = 1;

        const relatedUsers = await User.find({
            $or: [{ _id: company._id }, { companyId: company._id }],
            isDeleted: 0,
        }).select("_id");

        // Deactivate all related users
        await User.updateMany(
            {
                _id: { $in: relatedUsers.map((u) => u._id) },
            },
            {
                $set: {
                    isActive: 2,
                    isDeleted: 1,
                },
            }
        );

        // Stop chats + invalidate tokens and emit logout
        const promises = relatedUsers.map(async (user) => {
            await handleUserLifecycleStopForChat({
                userId: user._id.toString(),
                stopReason: ChatStopReason.USER_DELETED,
                io,
            });
            await emitForceLogout(user._id.toString(), "Your company account has been deactivated");
            await invalidateAllUserTokens(user._id.toString());
        });
        await Promise.all(promises);

        // Deactivate and delete all related tasks
        const userIds = relatedUsers.map((u) => u._id);
        await Task.updateMany(
            {
                $or: [
                    { createdBy: { $in: userIds } },
                    { guardId: { $in: userIds } },
                    { siteSupervisorId: { $in: userIds } }
                ]
            },
            {
                $set: {
                    isDeleted: 1,
                    status: TaskActiveStatus.INACTIVE
                }
            }
        );

        await ScheduledTask.updateMany(
            {
                $or: [
                    { guardId: { $in: userIds } },
                    { siteSupervisorId: { $in: userIds } }
                ]
            },
            {
                $set: {
                    isDeleted: 1
                }
            }
        );
        await company.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "company.Company_deleted");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// Active/Deactive Company
export const updateCompanyStatus = async (req: Request, res: Response) => {
    try {
        const userId = req.query.userId as string;

        // Validate userId
        if (!userId || !Types.ObjectId.isValid(userId))
            return throwError("company.Invalid_user_id", StatusCodes.UNPROCESSABLE_ENTITY);

        // Find company
        const company = await User.findOne({
            _id: userId,
            userType: UserType.COMPANY,
            isDeleted: 0,
        });

        if (!company) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        // Toggle active status
        const newStatus = company.isActive === 1 ? 2 : 1;
        company.isActive = newStatus;
        await company.save();

        // If deactivating company, logout all related users
        if (newStatus === 2) {
            const relatedUsers = await User.find({
                $or: [{ _id: company._id }, { companyId: company._id }],
                isDeleted: 0,
            }).select("_id");

            // Stop chats + invalidate tokens and emit logout
            const promises = relatedUsers.map(async (user) => {
                await handleUserLifecycleStopForChat({
                    userId: user._id.toString(),
                    stopReason: ChatStopReason.USER_DEACTIVATED,
                    io,
                });
                await emitForceLogout(user._id.toString(), "Your company account has been deactivated");
                await invalidateAllUserTokens(user._id.toString());
            });
            await Promise.all(promises);

            const userIds = relatedUsers.map((u) => u._id);
            
            // Inactivate all tasks belonging to this company's users
            await Task.updateMany(
                {
                    $or: [
                        { createdBy: { $in: userIds } },
                        { guardId: { $in: userIds } },
                        { siteSupervisorId: { $in: userIds } }
                    ],
                    isDeleted: 0 
                },
                {
                    $set: {
                        status: TaskActiveStatus.INACTIVE
                    }
                }
            );

            // Delete existing scheduled tasks so they don't run while company is inactive
            // (When reactivated, the cron job will automatically generate fresh ones)
            await ScheduledTask.updateMany(
                {
                    $or: [
                        { guardId: { $in: userIds } },
                        { siteSupervisorId: { $in: userIds } }
                    ],
                    isDeleted: 0
                },
                {
                    $set: {
                        isDeleted: 1
                    }
                }
            );
        }

        // Prepare success message
        const message =
            newStatus === 1
                ? "company.Company_activated_successfully"
                : "company.Company_deactivated_successfully";

        return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
    } catch (error: any) {
        console.error("Error updating company status:", error);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const createGeneralSetting = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;

        const { appName, logo, lightLogo, favicon } = req.body;
        const findData = await Company.findOne({ company: userId });

        const updated = await Company.findOneAndUpdate(
            { company: userId, isDeleted: 0 },
            { $set: { appName, logo, lightLogo, favicon, company: userId } },
            { new: true, upsert: true }
        );
        if (isEmpty(findData?.appName)) {
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "generalSettings.General_add_settings_fetched"
            );
        } else {
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "generalSettings.General_settings_fetched"
            );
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

const getTimezoneFromCountry = (countryName: string): string => {
    const countryTimezoneMap: Record<string, string> = {
        // Asia
        'India': 'Asia/Kolkata',
        'Pakistan': 'Asia/Karachi',
        'Bangladesh': 'Asia/Dhaka',
        'Sri Lanka': 'Asia/Colombo',
        'Nepal': 'Asia/Kathmandu',
        'Bhutan': 'Asia/Thimphu',
        'Maldives': 'Indian/Maldives',
        'China': 'Asia/Shanghai',
        'Japan': 'Asia/Tokyo',
        'South Korea': 'Asia/Seoul',
        'Singapore': 'Asia/Singapore',
        'Malaysia': 'Asia/Kuala_Lumpur',
        'Indonesia': 'Asia/Jakarta',
        'Thailand': 'Asia/Bangkok',
        'Vietnam': 'Asia/Ho_Chi_Minh',
        'Philippines': 'Asia/Manila',
        'Myanmar': 'Asia/Yangon',
        'Cambodia': 'Asia/Phnom_Penh',
        'Laos': 'Asia/Vientiane',
        'Brunei': 'Asia/Brunei',

        // Middle East
        'Saudi Arabia': 'Asia/Riyadh',
        'UAE': 'Asia/Dubai',
        'United Arab Emirates': 'Asia/Dubai',
        'Qatar': 'Asia/Qatar',
        'Kuwait': 'Asia/Kuwait',
        'Bahrain': 'Asia/Bahrain',
        'Oman': 'Asia/Muscat',
        'Jordan': 'Asia/Amman',
        'Lebanon': 'Asia/Beirut',
        'Israel': 'Asia/Jerusalem',
        'Turkey': 'Europe/Istanbul',
        'Iran': 'Asia/Tehran',
        'Iraq': 'Asia/Baghdad',
        'Syria': 'Asia/Damascus',
        'Yemen': 'Asia/Aden',

        // Europe
        'United Kingdom': 'Europe/London',
        'Germany': 'Europe/Berlin',
        'France': 'Europe/Paris',
        'Italy': 'Europe/Rome',
        'Spain': 'Europe/Madrid',
        'Netherlands': 'Europe/Amsterdam',
        'Belgium': 'Europe/Brussels',
        'Switzerland': 'Europe/Zurich',
        'Austria': 'Europe/Vienna',
        'Sweden': 'Europe/Stockholm',
        'Norway': 'Europe/Oslo',
        'Denmark': 'Europe/Copenhagen',
        'Finland': 'Europe/Helsinki',
        'Poland': 'Europe/Warsaw',
        'Russia': 'Europe/Moscow',

        // North America
        'United States': 'America/New_York',
        'Canada': 'America/Toronto',
        'Mexico': 'America/Mexico_City',

        // South America
        'Brazil': 'America/Sao_Paulo',
        'Argentina': 'America/Argentina/Buenos_Aires',
        'Chile': 'America/Santiago',
        'Colombia': 'America/Bogota',
        'Peru': 'America/Lima',

        // Africa
        'South Africa': 'Africa/Johannesburg',
        'Egypt': 'Africa/Cairo',
        'Nigeria': 'Africa/Lagos',
        'Kenya': 'Africa/Nairobi',
        'Ghana': 'Africa/Accra',
        'Morocco': 'Africa/Casablanca',
        'Tunisia': 'Africa/Tunis',
        'Algeria': 'Africa/Algiers',

        // Oceania
        'Australia': 'Australia/Sydney',
        'New Zealand': 'Pacific/Auckland',

        // Default fallback
        'default': 'UTC'
    };

    // Case-insensitive lookup
    const normalizedCountry = countryName?.trim()?.toLowerCase();
    for (const [country, timezone] of Object.entries(countryTimezoneMap)) {
        if (country.toLowerCase() === normalizedCountry) {
            return timezone;
        }
    }

    return countryTimezoneMap.default;
};

export const createCompanySettigs = async (req: Request, res: Response) => {
    try {
        // const userId = (req.user as UserPayload)._id;
        const companyId = await getCompanyId(req);
        const {
            companyName,
            address,
            city,
            state,
            country,
            street,
            zipcode,
            countryId,
            stateId,
            cityId,
            clientNumberPrefix,
            logo,
            attendanceTimezone,
        } = req.body;

        const findData = await Company.findOne({ company: companyId });
        if (countryId) await countriesController.getCountryById(countryId);
        if (stateId) await countriesController.getStateById(countryId, stateId);
        if (cityId) await countriesController.getCityById(countryId, stateId, cityId);

        // Auto-determine timezone based on country if not provided
        let finalAttendanceTimezone = attendanceTimezone;
        if (!attendanceTimezone && countryId) {
            const countryData = await countriesController.getCountryById(countryId);
            finalAttendanceTimezone = getTimezoneFromCountry(countryData.name);
        }

        const setDoc: Record<string, unknown> = {
            companyName,
            address: {
                fullAddress: address,
                city,
                state,
                country,
                street,
                zipCode: zipcode,
            },
            countryId: countryId || null,
            stateId: stateId || null,
            cityId: cityId || null,
            clientNumberPrefix,
            logo,
        };
        if (finalAttendanceTimezone !== undefined) {
            setDoc.attendanceTimezone =
                typeof finalAttendanceTimezone === "string" && finalAttendanceTimezone.trim()
                    ? canonicalizeTimezone(finalAttendanceTimezone.trim())
                    : null;
        }

        const update = await Company.findOneAndUpdate(
            { company: companyId, isDeleted: 0 },
            { $set: setDoc },
            { new: true, upsert: true, runValidators: true }
        );

        if (isEmpty(findData?.companyName)) {
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "companySettings.Company_add_settings_updated"
            );
        } else {
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "companySettings.Company_settings_updated"
            );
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

export const getCompanySettings = async (req: Request, res: Response) => {
    try {
        const companyId = await getCompanyId(req);
        const settings = await Company.findOne({
            company: companyId,
            isDeleted: 0,
        });
        if (!settings)
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "companySettings.Company_settings_not_found",
                {}
            );

        const { company, isDeleted, __v, isActive, createdAt, updatedAt, ...filteredSettings } =
            settings.toObject() as any;
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "companySettings.Company_settings_fetched",
            filteredSettings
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

export const getTimezones = async (req: Request, res: Response) => {
    try {
        const timezoneNames = moment.tz.names();
        const timezones = timezoneNames.map((tz) => ({
            name: tz,
            value: tz,
        }));

        if (!timezones.length)
            return throwError("companySettings.Timezones_not_found", StatusCodes.NOT_FOUND);

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "companySettings.Timezones_retrieved",
            timezones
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

export const getTimeFormats = async (req: Request, res: Response) => {
    try {
        const timeFormats = await TimeFormat.find({
            isActive: 1,
            isDeleted: 0,
        }).select("format");

        if (!timeFormats.length)
            return throwError("companySettings.TimeFormats_not_found", StatusCodes.NOT_FOUND);

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "companySettings.TimeFormats_retrieved",
            timeFormats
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

export const getDateFormats = async (req: Request, res: Response) => {
    try {
        const dateFormats = await DateFormat.find({
            isActive: 1,
            isDeleted: 0,
        }).select("format");

        if (!dateFormats.length)
            return throwError("companySettings.DateFormats_not_found", StatusCodes.NOT_FOUND);

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "companySettings.DateFormats_retrieved",
            dateFormats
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
    createCompany,
    getAllCompany,
    updateCompany,
    deleteCompany,
    updateCompanyStatus,
    createGeneralSetting,
    // getGeneralSetting,
    createCompanySettigs,
    getCompanySettings,
    getTimezones,
    getTimeFormats,
    getDateFormats,
};
