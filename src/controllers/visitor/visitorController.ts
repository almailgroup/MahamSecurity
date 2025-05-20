import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { Visitor } from "../../models/visitorModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import mongoose from "mongoose";
import { findUserByType } from "../../utils/helper/userHelper";
import { User } from "../../models/userModel";


export const createVisitor = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { site, name, mobile, checkIn, checkOut, vehicleNo, purpose, notes } = req.body;
        const findSite = await findUserByType(site, UserType.SITES)
        if (!findSite) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        const visitor = await Visitor.create({ name, mobile, checkIn, checkOut, vehicleNo, purpose, notes, guard: userId, site });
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

        switch (user.userType) {
            case UserType.GUARD:
                filter.guard = user._id;
                break;

            case UserType.SITES:
                filter.site = user._id;
                break;

            case UserType.COMPANY:
            case UserType.ADMIN:
            case UserType.SUB_ADMIN:
            case UserType.SUPERVISOR:
            case UserType.MAINTENANCE:
            case UserType.PATROLLING: {
                // 🔍 Find all site IDs under this company
                const sites = await User.find({
                    company: user._id,
                    userType: UserType.SITES,
                    isDeleted: 0,
                }).select("_id");

                const siteIds = sites.map(site => site._id);

                // 🛡️ No sites found
                if (siteIds.length === 0) {
                    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_fetched", { visitors: [] });
                }

                // 👇 Use $in to match all related site IDs
                filter.site = { $in: siteIds };
                break;
            }

            default:
                return throwError("auth.unauthorized", StatusCodes.FORBIDDEN);
        }

        const visitors = await Visitor.find(filter).sort();

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_fetched",visitors);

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
        const { visitorId, site, name, mobile, checkIn, checkOut, vehicleNo, purpose, notes } = req.body;
        const userId = (req.user as UserPayload)._id;
        const visitor = await Visitor.findOne({ _id: visitorId, guard: userId });
        if (!visitor) {
            return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
        }
        if (site) {
            const findSite = await findUserByType(site, UserType.SITES)
            if (!findSite) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
            visitor.site = site;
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

export const deleteVisitor = async (req: Request, res: Response) => {
    try {
        const visitorId = req.query.visitorId as string;
        const userId = (req.user as UserPayload)._id;

        if (!mongoose.Types.ObjectId.isValid(visitorId)) {
            return throwError("validation.visitor_id_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const visitor = await Visitor.findOne({ _id: visitorId, guard: userId });


        if (!visitor) {
            return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
        }

        if (visitor.isDeleted === 1) {
            return throwError("visitor.visitor_already_deleted", StatusCodes.BAD_REQUEST);
        }

        visitor.isDeleted = 1;
        await visitor.save();

        return prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_deleted");

    } catch (error: any) {
        const message = error?.message || "error.internal_server_error";
        const statusCode = error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR;

        return prepareErrorResponse(req, res, message, statusCode);
    }
};

export default {
    createVisitor,
    getVisitor,
    updateVisitor,
    deleteVisitor
}