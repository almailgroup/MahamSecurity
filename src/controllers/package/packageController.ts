import { Request, Response } from "express";
import { Package } from "../../models/packageModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";



export const createPackage = async (req: Request, res: Response) => {
    try {
        let { title, interval, amount, guardLimit, siteLimit, showUserLoggedHistory, couponApplicable } = req.body;
        title = title.trim();
        const existingTitle = await Package.findOne({
            title: { $regex: `^${title}$`, $options: "i" },
            isDeleted: 0
        });
        if (existingTitle) {
            return throwError("package.Package_title_already_exists", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        const packageCreated = await Package.create({ title, interval, amount, guardLimit, siteLimit, showUserLoggedHistory, couponApplicable });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "package.Package_created", packageCreated);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const getPackage = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;
        const search = (req.query.search as string || "").trim();

        const filter: any = { isDeleted: 0 };
        if (search) {
            filter.title = { $regex: search, $options: "i" };
        }

        const totalCount = await Package.countDocuments(filter);

        if (totalCount === 0) {
            return throwError("package.Package_not_found", StatusCodes.NOT_FOUND);
        }

        const packages = await Package.find(filter)
            .select("-_id title interval amount guardLimit siteLimit showUserLoggedHistory couponApplicable")
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "package.Package_retrieved", {
            packages,
            pagination: {
                total: totalCount,
                page,
                limit,
                pages: Math.ceil(totalCount / limit),
            },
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

export const updatePackage = async (req: Request, res: Response) => {
    try {
        const { packageId, title, interval, amount, guardLimit, siteLimit, showUserLoggedHistory, couponApplicable } = req.body;

        if (!packageId || !mongoose.Types.ObjectId.isValid(packageId)) {
            return throwError("package.Invalid_package_id", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const trimmedTitle = title?.trim();

        const existingPackage = await Package.findById(packageId);
        if (!existingPackage) {
            return throwError("package.Package_not_found", StatusCodes.NOT_FOUND);
        }
        const isSameData =
            existingPackage.title.trim().toLowerCase() === trimmedTitle.toLowerCase() &&
            existingPackage.interval === interval &&
            existingPackage.amount === amount &&
            existingPackage.guardLimit === guardLimit &&
            existingPackage.siteLimit === siteLimit &&
            existingPackage.showUserLoggedHistory === showUserLoggedHistory &&
            existingPackage.couponApplicable === couponApplicable;

        if (isSameData) {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "package.Package_title_already_exists")
        }
        if (existingPackage.title.trim().toLowerCase() !== trimmedTitle.toLowerCase()) {
            const titleConflict = await Package.findOne({
                title: { $regex: `^${trimmedTitle}$`, $options: "i" },
                isDeleted: 0,
                _id: { $ne: packageId },
            });

            if (titleConflict) {
                return throwError("package.Package_title_already_exists", StatusCodes.CONFLICT);
            }
        }
        const updatedPackage = await Package.findOneAndUpdate({ _id: packageId, isDeleted: 0 }, { $set: { title: trimmedTitle, interval, amount, guardLimit, siteLimit, showUserLoggedHistory, couponApplicable, }, }, { new: true, runValidators: true });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "package.Package_updated");
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const deletePackage = async(req: Request, res: Response) => {
    try {
        const packageId = req.query.packageId;
        const packagedoc = await Package.findById(packageId);
        if (!packagedoc) {
            return throwError("package.Package_not_found", StatusCodes.NOT_FOUND);
        }
        if (packagedoc.isDeleted === 1) {
            return throwError("package.Package_already_deleted", StatusCodes.UNPROCESSABLE_ENTITY);
        }
        packagedoc.isDeleted = 1;
        await packagedoc.save();
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "package.Package_deleted");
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
    createPackage,
    getPackage,
    updatePackage,
    deletePackage
}