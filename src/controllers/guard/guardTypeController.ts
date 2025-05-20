import { Request, Response } from "express";
import { GuardType } from "../../models/guardTypeModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { UserPayload } from "../../utils/interface/user";
import { Guard } from "../../models/guardModel";
import { Types } from "mongoose";
import { getCompanyId } from "../../utils/helper/userHelper";


// CREATE GuardType
export const createGuardType = async (req: Request, res: Response) => {
    try {
        const companyId = (req.user as UserPayload)._id;
        const { title } = req.body;

        const existing = await GuardType.findOne({
            title: { $regex: `^${title}$`, $options: "i" },
            company: companyId,
            isDeleted: 0,
        });

        if (existing) {
            return await prepareErrorResponse(
                req,
                res,
                "guardType.GuardType_already_exists",
                StatusCodes.CONFLICT
            );
        }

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
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search as string;

        const companyId = (req.user as UserPayload)._id;

        const query: any = {
            isDeleted: 0,
            company: companyId,
        };

        if (search) {
            query.title = { $regex: search, $options: "i" };
        }

        // Fields to return: only _id and title as in your sample
        const projection = "title isActive";

        const [guardTypes, total] = await Promise.all([
            GuardType.find(query)
                .select(projection)
                .skip(skip)
                .limit(limit)
                .sort({ title: 1 })
                .collation({ locale: 'en', strength: 2 }),
            GuardType.countDocuments(query),
        ]);

        const meta = {
            total,
            page,
            limit,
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
        const companyId = (req.user as UserPayload)._id;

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

            if (existing) {
                return await prepareErrorResponse(
                    req,
                    res,
                    "guardType.GuardType_already_exists",
                    StatusCodes.CONFLICT
                );
            }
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
        const companyId = (req.user as UserPayload)._id;
        const guardType = await GuardType.findOne({ _id, company: companyId });
        if (!guardType) {
            return throwError("guardType.GuardType_not_found", StatusCodes.NOT_FOUND);
        }
        if (guardType.isDeleted === 1) {
            return throwError("guardType.GuardType_already_deleted", StatusCodes.BAD_REQUEST);
        }
        const guardsUsingType = await Guard.findOne({company: companyId, guardType: _id });
        if (guardsUsingType) {
            return throwError(
                "guardType.GuardType_in_use_by_guard",
                StatusCodes.BAD_REQUEST
            );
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

        const companyId = await getCompanyId(req);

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

        // Update and save
        guardType.isActive = newStatus;
        await guardType.save();

        const message = newStatus === 1
            ? "guardType.GuardType_activated"
            : "guardType.GuardType_deactivated";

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
    activeGuardTypes
}
