import { StatusCodes } from "http-status-codes";
import {
    prepareErrorResponse,
    prepareSuccessResponse
} from "../../utils/handler/responseHandler";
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
        const { type, description, lang } = req.body;
        const languageField = lang === "en" ? { en: { description } } : { ar: { description } };

        const cms = await CmsModel.findOneAndUpdate(
            { user: companyId, type },
            { $set: { ...languageField } },
            { new: true, upsert: true }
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
        }).select("-user -_id -type -createdAt -updatedAt -__v");

        if (!cms) {
            return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Term_and_condition_retrieved", {});
        }
        if (lang && (lang === "en" || lang === "ar")) {
            const langData = (cms as any)[lang] || {};
            return prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "cms.Term_and_condition_retrieved",
                { description: langData.description || cms.description }
            );
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "cms.Term_and_condition_retrieved", cms);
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
    getcms
};
