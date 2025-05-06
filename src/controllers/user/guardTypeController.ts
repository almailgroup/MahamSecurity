import { Request, Response } from "express";
import { GuardType } from "../../models/guardTypeModel";
import { prepareSuccessResponse } from "../../utils/responseHandler";
import { AppString } from "../../utils/common/AppString";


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

// READ all GuardTypes (not deleted)
export const getGuardTypes = async (req: Request, res: Response) => {
    try {
        const guardTypes = await GuardType.find({ isDeleted: 0 });
        return await prepareSuccessResponse(200, req, res, AppString.GuardType_read_all, guardTypes);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};

// READ single GuardType by ID
export const getGuardTypeById = async (req: Request, res: Response) => {
    try {
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({ message: "ID is required in request body" });
        }

        const guardType = await GuardType.findById(id);
        if (!guardType || guardType.isDeleted) {
            return await prepareSuccessResponse(404, req, res,  AppString.GuardType_not_found );
        }

        return await prepareSuccessResponse(200, req, res, 
            AppString.GuardType_single_read,
             guardType,
        );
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
           AppString.GuardType_updated,
            updated,
        );
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: AppString.GuardType_server_error, error });
    }
};



// DELETE GuardType by ID (Soft Delete)
export const deleteGuardType = async (req: Request, res: Response) => {
    try {
        const { id } = req.body;  // Access the id from the request body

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
    getGuardTypeById,
    updateGuardType,
    deleteGuardType
}
