import { Request, Response } from "express";
import { GuardType } from "../../models/guardTypeModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";


// CREATE GuardType
export const createGuardType = async (req: Request, res: Response) => {
    try {
        const { title } = req.body;
        const newGuardType = new GuardType({ title });
        await newGuardType.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "guardType.GuardType_created", newGuardType);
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
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search as string;
        const query: any = { isDeleted: 0 };
        if (search) {
            query.title = { $regex: search, $options: "i" }; // case-insensitive search
        }
        const [guardTypes, totalCount] = await Promise.all([
            GuardType.find(query).skip(skip).limit(limit),
            GuardType.countDocuments(query),
        ]);
        const totalPages = Math.ceil(totalCount / limit);
        return await preparePaginationResponse(StatusCodes.OK, req, res, guardTypes, { totalItems: totalCount, totalPages, currentPage: page, pageSize: limit, });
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
        const { guardTypeId, title, isActive } = req.body;

        const updateData: Record<string, any> = {};
        if (title) updateData.title = title;
        if (isActive !== undefined) updateData.isActive = isActive;

        const updated = await GuardType.findByIdAndUpdate(
            guardTypeId,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!updated) {
            return throwError("guardType.GuardType_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "guardType.GuardType_updated", updated);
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
        const { guardTypeId } = req.body;
        const guardType = await GuardType.findById(guardTypeId);
        if (!guardType) {
            return throwError("guardType.GuardType_not_found", StatusCodes.NOT_FOUND);
        }
        if (guardType.isDeleted === 1) {
            return throwError("guardType.GuardType_already_deleted", StatusCodes.BAD_REQUEST);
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

// GET all Active and Non-Deleted GuardTypes
export const activeGuardTypes = async (req: Request, res: Response) => {
    try {
        const activeTypes = await GuardType.find({ isActive: 1, isDeleted: 0 });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "guardType.GuardType_fetched", activeTypes);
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
    activeGuardTypes
}
