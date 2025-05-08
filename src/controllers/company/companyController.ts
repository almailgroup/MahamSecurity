import { Request, Response } from "express";

import { StatusCodes } from "http-status-codes";
import { AppString } from "../../utils/common/AppString";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import { Company } from "../../models/companyModel";
import { isRemoveImageFromStorage } from "../../utils/common";
import dotenv from 'dotenv';
import { Timezone } from "../../models/timezoneModel";
import { DateFormat } from "../../models/dateFormatModel";
import { TimeFormat } from "../../models/timeFormatModel";
dotenv.config();


// 1. Create Company
export const createCompany = async (req: Request, res: Response) => {
    try {
        const { name, email, password, phoneNumber } = req.body;
        const existingCompany = await Company.findOne({ email });
        if (existingCompany) {
            return res.status(400).json({ message: "Company with this email already exists." });
        }
        const hashedPassword = bcryptPassword(password); // Synchronous call
        const company = await Company.create({ name, email, password: hashedPassword, phoneNumber });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Company_created, company);
    } catch (error) {
        res.status(500).json({ message: "Error creating company", error });
    }
};

// 2. Get All Company
export const getAllCompany = async (req: Request, res: Response) => {
    try {
        const pageNumber = parseInt(req.query.page as string) || 1;
        const limitNumber = parseInt(req.query.limit as string) || 10;
        const search = (req.query.search as string)?.trim();

        // Build search filter only if search term exists
        const searchFilter = search
            ? {
                $or: [
                    { name: { $regex: search, $options: "i" } },
                    { email: { $regex: search, $options: "i" } }
                ]
            }
            : {}; // No filter if search is not provided

        const totalCompanies = await Company.countDocuments(searchFilter);

        const companies = await Company.find(searchFilter)
            .sort({ createdAt: -1 })
            .skip((pageNumber - 1) * limitNumber)
            .limit(limitNumber);

        return await preparePaginationResponse(StatusCodes.OK, req, res, companies, { total: totalCompanies, page: pageNumber, limit: limitNumber });
    } catch (error) {
        res.status(500).json({ message: "Error fetching companies", error });
    }
};

export const updateCompany = async (req: Request, res: Response) => {
    try {
        const { companyId, name, email, phoneNumber, password } = req.body;

        const company = await Company.findById(companyId);
        if (!company) {
            return res.status(404).json({ message: "Company not found." });
        }

        // If email is being updated, check for uniqueness
        if (email && email !== company.email) {
            const existingCompany = await Company.findOne({ email });
            if (existingCompany) {
                return res.status(400).json({ message: "Company with this email already exists." });
            }
        }

        // Update fields
        company.name = name || company.name;
        company.email = email || company.email;
        company.phoneNumber = phoneNumber || company.phoneNumber;

        if (password) {
            company.password = bcryptPassword(password); // Hash password 
        }

        await company.save();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Company_updated, company);
    } catch (error) {
        res.status(500).json({ message: "Error updating company", error });
    }
};

export const deleteCompany = async (req: Request, res: Response) => {
    try {
        const { companyId } = req.body;

        const company = await Company.findById(companyId);
        if (!company) {
            return res.status(404).json({ message: "Company not found." });
        }

        if (company.isDeleted === 1) {
            return res.status(400).json({ message: "Company is already deleted." });
        }

        company.isDeleted = 1;
        await company.save();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Company_deleted);
    } catch (error) {
        res.status(500).json({ message: "Error deleting company", error });
    }
};

export const createGeneralSettings = async (req: Request, res: Response) => {
    try {
        const { appName, companyId } = req.body;
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };

        // Check if companyId is provided
        if (!companyId) {
            return res.status(400).json({ message: "companyId is required" });
        }

        // Fetch the company by ID
        const company = await Company.findById(companyId);
        if (!company) {
            return res.status(404).json({ message: "Company not found." });
        }

        // Initialize the update data with the appName
        const updateData: any = { appName };

        // Handle file uploads (logo, lightLogo, favicon)
        if (files?.logo) {
            updateData.logo = files.logo[0].filename;
        }

        if (files?.lightLogo) {
            updateData.lightLogo = files.lightLogo[0].filename;
        }

        if (files?.favicon) {
            updateData.favicon = files.favicon[0].filename;
        }

        // Prepare the updated settings object
        const updatedSettings = {
            appName,
            email: company.email,
            companyId: company._id,
            logo: updateData.logo ? `uploads/company/${updateData.logo}`: null,
            lightLogo: updateData.lightLogo ? `uploads/company/${updateData.lightLogo}` : null,
            favicon: updateData.favicon ? `uploads/company/${updateData.favicon}` : null,
        };

        // Update the company with new settings
        const updatedCompany = await Company.findByIdAndUpdate(
            companyId,
            {
                $set: {
                    ...updateData,
                    settings: updatedSettings, // Save the updated settings
                }
            },
            { new: true }
        );

        // Prepare the response data
        const responseData = {
            appName: updatedCompany?.settings?.appName,
            email: updatedCompany?.email,
            companyId: updatedCompany?._id,
            settings: updatedCompany?.settings,
        };
        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.General_settings_updated, responseData);

    } catch (error) {
        // Handle any errors
        return res.status(500).json({
            message: "Error updating general settings",
            error: error
        });
    }
};

export const getGeneralSettings = async (req: Request, res: Response) => {
    try {
        const companyId = req.body.companyId; 
        const company = await Company.findById(companyId)
            .select('appName logo lightLogo favicon settings') 
            .lean(); 

        if (!company) {
            // return res.status(StatusCodes.NOT_FOUND).json(
            //     prepareErrorResponse("Company not found")
            // );
        }

        // Access settings based on the actual structure of the company object
        const settings = {
            appName: company.settings?.appName, 
            logo: company.settings?.logo ? `${company.settings?.logo}` : null,
            lightLogo: company.settings?.lightLogo ? `${company.settings?.lightLogo}` : null,
            favicon: company.settings?.favicon ? `${company.settings?.favicon}` : null
        };

        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Company_settings_fetched, { settings });
    } catch (error) {
        console.error(error);
        // return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json(
        //     prepareErrorResponse("An error occurred while fetching the company settings")
        // );
    }
};

export const updateGeneralSettings = async (req: Request, res: Response) => {
    try {
         const { appName } = req.body;
        const companyId = req.body.companyId || req.user?._id;
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };

        // Get current settings to handle file deletions
        const currentSettings = await Company.findById(companyId)
            .select('settings logo lightLogo favicon') // Ensure the current settings are fetched
            .lean();

        const updateData: any = {};
        if (appName) updateData.appName = appName;

        // Handle each file upload and deletion of old files
        if (files?.logo) {
            if (currentSettings?.settings?.logo) {
                await deleteOldFile(currentSettings.settings.logo, 'company');
            }
            updateData.logo = files.logo[0].filename;
        }

        if (files?.lightLogo) {
            if (currentSettings?.settings?.lightLogo) {
                await deleteOldFile(currentSettings.settings.lightLogo, 'company');
            }
            updateData.lightLogo = files.lightLogo[0].filename;
        }

        if (files?.favicon) {
            if (currentSettings?.settings?.favicon) {
                await deleteOldFile(currentSettings.settings.favicon, 'company');
            }
            updateData.favicon = files.favicon[0].filename;
        }

        // Update the company settings with the new files and appName
        const updatedCompany = await Company.findByIdAndUpdate(
            companyId,
            { $set: { ...updateData, settings: { ...currentSettings?.settings, ...updateData } } },
            { new: true, select: 'appName logo lightLogo favicon settings' }
        );


        // Construct response with full URLs
        const responseData = {
            appName: updatedCompany.settings?.appName,
            logo: updatedCompany.settings?.logo ? `uploads/company/${updatedCompany.settings.logo}` : null,
            lightLogo: updatedCompany.settings?.lightLogo ? `uploads/company/${updatedCompany.settings.lightLogo}` : null,
            favicon: updatedCompany.settings?.favicon ? `uploads/company/${updatedCompany.settings.favicon}` : null
        };

        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.General_settings_updated, { settings: responseData });
    } catch (error) {
        console.error(error);
        // return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json(
        //     prepareErrorResponse("An error occurred while updating the company settings")
        // );
    }
};

async function deleteOldFile(filename: string, type: string) {
    const filePath = `./uploads/${type}/${filename}`;
    return isRemoveImageFromStorage(filename, filePath);
}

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
            timezone,
            systemDateFormat,
            systemTimeFormat
        } = req.body;

        const companyId = req.body.companyId || req.user?._id;
        
        if (!companyId) {
            // return res.status(StatusCodes.BAD_REQUEST).json(
            //     prepareErrorResponse("Company ID is required")
            // );
        }

        // Validate references exist
        if (timezone) {
            const tzExists = await Timezone.exists({ _id: timezone, isDeleted: 0 });
            if (!tzExists) {
                // return res.status(StatusCodes.BAD_REQUEST).json(
                //     prepareErrorResponse("Invalid timezone selected")
                // );
            }
        }

        if (systemDateFormat) {
            const dfExists = await DateFormat.exists({ _id: systemDateFormat, isDeleted: 0 });
            if (!dfExists) {
                // return res.status(StatusCodes.BAD_REQUEST).json(
                //     prepareErrorResponse("Invalid date format selected")
                // );
            }
        }

        if (systemTimeFormat) {
            const tfExists = await TimeFormat.exists({ _id: systemTimeFormat, isDeleted: 0 });
            if (!tfExists) {
                // return res.status(StatusCodes.BAD_REQUEST).json(
                //     prepareErrorResponse("Invalid time format selected")
                // );
            }
        }

        const updateData: any = {
            company: {
                ...(companyName && { companyName }),
                ...(companyEmail && { companyEmail }),
                ...(mobile && { mobile }),
                ...(address && { address }),
                ...(currencyIcon && { currencyIcon }),
                ...(guardNumberPrefix && { guardNumberPrefix }),
                ...(clientNumberPrefix && { clientNumberPrefix }),
                ...(timezone && { timezone }),
                ...(systemDateFormat && { systemDateFormat }),
                ...(systemTimeFormat && { systemTimeFormat })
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
            // return res.status(StatusCodes.NOT_FOUND).json(
            //     prepareErrorResponse("Company not found")
            // );
        }

        return await prepareSuccessResponse(
            StatusCodes.OK, 
            req, 
            res, 
            AppString.Company_settings_updated, 
            updatedCompany.company
        );
    } catch (error) {
        console.error(error);
        // return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json(
        //     prepareErrorResponse("An error occurred while updating the company settings")
        // );
    }
}

export const getCompanySettings = async (req: Request, res: Response) => {
    try {
        const companyId = req.body.companyId || req.user?._id;
        
        // Validate companyId exists
        if (!companyId) {
            // return res.status(StatusCodes.BAD_REQUEST).json(
            //     prepareErrorResponse("Company ID is required")
            // );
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
            // return res.status(StatusCodes.NOT_FOUND).json(
            //     prepareErrorResponse("Company not found or has been deleted")
            // );
        }

        // Handle cases where referenced documents might be null due to match conditions
        const settings = {
            ...company.company,
            timezone: company.company.timezone || { name: '', value: '' },
            systemDateFormat: company.company.systemDateFormat || { format: '' },
            systemTimeFormat: company.company.systemTimeFormat || { format: '' }
        };

        return await prepareSuccessResponse(
            StatusCodes.OK, 
            req, 
            res, 
            AppString.Company_settings_fetched, 
            settings
        );
    } catch (error) {
        console.error('Error fetching company settings:', error);
        // return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json(
        //     prepareErrorResponse("An error occurred while fetching the company settings")
        // );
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
            timezone,
            systemDateFormat,
            systemTimeFormat
        } = req.body;

        const companyId = req.body.companyId || req.user?._id;

        // Check if company exists and not deleted
        const existingCompany = await Company.findOne({
            _id: companyId,
            isDeleted: 0
        });

        // Validate references exist and not deleted
        const validationPromises = [];
        
        if (timezone) {
            validationPromises.push(
                Timezone.findOne({ _id: timezone, isDeleted: 0 })
                    .then(tz => !tz ? Promise.reject("Invalid timezone") : null)
            );
        }

        if (systemDateFormat) {
            validationPromises.push(
                DateFormat.findOne({ _id: systemDateFormat, isDeleted: 0 })
                    .then(df => !df ? Promise.reject("Invalid date format") : null)
            );
        }

        if (systemTimeFormat) {
            validationPromises.push(
                TimeFormat.findOne({ _id: systemTimeFormat, isDeleted: 0 })
                    .then(tf => !tf ? Promise.reject("Invalid time format") : null)
            );
        }

        await Promise.all(validationPromises).catch(error => {
            // return res.status(StatusCodes.BAD_REQUEST).json(
            //     prepareErrorResponse(error)
            // );
        });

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
                ...(timezone && { timezone }),
                ...(systemDateFormat && { systemDateFormat }),
                ...(systemTimeFormat && { systemTimeFormat })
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
            timezone: updatedCompany?.company.timezone || null,
            systemDateFormat: updatedCompany?.company.systemDateFormat || null,
            systemTimeFormat: updatedCompany?.company.systemTimeFormat || null
        };
        console.log(responseData);
        

        return await prepareSuccessResponse(
            StatusCodes.OK, 
            req, 
            res, 
            AppString.Company_settings_updated, 
            responseData
        );

    } catch (error) {
        console.error('Error updating company settings:', error);
        // return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json(
        //     prepareErrorResponse("An error occurred while updating the company settings")
        // );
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
      return res.status(404).json({
        message: "No timezones found."
      });
    }

    // return res.status(200).json({
    //   message: "Timezones retrieved successfully",
    //   data: timezones
      // });
      return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Timezones_retrieved, timezones);
  } catch (error) {
    console.error("Error fetching timezones:", error);
    return res.status(500).json({
      message: "An error occurred while fetching timezones.",
      error: error
    });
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
      return res.status(404).json({
        message: "No time formats found."
      });
    }

    // return res.status(200).json({
    //   message: "Time formats retrieved successfully",
    //   data: timeFormats
      // });
      return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Time_formats_retrieved, timeFormats);
  } catch (error) {
    console.error("Error fetching time formats:", error);
    return res.status(500).json({
      message: "An error occurred while fetching time formats.",
      error: error
    });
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
      return res.status(404).json({
        message: "No date formats found."
      });
    }

    // return res.status(200).json({
    //   message: "Date formats retrieved successfully",
    //   data: dateFormats
      // });
      return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Date_formats_retrieved, dateFormats);
  } catch (error) {
    console.error("Error fetching date formats:", error);
    return res.status(500).json({
      message: "An error occurred while fetching date formats.",
      error: error
    });
  }
};

export default {
    createCompany,
    getAllCompany,
    updateCompany,
    deleteCompany,
    createGeneralSettings,
    getGeneralSettings,
    updateGeneralSettings,
    createcompanySettings,
    getCompanySettings,
    updateCompanySettings,
    getTimezones,
    getTimeFormats,
    getDateFormats
};
