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
dotenv.config();


// 1. Create Company
export const createCompany = async (req: Request, res: Response) => {
    try {
        const { userName, email, password, mobile } = req.body;
        const existingEmail = await User.findOne({ email, isDeleted: 0 });
        if (existingEmail) {
            return throwError("company.Company_email_already_exists", StatusCodes.BAD_REQUEST);
        }

        // Check for existing mobile
        const existingMobile = await User.findOne({ mobile, isDeleted: 0 });
        if (existingMobile) {
            return throwError("company.Company_mobile_already_exists", StatusCodes.BAD_REQUEST);
        }
        const hashedPassword = bcryptPassword(password); // Synchronous call
        const company = await User.create({ userName, email, password: hashedPassword, mobile, userType: UserType.COMPANY, });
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
                    { firstName: { $regex: search, $options: "i" } },
                    { lastName: { $regex: search, $options: "i" } },
                    { userName: { $regex: search, $options: "i" } },
                    { email: { $regex: search, $options: "i" } },
                    { mobile: { $regex: search, $options: "i" } },
                ],
            }
            : {};

        const finalFilter = search ? { ...baseFilter, ...searchFilter } : baseFilter;

        const totalCompanies = await User.countDocuments(finalFilter);

        const companies = await User.find(finalFilter)
            .select("-location -password -roleId -userType -lastLogin -walletBalance -createdAt -updatedAt -__v")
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
        const { userName, email, mobile, password } = req.body;
        const userId = (req.user as UserPayload)._id;

        const company = await User.findById(userId);
        if (!company) {
            return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
        }

        const existingEmail = await User.findOne({ email, isDeleted: 0 });
        if (existingEmail) {
            return throwError("company.Company_email_already_exists", StatusCodes.BAD_REQUEST);
        }

        const existingMobile = await User.findOne({ mobile, isDeleted: 0 });
        if (existingMobile) {
            return throwError("company.Company_mobile_already_exists", StatusCodes.BAD_REQUEST);
        }

        // Update fields
        company.userName = userName || company.userName;
        company.email = email || company.email;
        company.mobile = mobile || company.mobile;

        if (password) {
            company.password = bcryptPassword(password); // Hash password 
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
            return throwError("company.Company_already_deleted", StatusCodes.BAD_REQUEST);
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

// export const createGeneralSettings = async (req: Request, res: Response) => {
//     try {
//         const { appName, companyId } = req.body;
//         const files = req.files as { [fieldname: string]: Express.Multer.File[] };

//         // Check if companyId is provided
//         if (!companyId) {
//             return throwError("generalSettings.Company_id_required", StatusCodes.BAD_REQUEST);
//         }

//         // Fetch the company by ID
//         const company = await Company.findById(companyId);
//         if (!company) {
//             return throwError("generalSettings.Company_not_found", StatusCodes.NOT_FOUND);
//         }

//         // Initialize the update data with the appName
//         const updateData: any = { appName };

//         // Handle file uploads (logo, lightLogo, favicon)
//         if (files?.logo) {
//             updateData.logo = files.logo[0].filename;
//         }

//         if (files?.lightLogo) {
//             updateData.lightLogo = files.lightLogo[0].filename;
//         }

//         if (files?.favicon) {
//             updateData.favicon = files.favicon[0].filename;
//         }

//         // Prepare the updated settings object
//         const updatedSettings = {
//             appName,
//             email: company.email,
//             companyId: company._id,
//             logo: updateData.logo ? `uploads/company/${updateData.logo}` : null,
//             lightLogo: updateData.lightLogo ? `uploads/company/${updateData.lightLogo}` : null,
//             favicon: updateData.favicon ? `uploads/company/${updateData.favicon}` : null,
//         };

//         // Update the company with new settings
//         const updatedCompany = await Company.findByIdAndUpdate(
//             companyId,
//             {
//                 $set: {
//                     ...updateData,
//                     settings: updatedSettings, // Save the updated settings
//                 }
//             },
//             { new: true }
//         );

//         // Prepare the response data
//         const responseData = {
//             appName: updatedCompany?.settings?.appName,
//             email: updatedCompany?.email,
//             companyId: updatedCompany?._id,
//             settings: updatedCompany?.settings,
//         };
//         return await prepareSuccessResponse(StatusCodes.OK, req, res, "generalSettings.General_settings_updated", responseData);

//     } catch (error: any) {
//         return await prepareErrorResponse(
//             req,
//             res,
//             error?.message || "error.internal_server_error",
//             error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
//         );
//     }
// };

// export const getGeneralSettings = async (req: Request, res: Response) => {
//     try {
//         const companyId = req.body.companyId;
//         const company = await Company.findById(companyId)
//             .select('appName logo lightLogo favicon settings')
//             .lean();

//         if (!company) {
//             return throwError("company.Company_not_found", StatusCodes.NOT_FOUND);
//         }

//         // Access settings based on the actual structure of the company object
//         const settings = {
//             appName: company.settings?.appName,
//             logo: company.settings?.logo ? `${company.settings?.logo}` : null,
//             lightLogo: company.settings?.lightLogo ? `${company.settings?.lightLogo}` : null,
//             favicon: company.settings?.favicon ? `${company.settings?.favicon}` : null
//         };

//         return await prepareSuccessResponse(StatusCodes.OK, req, res, "generalSettings.Company_settings_fetched", { settings });
//     } catch (error: any) {
//         return await prepareErrorResponse(
//             req,
//             res,
//             error?.message || "error.internal_server_error",
//             error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
//         );
//     }
// };

// export const updateGeneralSettings = async (req: Request, res: Response) => {
//     try {
//         const { appName } = req.body;
//         const companyId = req.body.companyId || req.user?._id;
//         const files = req.files as { [fieldname: string]: Express.Multer.File[] };

//         // Get current settings to handle file deletions
//         const currentSettings = await Company.findById(companyId)
//             .select('settings logo lightLogo favicon') // Ensure the current settings are fetched
//             .lean();

//         const updateData: any = {};
//         if (appName) updateData.appName = appName;

//         // Handle each file upload and deletion of old files
//         if (files?.logo) {
//             if (currentSettings?.settings?.logo) {
//                 await deleteOldFile(currentSettings.settings.logo, 'company');
//             }
//             updateData.logo = files.logo[0].filename;
//         }

//         if (files?.lightLogo) {
//             if (currentSettings?.settings?.lightLogo) {
//                 await deleteOldFile(currentSettings.settings.lightLogo, 'company');
//             }
//             updateData.lightLogo = files.lightLogo[0].filename;
//         }

//         if (files?.favicon) {
//             if (currentSettings?.settings?.favicon) {
//                 await deleteOldFile(currentSettings.settings.favicon, 'company');
//             }
//             updateData.favicon = files.favicon[0].filename;
//         }

//         // Update the company settings with the new files and appName
//         const updatedCompany = await Company.findByIdAndUpdate(
//             companyId,
//             { $set: { ...updateData, settings: { ...currentSettings?.settings, ...updateData } } },
//             { new: true, select: 'appName logo lightLogo favicon settings' }
//         );


//         // Construct response with full URLs
//         const responseData = {
//             appName: updatedCompany.settings?.appName,
//             logo: updatedCompany.settings?.logo ? `uploads/company/${updatedCompany.settings.logo}` : null,
//             lightLogo: updatedCompany.settings?.lightLogo ? `uploads/company/${updatedCompany.settings.lightLogo}` : null,
//             favicon: updatedCompany.settings?.favicon ? `uploads/company/${updatedCompany.settings.favicon}` : null
//         };

//         return await prepareSuccessResponse(StatusCodes.OK, req, res, "generalSettings.General_settings_fetched", { settings: responseData });
//     } catch (error: any) {
//         return await prepareErrorResponse(
//             req,
//             res,
//             error?.message || "error.internal_server_error",
//             error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
//         );
//     }
// };

// async function deleteOldFile(filename: string, type: string) {
//     const filePath = `./uploads/${type}/${filename}`;
//     return isRemoveImageFromStorage(filename, filePath);
// }

export const createGeneralSetting = async (req: Request, res: Response) => {
  try {
    const {
      company,
      appName,
      logo,
      lightLogo,
      favicon
    } = req.body;

    const updated = await Company.findOneAndUpdate(
  { company: company, isDeleted: 0 },
  {
    $set: {
      appName,
      logo,
      lightLogo,
      favicon,
      company // ← include this to ensure it's saved if inserted
    }
  },
  { new: true, upsert: true }
);

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "generalSettings.General_settings_fetched");
      
  } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getGeneralSetting = async (req: Request, res: Response) => {
  try {
    const { company } = req.params;

    const settings = await Company.findOne({
      company: company,
      isDeleted: 0
    });

    if (!settings) {
      return res.status(404).json({ message: "Settings not found" });
    }

   return await prepareSuccessResponse(StatusCodes.OK, req, res, "generalSettings.General_settings_fetched", { settings });

  } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const createcompanySettings = async (req: Request, res: Response) => {
    try {
        const {
            companyName,
            companyEmail,
            mobile,
            address,
            currencyIcon,
            guardNumberPrefix,
            clientNumberPrefix,
            // timezone,
            // systemDateFormat,
            // systemTimeFormat
        } = req.body;

        const companyId = req.body.companyId || req.user?._id;

        if (!companyId) {
            return throwError("companySettings.Company_id_required", StatusCodes.NOT_FOUND);
        }

        // Validate references exist
        // if (timezone) {
        //     const tzExists = await Timezone.exists({ _id: timezone, isDeleted: 0 });
        //     if (!tzExists) {
        //         return throwError("companySettings.Invalid_timezone_selected", StatusCodes.BAD_REQUEST);
        //     }
        // }

        // if (systemDateFormat) {
        //     const dfExists = await DateFormat.exists({ _id: systemDateFormat, isDeleted: 0 });
        //     if (!dfExists) {
        //         return throwError("companySettings.Invalid_date_format_selected", StatusCodes.BAD_REQUEST);
        //     }
        // }

        // if (systemTimeFormat) {
        //     const tfExists = await TimeFormat.exists({ _id: systemTimeFormat, isDeleted: 0 });
        //     if (!tfExists) {
        //         return throwError("companySettings.Invalid_time_format_selected", StatusCodes.BAD_REQUEST);
        //     }
        // }

        const updateData: any = {
            company: {
                ...(companyName && { companyName }),
                ...(companyEmail && { companyEmail }),
                ...(mobile && { mobile }),
                ...(address && { address }),
                ...(currencyIcon && { currencyIcon }),
                ...(guardNumberPrefix && { guardNumberPrefix }),
                ...(clientNumberPrefix && { clientNumberPrefix }),
                // ...(timezone && { timezone }),
                // ...(systemDateFormat && { systemDateFormat }),
                // ...(systemTimeFormat && { systemTimeFormat })
            }
        };

        const updatedCompany = await Company.findByIdAndUpdate(
            companyId,
            { $set: updateData },
            {
                new: true,
                select: 'company.companyName company.companyEmail company.mobile company.address company.currencyIcon company.guardNumberPrefix company.clientNumberPrefix company.timezone company.systemDateFormat company.systemTimeFormat'
            }
        ).populate([
            { path: 'company.timezone', select: 'name value' },
            { path: 'company.systemDateFormat', select: 'format' },
            { path: 'company.systemTimeFormat', select: 'format' }
        ]);

        if (!updatedCompany) {
            return throwError("companySettings.Company_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "companySettings.Company_settings_updated",
            updatedCompany.company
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

export const getCompanySettings = async (req: Request, res: Response) => {
    try {
        const companyId = req.body.companyId || req.user?._id;

        // Validate companyId exists
        if (!companyId) {
            return throwError("companySettings.Company_id_required", StatusCodes.BAD_REQUEST);
        }


        const company = await Company.findOne({
            _id: companyId,
            isDeleted: 0
        }).populate([
            {
                path: 'company.timezone',
                select: 'name value',
                match: { isDeleted: 0 }
            },
            {
                path: 'company.systemDateFormat',
                select: 'format',
                match: { isDeleted: 0 }
            },
            {
                path: 'company.systemTimeFormat',
                select: 'format',
                match: { isDeleted: 0 }
            }
        ]).select('company');

        if (!company) {
            return throwError("companySettings.Company_not_found_or_deleted", StatusCodes.NOT_FOUND);
        }

        // Handle cases where referenced documents might be null due to match conditions
        const settings = {
            ...company.company,
            // timezone: company.company.timezone || { name: '', value: '' },
            // systemDateFormat: company.company.systemDateFormat || { format: '' },
            // systemTimeFormat: company.company.systemTimeFormat || { format: '' }
        };

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "companySettings.Company_settings_fetched",
            settings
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

export const updateCompanySettings = async (req: Request, res: Response) => {
    try {
        const {
            companyName,
            companyEmail,
            mobile,
            address,
            currencyIcon,
            guardNumberPrefix,
            clientNumberPrefix,
            // timezone,
            // systemDateFormat,
            // systemTimeFormat
        } = req.body;

        const companyId = req.body.companyId || req.user?._id;

        // Check if company exists and not deleted
        const existingCompany = await Company.findOne({
            _id: companyId,
            isDeleted: 0
        });

        // Validate references exist and not deleted
        // const validationPromises = [];

        // if (timezone) {
        //     validationPromises.push(
        //         Timezone.findOne({ _id: timezone, isDeleted: 0 })
        //             .then(tz => !tz ? Promise.reject("Invalid timezone") : null)
        //     );
        // }

        // if (systemDateFormat) {
        //     validationPromises.push(
        //         DateFormat.findOne({ _id: systemDateFormat, isDeleted: 0 })
        //             .then(df => !df ? Promise.reject("Invalid date format") : null)
        //     );
        // }

        // if (systemTimeFormat) {
        //     validationPromises.push(
        //         TimeFormat.findOne({ _id: systemTimeFormat, isDeleted: 0 })
        //             .then(tf => !tf ? Promise.reject("Invalid time format") : null)
        //     );
        // }

        // await Promise.all(validationPromises).catch(error => {
        //     return prepareErrorResponse(
        //         req,
        //         res,
        //         error?.message || "error.internal_server_error",
        //         error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        //     );
        // });

        // Prepare update object
        const updateData = {
            company: {
                ...(companyName && { companyName }),
                ...(companyEmail && { companyEmail }),
                ...(mobile && { mobile }),
                ...(address && { address }),
                ...(currencyIcon && { currencyIcon }),
                ...(guardNumberPrefix && { guardNumberPrefix }),
                ...(clientNumberPrefix && { clientNumberPrefix }),
                // ...(timezone && { timezone }),
                // ...(systemDateFormat && { systemDateFormat }),
                // ...(systemTimeFormat && { systemTimeFormat })
            }
        };

        // Update company settings
        const updatedCompany = await Company.findByIdAndUpdate(
            companyId,
            { $set: updateData },
            {
                new: true,
                select: 'company',
                runValidators: true
            }
        ).populate([
            { path: 'company.timezone', select: 'name value' },
            { path: 'company.systemDateFormat', select: 'format' },
            { path: 'company.systemTimeFormat', select: 'format' }
        ]);

        // Prepare response data
        const responseData = {
            ...updatedCompany?.company,
            // timezone: updatedCompany?.company.timezone || null,
            // systemDateFormat: updatedCompany?.company.systemDateFormat || null,
            // systemTimeFormat: updatedCompany?.company.systemTimeFormat || null
        };

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "companySettings.Company_settings_updated",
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
}

export const getTimezones = async (req: Request, res: Response) => {
    try {
        // Fetch all active timezones that are not deleted
        const timezones = await Timezone.find({
            isActive: 1,
            isDeleted: 0
        }).select('name value'); // Only select the name and value fields

        if (!timezones.length) {
            // return res.status(404).json({
            //     message: "No timezones found."
            // });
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
        // Fetch all active time formats that are not deleted
        const timeFormats = await TimeFormat.find({
            isActive: 1,
            isDeleted: 0
        }).select('format'); // Only select the format field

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
        // Fetch all active date formats that are not deleted
        const dateFormats = await DateFormat.find({
            isActive: 1,
            isDeleted: 0
        }).select('format'); // Only select the 'format' field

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

export default {
    createCompany,
    getAllCompany,
    updateCompany,
    deleteCompany,
    createGeneralSetting,
    getGeneralSetting,
    // createGeneralSettings,
    // getGeneralSettings,
    // updateGeneralSettings,
    createcompanySettings,
    getCompanySettings,
    updateCompanySettings,
    getTimezones,
    getTimeFormats,
    getDateFormats
};
