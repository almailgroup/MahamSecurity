import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { Visitor } from "../../models/visitorModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import { checkUserExists, findCompanyGuardById, getCompanyId } from "../../utils/helper/userHelper";
import mongoose, { Types } from "mongoose";
import { User } from "../../models/userModel";


export const createVisitor = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { name, mobile, checkIn, checkOut, vehicleNo, purpose, notes } = req.body;
        const phoneCheck = checkValidPhoneNumber(mobile);
        if (!phoneCheck)
            throwError(
                "validation.mobile_invalid",
                StatusCodes.UNPROCESSABLE_ENTITY
            );
        const visitor = await Visitor.create({ name, mobile, checkIn, checkOut, vehicleNo, purpose, notes, guard: userId, site: userId });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.Visitor_created", { visitor });
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export const getVisitor = async (req: Request, res: Response) => {
    try {
        const user = req.user as UserPayload;

        let filter: any = { isDeleted: 0 };

        // Determine filter based on user type
        switch (user.userType) {
            case UserType.GUARD:
                filter.guard = user._id;
                break;
            case UserType.SITES: // Assuming 'site' users fall under this
            case UserType.ADMIN: // Optional: admins might want to fetch all site visitors
            case UserType.SUB_ADMIN:
            case UserType.SUPERVISOR:
            case UserType.COMPANY:
            case UserType.MAINTENANCE:
            case UserType.PATROLLING:
                filter.site = user._id;
                break;
            default:
                throwError(
                    "auth.unauthorized",
                    StatusCodes.FORBIDDEN
                );
        }

        const visitors = await Visitor.find(filter).sort({ createdAt: -1 });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_fetched", { visitors });
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const updateVisitor = async (req: Request, res: Response) => {
    try {
        const { visitorId, name, mobile, checkIn, checkOut, vehicleNo, purpose, notes } = req.body;

        const visitor = await Visitor.findById(visitorId);
        if (!visitor) {
            return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
        }

        // Validate mobile number if provided 
        if (mobile) {
            const phoneCheck = checkValidPhoneNumber(mobile);
            if (!phoneCheck) {
                return throwError("validation.mobile_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
            }
        }

        // Update fields only if they are provided
        if (name !== undefined) visitor.name = name;
        if (mobile !== undefined) visitor.mobile = mobile;
        if (checkIn !== undefined) visitor.checkIn = checkIn;
        if (checkOut !== undefined) visitor.checkOut = checkOut;
        if (vehicleNo !== undefined) visitor.vehicleNo = vehicleNo;
        if (purpose !== undefined) visitor.purpose = purpose;
        if (notes !== undefined) visitor.notes = notes;

        await visitor.save();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_updated", { visitor });

    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const deleteVisitor = async(req: Request, res: Response) => {
    try {
        const visitorId = req.query.visitorId as string;
        if (!mongoose.Types.ObjectId.isValid(visitorId)) {
            return throwError("validation.visitor_id_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        const visitor = await Visitor.findById(visitorId);
        if (!visitor) {
            return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
        }
        if (visitor.isDeleted === 1) {
            return throwError("visitor.visitor_already_deleted", StatusCodes.BAD_REQUEST);
        }
        visitor.isDeleted = 1;
        await visitor.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_deleted");
    } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default {
    createVisitor,
    getVisitor,
    updateVisitor,
    deleteVisitor
}