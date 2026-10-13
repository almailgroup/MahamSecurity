import { StatusCodes } from "http-status-codes";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { Request, Response } from "express";
import { getCompanyId, getCompanyIdFromUser } from "../../utils/helper/userHelper";
import { throwError } from "../../utils/handler/errorHandler";
import { CmsModel } from "../../models/cmsModel";
import { UserType } from "../../utils/enum";

export const createcms = async (req: Request, res: Response) => {
    try {
        let companyId;
        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(req.user.userType)) {
            companyId = await getCompanyIdFromUser(req);
        } else {
            companyId = await getCompanyId(req);
        }
        const { type, descriptions } = req.body;
        const languageField = {
            type,
            en: { description: descriptions.en },
            ar: { description: descriptions.ar },
            hi: { description: descriptions.hi },
            ur: { description: descriptions.ur },
        };

        const cms = await CmsModel.findOneAndUpdate(
            { user: companyId, type },
            { $set: languageField, $unset: { description: "" } },
            { new: true, upsert: true, runValidators: true }
        );
        return prepareSuccessResponse(
            cms.isNew ? StatusCodes.CREATED : StatusCodes.OK,
            req,
            res,
            "cms.Term_and_condition_updated"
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

export const getcms = async (req: Request, res: Response) => {
    try {
        let companyId;
        if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(req.user.userType)) {
            companyId = await getCompanyIdFromUser(req);
        } else {
            companyId = await getCompanyId(req);
        }
        const { type, lang } = req.query;

        if (!type) {
            return throwError("cms.Missing_required_fields", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const cms = await CmsModel.findOne({
            user: companyId,
            type: Number(type),
        }).select("-user -_id -type -description -createdAt -updatedAt -__v");

        if (!cms) {
            return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Cms_retrieved", {});
        }
        const langKey = Array.isArray(lang) ? lang[0] : lang;
        if (typeof langKey === "string" && ["en", "ar", "hi", "ur"].includes(langKey)) {
            const langData = (cms as any)[langKey] || {};
            return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Cms_retrieved", {
                description: langData.description || "",
            });
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Cms_retrieved", cms);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getPublicCms = async (req: Request, res: Response) => {
    try {
        const { type } = req.query;
        const lang: any = req.headers.lang || "ar";

        if (!type) return throwError("cms.Missing_required_fields", StatusCodes.UNPROCESSABLE_ENTITY);

        const [cms] = await CmsModel.aggregate([
            {
                $match: {
                    type: Number(type),
                },
            },
            {
                $lookup: {
                    from: "users",
                    localField: "user",
                    foreignField: "_id",
                    as: "userData",
                },
            },
            {
                $unwind: "$userData",
            },
            {
                $match: {
                    "userData.userType": 1, // Only Super Admin
                },
            },
            {
                $project: {
                    _id: 1,
                    type: 1,
                    en: 1,
                    ar: 1,
                    hi: 1,
                    ur: 1,
                    createdAt: 1,
                    updatedAt: 1,
                    "userData._id": 1,
                    "userData.name": 1,
                    "userData.email": 1,
                    "userData.mobile": 1,
                    "userData.userType": 1,
                },
            },
        ]);

        if (!cms) return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.not_found", {});

        // If language is specified, return only that description
        if (lang && ["en", "ar", "hi", "ur"].includes(String(lang))) {
            return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Cms_retrieved", {
                description: cms[lang]?.description || "",
                type: cms.type,
                user: cms.userData,
            });
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Cms_retrieved", cms);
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
    createcms,
    getcms,
    getPublicCms,
};
