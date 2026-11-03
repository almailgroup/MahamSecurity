import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { DeliveryType } from "../../models/deliveryTypeModel";
import { getCompanyId } from "../../utils/helper/userHelper";
import { normalizeMultiLangTitle } from "../../utils/helper/multiLangTitleHelper";
import { ensureDeliveryTypes } from "../../utils/helper/deliveryHelper";
import { UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";

export const createDeliveryType = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);
        const title = normalizeMultiLangTitle(req.body.title);
        await ensureDeliveryTypes(companyId);
        await DeliveryType.create({
            title,
            companyId,
        });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "delivery.type_created");
    } catch (error: any) {
        if (error?.code === 11000) {
            return await prepareErrorResponse(req, res, "delivery.type_already_exists", StatusCodes.CONFLICT);
        }
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getDeliveryTypes = async (req: Request, res: Response) => {
    try {
        const { userType } = req.user as UserPayload;
        const companyqueryId = (req.query.companyId as string)?.trim();
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = req.query.search as string;
        const isActive = req.query.isActive as string;

        let companyId: any = await getCompanyId(req);
        if (
            (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) &&
            companyqueryId &&
            mongoose.Types.ObjectId.isValid(companyqueryId)
        ) {
            companyId = new mongoose.Types.ObjectId(companyqueryId);
        }

        await ensureDeliveryTypes(companyId);

        const query: any = { isDeleted: 0, companyId };
        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = { $regex: escaped, $options: "i" };
            query.$or = [{ "title.en": regex }, { "title.hi": regex }, { "title.ar": regex }, { "title.ur": regex }];
        }
        if (isActive === "1" || isActive === "2") query.isActive = Number(isActive);

        const [rows, total] = await Promise.all([
            DeliveryType.find(query)
                .select("title isActive")
                .skip(skip)
                .limit(limit || 0)
                .sort({ "title.en": 1 })
                .collation({ locale: "en", strength: 2 }),
            DeliveryType.countDocuments(query),
        ]);

        return await preparePaginationResponse(StatusCodes.OK, req, res, rows, {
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
};

export const updateDeliveryType = async (req: Request, res: Response) => {
    try {
        const { _id } = req.body;
        const title = normalizeMultiLangTitle(req.body.title);
        const companyId: any = await getCompanyId(req);
        const type = await DeliveryType.findOne({ _id, companyId, isDeleted: 0 });
        if (!type) return throwError("delivery.type_not_found", StatusCodes.NOT_FOUND);
        type.title = title;
        await type.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "delivery.type_updated");
    } catch (error: any) {
        if (error?.code === 11000) {
            return await prepareErrorResponse(req, res, "delivery.type_already_exists", StatusCodes.CONFLICT);
        }
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const toggleDeliveryTypeStatus = async (req: Request, res: Response) => {
    try {
        const typeId = String(req.body?.typeId || req.query.typeId || "");
        const companyId: any = await getCompanyId(req);
        const type = await DeliveryType.findOne({ _id: typeId, isDeleted: 0, companyId });
        if (!type) return throwError("delivery.type_not_found", StatusCodes.NOT_FOUND);

        const newStatus = type.isActive === 1 ? 2 : 1;
        type.isActive = newStatus;
        await type.save();
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            newStatus === 1 ? "delivery.type_activated" : "delivery.type_deactivated"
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
