import { Request, Response } from "express";
import { GuardType } from "../../models/guardTypeModel";
import { AppString } from "../../utils/common/AppString";
import { preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";


// CREATE GuardType
export const createGuardType = async (req: Request, res: Response) => {
    try {
        const { title } = req.body;
        const newGuardType = new GuardType({ title });
        await newGuardType.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.GuardType_created);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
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
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};

// UPDATE GuardType by ID
export const updateGuardType = async (req: Request, res: Response) => {
    try {
        const { id, title, isActive } = req.body;

        const updateData: Record<string, any> = {};
        if (title) updateData.title = title;
        if (isActive !== undefined) updateData.isActive = isActive;

        const updated = await GuardType.findByIdAndUpdate(
            id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!updated) {
            return res.status(404).json({ message: AppString.GuardType_not_found });
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.GuardType_updated, updated);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};




// DELETE GuardType by ID (Soft Delete)
export const deleteGuardType = async (req: Request, res: Response) => {
    try {
        const { id } = req.body;
        const guardType = await GuardType.findById(id);
        if (!guardType) {
            return res.status(404).json({ message: AppString.GuardType_not_found });
        }
        if(guardType.isDeleted === 1){
            return res.status(400).json({ message: AppString.GuardType_already_deleted });
        }
        guardType.isDeleted = 1;
        await guardType.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.GuardType_deleted);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};

// GET all Active and Non-Deleted GuardTypes
export const activeGuardTypes = async (req: Request, res: Response) => {
    try {
        const activeTypes = await GuardType.find({ isActive: 1, isDeleted: 0 });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.GuardType_fetched, activeTypes);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};


export default {
    createGuardType,
    getGuardTypes,
    updateGuardType,
    deleteGuardType,
    activeGuardTypes
}
