import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { Visitor } from "../../models/visitorModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import mongoose from "mongoose";
import { findUserByType } from "../../utils/helper/userHelper";
import { User } from "../../models/userModel";
import { Scheduling } from "../../models/schedulingModel";


export const createVisitor = async (req: Request, res: Response) => {
    try {
        const userId = (req.user as UserPayload)._id;
        const { site, name, mobile, checkIn, checkOut, vehicleNo, purpose, notes } = req.body;

        const findSite = await findUserByType(site, UserType.SITES);
        if (!findSite) {
            return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        }

        const now = new Date();
        const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        const rangeEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2, 23, 59, 59, 999));

        const checkInDate = new Date(checkIn);
        const checkOutDate = new Date(checkOut);

        if (checkInDate < todayStart) {
            return throwError("visitor.Check-in_date_cannot_be_in_the_past", StatusCodes.BAD_REQUEST);
        }

        if (checkInDate > checkOutDate) {
            return throwError("visitor.Check-in_must_be_before_or_equal_to_check-out", StatusCodes.BAD_REQUEST);
        }

        // Check for overlapping visitor entry for same site and mobile
        const overlappingVisitor = await Visitor.findOne({
            site,
            mobile,
            isDeleted: 0,
            $or: [
                {
                    checkIn: { $lte: checkOutDate },
                    checkOut: { $gte: checkInDate }
                }
            ]
        });

        if (overlappingVisitor) {
            return throwError("visitor.Overlapping_visitor_entry_exists", StatusCodes.BAD_REQUEST);
        }
        const overlappingSchedule = await Scheduling.findOne({
            siteId: site,
            fromDate: { $lte: checkOutDate },
            toDate: { $gte: checkInDate }
        });

        if (overlappingSchedule) {
            return throwError("visitor.Overlapping_site_scheduling_exists", StatusCodes.BAD_REQUEST);
        }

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
};

export const getVisitor = async (req: Request, res: Response) => {
    try {
        const user = req.user as UserPayload;

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const search = (req.query.search as string)?.trim();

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
                const sites = await User.find({
                    company: user._id,
                    userType: UserType.SITES,
                    isDeleted: 0,
                }).select("_id");

                const siteIds = sites.map(site => site._id);
                if (siteIds.length === 0) {
                    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_fetched", {
                        visitors: [],
                        page,
                        limit,
                        total: 0
                    });
                }

                filter.site = { $in: siteIds };
                break;
            }

            default:
                return throwError("auth.unauthorized", StatusCodes.FORBIDDEN);
        }

        // Add search filter
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { mobile: { $regex: search, $options: "i" } },
                { vehicleNo: { $regex: search, $options: "i" } },
                { notes: { $regex: search, $options: "i" } },
            ];
        }

        const total = await Visitor.countDocuments(filter);

        const visitors = await Visitor.find(filter)
            .select("-createdAt -updatedAt -__v -isDeleted")
            .sort()
            .skip(skip)
            .limit(limit)
            .collation({ locale: 'en', strength: 2 })


        return await preparePaginationResponse(StatusCodes.OK, req, res, visitors, {
            page,
            limit,
            total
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

export const updateVisitor = async (req: Request, res: Response) => {
    try {
        const { visitorId, site, name, mobile, checkIn, checkOut, vehicleNo, purpose, notes } = req.body;
        const userId = (req.user as UserPayload)._id;

        const visitor = await Visitor.findOne({ _id: visitorId, guard: userId });
        if (!visitor) {
            return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
        }

        const updatedSite = site ?? visitor.site;
        const updatedMobile = mobile ?? visitor.mobile;
        const updatedCheckIn = checkIn ?? visitor.checkIn;
        const updatedCheckOut = checkOut ?? visitor.checkOut;

        // Validate site exists (if changed)
        if (site) {
            const findSite = await findUserByType(site, UserType.SITES);
            if (!findSite) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
            visitor.site = site;
        }

        const now = new Date();
        const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        const rangeEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2, 23, 59, 59, 999));

        const checkInDate = new Date(updatedCheckIn);
        const checkOutDate = new Date(updatedCheckOut);

        if (checkInDate < todayStart) {
            return throwError("visitor.Check-in_date_cannot_be_in_the_past", StatusCodes.BAD_REQUEST);
        }

        if (checkInDate > checkOutDate) {
            return throwError("visitor.Check-in_must_be_before_or_equal_to_check-out", StatusCodes.BAD_REQUEST);
        }

        // Overlapping visitor entries (excluding current one)
        const overlappingVisitor = await Visitor.findOne({
            _id: { $ne: visitorId }, // exclude current visitor
            site: updatedSite,
            mobile: updatedMobile,
            isDeleted: 0,
            $or: [
                {
                    checkIn: { $lte: checkOutDate },
                    checkOut: { $gte: checkInDate }
                }
            ]
        });

        if (overlappingVisitor) {
            return throwError("visitor.Overlapping_visitor_entry_exists", StatusCodes.BAD_REQUEST);
        }

        // Scheduling conflict check
        const overlappingSchedule = await Scheduling.findOne({
            siteId: updatedSite,
            fromDate: { $lte: checkOutDate },
            toDate: { $gte: checkInDate }
        });

        if (overlappingSchedule) {
            return throwError("visitor.Overlapping_site_scheduling_exists", StatusCodes.BAD_REQUEST);
        }

        // Update fields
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