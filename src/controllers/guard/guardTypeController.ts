import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { GuardType } from "../../models/guardTypeModel";
import {
    prepareErrorResponse,
    preparePaginationResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { Guard } from "../../models/guardModel";
import { getCompanyId } from "../../utils/helper/userHelper";
import { UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";

// CREATE GuardType
export const createGuardType = async (req: Request, res: Response) => {
    try {
        const companyId: any = await getCompanyId(req);

        const { title } = req.body;

        const existing = await GuardType.findOne({
            title: { $regex: `^${title}$`, $options: "i" },
            company: companyId,
            isDeleted: 0,
        });

        const newGuardType = new GuardType({
            title,
            company: companyId,
        });

        await newGuardType.save();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "guardType.GuardType_created");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// READ all GuardTypes (not deleted) with Pagination
export const getGuardTypes = async (req: Request, res: Response) => {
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

        const query: any = {
            isDeleted: 0,
            company: companyId,
        };

        if (search) {
            query.title = { $regex: search, $options: "i" };
        }

        if (isActive === "1" || isActive === "2") {
            query.isActive = Number(isActive);
        }

        const projection = "title isActive";

        const [guardTypes, total] = await Promise.all([
            GuardType.find(query)
                .select(projection)
                .skip(skip)
                .limit(limit)
                .sort({ title: 1 })
                .collation({ locale: "en", strength: 2 }),
            GuardType.countDocuments(query),
        ]);

        const meta = {
            total,
            page: page || 1,
            limit: limit || total,
        };

        return await preparePaginationResponse(StatusCodes.OK, req, res, guardTypes, meta);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// UPDATE GuardType by ID
export const updateGuardType = async (req: Request, res: Response) => {
    try {
        const { _id, title, isActive } = req.body;
        const companyId: any = await getCompanyId(req);

        const guardType = await GuardType.findOne({ _id, company: companyId, isDeleted: 0 });

        if (!guardType) {
            return throwError("guardType.GuardType_not_found", StatusCodes.NOT_FOUND);
        }

        if (title) {
            const existing = await GuardType.findOne({
                _id: { $ne: _id },
                title: { $regex: `^${title}$`, $options: "i" },
                company: companyId,
                isDeleted: 0,
            });
        }

        const updateData: Record<string, any> = {};
        if (title) updateData.title = title;
        if (isActive !== undefined) updateData.isActive = isActive;

        await GuardType.findByIdAndUpdate(
            _id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "guardType.GuardType_updated");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// DELETE GuardType by ID (Soft Delete)
export const deleteGuardType = async (req: Request, res: Response) => {
    try {
        const { _id } = req.body;
        const companyId: any = await getCompanyId(req);

        const guardType = await GuardType.findOne({ _id, company: companyId });
        if (!guardType) {
            return throwError("guardType.GuardType_not_found", StatusCodes.NOT_FOUND);
        }
        if (guardType.isDeleted === 1) {
            return throwError("guardType.GuardType_already_deleted", StatusCodes.BAD_REQUEST);
        }
        const guardsUsingType = await Guard.findOne({ guardType: _id }).populate({
            path: "user",
            match: {
                companyId,
                isDeleted: 0,
                isActive: 1,
            },
            select: "_id isActive isDeleted",
        });

        if (guardsUsingType && guardsUsingType?.user) {
            return throwError("guardType.Can_not_delete_GuardType", StatusCodes.BAD_REQUEST);
        }
        guardType.isDeleted = 1;
        await guardType.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "guardType.GuardType_deleted");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

// GET all Active and Non-Deleted
export const activeGuardTypes = async (req: Request, res: Response) => {
    try {
        const guardTypeId = req.query.guardTypeId as string;

        if (!guardTypeId || !Types.ObjectId.isValid(guardTypeId)) {
            return throwError("guardType.Invalid_guardTypeId", StatusCodes.BAD_REQUEST);
        }

        const companyId: any = await getCompanyId(req);

        const guardType = await GuardType.findOne({
            _id: guardTypeId,
            isDeleted: 0,
            company: companyId,
        });

        if (!guardType) {
            return throwError("guardType.GuardType_not_found", StatusCodes.NOT_FOUND);
        }

        // Toggle active status
        const newStatus = guardType.isActive === 1 ? 2 : 1;

        // Check if the guard type is in use by any guard
        if (newStatus === 2) {
            const guardsUsingType = await Guard.findOne({ guardType: guardTypeId }).populate({
                path: "user",
                match: {
                    companyId: companyId,
                    isDeleted: 0,
                    isActive: 1,
                },
                select: "_id isActive isDeleted",
            });

            if (guardsUsingType && guardsUsingType.user) {
                return throwError("guardType.Can_not_delete_GuardType", StatusCodes.BAD_REQUEST);
            }
        }

        // Update and save
        guardType.isActive = newStatus;
        await guardType.save();

        const message =
            newStatus === 1 ? "guardType.GuardType_activated" : "guardType.GuardType_deactivated";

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
    createGuardType,
    getGuardTypes,
    updateGuardType,
    deleteGuardType,
    activeGuardTypes,
};
