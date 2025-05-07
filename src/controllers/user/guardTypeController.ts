import { Request, Response } from "express";
import { GuardType } from "../../models/guardTypeModel";
import { AppString } from "../../utils/common/AppString";
import { prepareSuccessResponse } from "../../utils/handler/responseHandler";


// CREATE GuardType
export const createGuardType = async (req: Request, res: Response) => {
    try {
        const { title } = req.body;
        const newGuardType = new GuardType({ title });
        await newGuardType.save();
        return await prepareSuccessResponse(200,req, res, AppString.GuardType_created );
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
        return await prepareSuccessResponse(200, req, res, AppString.GuardType_read_all, {
            items: guardTypes,
            pagination: {
                totalItems: totalCount,
                totalPages,
                currentPage: page,
                pageSize: limit,
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};

// UPDATE GuardType by ID
export const updateGuardType = async (req: Request, res: Response) => {
    try {
        const { id, title, isActive } = req.body;
        if (!id) {
            return res.status(400).json({ message: "ID is required in the request body" });
        }
        const updateData: Partial<{ title: string; isActive: number }> = {};
        if (title) updateData.title = title;
        if (isActive !== undefined) updateData.isActive = isActive;
        const updated = await GuardType.findByIdAndUpdate(
            id,
            updateData,
            { new: true, runValidators: true }
        );
        if (!updated || updated.isDeleted) {
            return await prepareSuccessResponse(404, req, res, AppString.GuardType_not_found );
        }
        return await prepareSuccessResponse(200, req, res, 
           AppString.GuardType_updated
        );
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};



// DELETE GuardType by ID (Soft Delete)
export const deleteGuardType = async (req: Request, res: Response) => {
    try {
        const { id } = req.body;  
        if (!id) {
            return res.status(400).json({ message: "ID is required in the request body" });
        }
        const deleted = await GuardType.findByIdAndUpdate(
            id,
            { isDeleted: 1 }, // Soft delete by setting isDeleted to 1
            { new: true }
        );
        if (!deleted) {
            return await prepareSuccessResponse(404, req, res,  AppString.GuardType_not_found );
        }
        return await prepareSuccessResponse(200, req, res,  AppString.GuardType_deleted );
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};


export default {
    createGuardType,
    getGuardTypes,
    updateGuardType,
    deleteGuardType
}
