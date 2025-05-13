import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import { Company } from "../../models/companyModel";
import { isRemoveImageFromStorage } from "../../utils/common";
import dotenv from 'dotenv';
import { Timezone } from "../../models/timezoneModel";
import { DateFormat } from "../../models/dateFormatModel";
import { TimeFormat } from "../../models/timeFormatModel";
import { throwError } from "../../utils/handler/errorHandler";
import { User } from "../../models/userModel";
import { UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import mongoose from "mongoose";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { isEmpty } from "lodash";
dotenv.config();


// 1. Create Company
export const createCompany = async (req: Request, res: Response) => {
    try {
        const { name, email, password, mobile } = req.body;
        const phoneCheck = checkValidPhoneNumber(mobile);
        if (!phoneCheck)
            throwError(
                "validation.mobile_invalid",
                StatusCodes.UNPROCESSABLE_ENTITY
            );
        const existingEmail = await User.findOne({ email, isDeleted: 0 });
        if (existingEmail) {
            return throwError("company.Company_email_already_exists", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        const existingMobile = await User.findOne({ mobile, isDeleted: 0 });
        if (existingMobile) {
            return throwError("company.Company_mobile_already_exists", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        const hashedPassword = bcryptPassword(password);
        const company = await User.create({ name, email, password: hashedPassword, mobile, userType: UserType.COMPANY, });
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

// 2. Get All Company
export const getAllCompany = async (req: Request, res: Response) => {
    try {
        const pageNumber = parseInt(req.query.page as string) || 1;
        const limitNumber = parseInt(req.query.limit as string) || 10;
        const search = (req.query.search as string)?.trim();

        const baseFilter = {
            isDeleted: 0,
            userType: UserType.COMPANY,
        };

        const searchFilter = search
            ? {
                $or: [
                    // { firstName: { $regex: search, $options: "i" } },
                    // { lastName: { $regex: search, $options: "i" } },
                    { name: { $regex: search, $options: "i" } },
                    { email: { $regex: search, $options: "i" } },
                    { mobile: { $regex: search, $options: "i" } },
                ],
            }
            : {};

        const finalFilter = search ? { ...baseFilter, ...searchFilter } : baseFilter;

        const totalCompanies = await User.countDocuments(finalFilter);

        const companies = await User.find(finalFilter)
            .select("-google2faSecret -google2faStatus -language -location -password -roleId -userType -lastLogin -walletBalance -createdAt -updatedAt -__v -isDeleted")
            .sort({ createdAt: -1 })
            .skip((pageNumber - 1) * limitNumber)
            .limit(limitNumber);

        return await preparePaginationResponse(StatusCodes.OK, req, res, companies, {
            total: totalCompanies,
            page: pageNumber,
            limit: limitNumber,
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



export const updateCompany = async (req: Request, res: Response) => {
    try {
        const { userId, name, email, mobile, password } = req.body;
        const phoneCheck = checkValidPhoneNumber(mobile);
        if (!phoneCheck)
            throwError(
                "validation.mobile_invalid",
                StatusCodes.UNPROCESSABLE_ENTITY
            );
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return throwError("company.Invalid_user_id", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        const company = await User.findById(userId);
        if (!company) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        const existingEmail = await User.findOne({ email, isDeleted: 0, _id: { $ne: userId } });
        if (existingEmail) {
            return throwError("company.Company_email_already_exists", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const existingMobile = await User.findOne({ mobile, isDeleted: 0, _id: { $ne: userId } });
        if (existingMobile) {
            return throwError("company.Company_mobile_already_exists", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        // Update fields
        company.name = name || company.name;
        company.email = email || company.email;
        company.mobile = mobile || company.mobile;

        if (password) {
            company.password = bcryptPassword(password);
        }

        await company.save();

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


export const deleteCompany = async (req: Request, res: Response) => {
    try {
        const userId = req.query.userId as string;

        const company = await User.findById(userId);

        if (!company) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        if (company.isDeleted === 1) {
            return throwError("company.Company_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        company.isDeleted = 1;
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

export const createGeneralSetting = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;

        const { appName, logo, lightLogo, favicon } = req.body;
        const findData = await Company.findOne({ company: userId });


        const updated = await Company.findOneAndUpdate(
            { company: userId, isDeleted: 0 },
            { $set: { appName, logo, lightLogo, favicon, company: userId } }, { new: true, upsert: true });
         if(isEmpty(findData?.appName)){
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "generalSettings.General_add_settings_fetched");
            
        } else {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "generalSettings.General_settings_fetched");
            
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

export const createCompanySettigs = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { companyName, address, clientNumberPrefix } = req.body;
        const findData = await Company.findOne({ company: userId });
        
        const update = await Company.findOneAndUpdate(
            { company: userId, isDeleted: 0 },
            { $set: { companyName, address, clientNumberPrefix } }, { new: true, upsert: true, runValidators: true });
        
        if(isEmpty(findData?.companyName)){
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "companySettings.Company_add_settings_updated");
            
        } else {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "companySettings.Company_settings_updated");
            
        }
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export const getCompanySettings = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const settings = await Company.findOne({ company: userId, isDeleted: 0 });
        if (!settings) {
            return throwError("companySettings.Company_settings_not_found", StatusCodes.NOT_FOUND);
        }
        const { company, isDeleted, __v, isActive, createdAt, updatedAt, ...filteredSettings } = settings.toObject() as any;
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "companySettings.Company_settings_fetched", filteredSettings );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export const getTimezones = async (req: Request, res: Response) => {
    try {
        const timezones = await Timezone.find({
            isActive: 1,
            isDeleted: 0
        }).select('name value');

        if (!timezones.length) {

            return throwError("companySettings.Timezones_not_found", StatusCodes.NOT_FOUND);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "companySettings.Timezones_retrieved", timezones);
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
            isDeleted: 0
        }).select('format');

        if (!timeFormats.length) {
            return throwError("companySettings.TimeFormats_not_found", StatusCodes.NOT_FOUND);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "companySettings.TimeFormats_retrieved", timeFormats);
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
            isDeleted: 0
        }).select('format');

        if (!dateFormats.length) {
            return throwError("companySettings.DateFormats_not_found", StatusCodes.NOT_FOUND);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "companySettings.DateFormats_retrieved", dateFormats);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};


export const updateCompanyStatus = async (req: Request, res: Response) => {
    try {
        const { userId, isActive } = req.body;

        if (typeof isActive !== "number" || ![1, 2].includes(isActive)) {
            return throwError("company.Invalid_status_value", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const company = await User.findById(userId);

        if (!company || company.isDeleted) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        if (company.isActive === isActive) {
            return throwError(
                isActive === 1
                    ? "company.Already_activated"
                    : "company.Already_deactivated",
                StatusCodes.BAD_REQUEST
            );
        }

        company.isActive = isActive;
        await company.save();

        const message =
            isActive === 1
                ? "company.Company_activated_successfully"
                : "company.Company_deactivated_successfully";

        return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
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
    createGeneralSetting,
    // getGeneralSetting,
    createCompanySettigs,
    getCompanySettings,
    getTimezones,
    getTimeFormats,
    getDateFormats,
    updateCompanyStatus
};
