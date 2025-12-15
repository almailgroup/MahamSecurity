import { Request, Response } from "express";
import { Package } from "../../models/packageModel";
import {
    prepareErrorResponse,
    prepareSuccessResponse,
    preparePaginationResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { PackageSummary } from "../../models/packageSummuryModel";

export const createPackage = async (req: Request, res: Response) => {
    try {
        let {
            title,
            interval,
            amount,
            guardLimit,
            siteLimit,
            showUserLoggedHistory,
            couponApplicable,
        } = req.body;
        const packageCreated = await Package.create({
            title,
            interval,
            amount,
            guardLimit,
            siteLimit,
            showUserLoggedHistory,
            couponApplicable,
        });
        return await prepareSuccessResponse(StatusCodes.OK, req, res, "package.Package_created");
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
        const page = parseInt(req.query.page as string);
        const limit = parseInt(req.query.limit as string);
        const skip = page && limit ? (page - 1) * limit : 0;
        const search = ((req.query.search as string) || "").trim();

        const filter: any = { isDeleted: 0 };
        if (search) {
            filter.title = { $regex: search, $options: "i" };
        }

        const totalCount = await Package.countDocuments(filter);

        if (totalCount === 0) {
            return prepareSuccessResponse(StatusCodes.OK, req, res, "package.Package_not_found", {});
        }

        const packages = await Package.find(filter)
            .select(
                "_id title interval amount guardLimit siteLimit showUserLoggedHistory couponApplicable"
            )
            .sort({ amount: -1 })
            .skip(skip)
            .limit(limit);

        return await preparePaginationResponse(StatusCodes.OK, req, res, packages, {
            total: totalCount,
            page: page || 1,
            limit: limit || totalCount,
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
        const {
            packageId,
            title,
            interval,
            amount,
            guardLimit,
            siteLimit,
            showUserLoggedHistory,
            couponApplicable,
        } = req.body;

        const trimmedTitle = title?.trim();

        const updatedPackage = await Package.findOneAndUpdate(
            { _id: packageId },
            {
                $set: {
                    title: trimmedTitle,
                    interval,
                    amount,
                    guardLimit,
                    siteLimit,
                    showUserLoggedHistory,
                    couponApplicable,
                },
            },
            { new: true, runValidators: true }
        );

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

export const deletePackage = async (req: Request, res: Response) => {
    try {
        const packageId = req.query.packageId;
        const packagedoc = await Package.findOne({ _id: packageId, isDeleted: 0 });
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
};

export const getPackageRevenueGraph = async (req: Request, res: Response) => {
    try {
        const now = new Date();
        const year = req.query.year ? parseInt(req.query.year as string) : now.getFullYear();
        const monthsAgo = 11;
        const monthlyData: any[] = [];
        for (let i = 0; i <= monthsAgo; i++) {
            const targetYear = year;
            const targetMonth = i;
            const startOfMonth = new Date(targetYear, targetMonth, 1);
            const endOfMonth = new Date(targetYear, targetMonth + 1, 0);
            const monthlyData1 = await PackageSummary.aggregate([
                {
                    $match: {
                        createdAt: { $gte: startOfMonth, $lte: endOfMonth },
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalAmount: { $sum: "$amount" },
                    },
                },
            ]);

            monthlyData.push({
                month: startOfMonth.toLocaleString("default", { month: "long" }),
                amount: monthlyData1.length > 0 ? monthlyData1[0].totalAmount : 0,
            });
        }
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "package.Package_revenue_graph",
            monthlyData
        );
    } catch (error: any) {
        console.error("Error generating package revenue graph:", error);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export default {
    createPackage,
    getPackage,
    updatePackage,
    deletePackage,
    getPackageRevenueGraph,
};
