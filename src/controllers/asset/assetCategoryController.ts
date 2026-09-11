import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { AssetCategory } from "../../models/assetCategoryModel";
import { Asset } from "../../models/assetModel";
import { getCompanyId } from "../../utils/helper/userHelper";
import { UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";

const DEFAULT_TITLES = ["Uniform", "Equipment", "Device", "Vehicle", "Other"];

async function seedDefaultCategories(companyId: mongoose.Types.ObjectId | string) {
  const existingCount = await AssetCategory.countDocuments({ companyId, isDeleted: 0 });
  if (existingCount > 0) return;

  await AssetCategory.insertMany(
    DEFAULT_TITLES.map((title) => ({
      companyId,
      title,
      isActive: 1,
      isDeleted: 0,
    }))
  );
}

export const createAssetCategory = async (req: Request, res: Response) => {
  try {
    const companyId: any = await getCompanyId(req);
    const { title } = req.body;

    await AssetCategory.create({
      title: title.trim(),
      companyId,
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "asset.category_created");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAssetCategories = async (req: Request, res: Response) => {
  try {
    const { userType } = req.user as UserPayload;
    const companyqueryId = (req.query.companyId as string)?.trim();

    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = req.query.search as string;
    const isActive = req.query.isActive as string;

    let companyId: any = await getCompanyId(req);
    if (
      (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) &&
      companyqueryId &&
      mongoose.Types.ObjectId.isValid(companyqueryId)
    ) {
      companyId = new mongoose.Types.ObjectId(companyqueryId);
    }

    await seedDefaultCategories(companyId);

    const query: any = {
      isDeleted: 0,
      companyId,
    };

    if (search) {
      query.title = { $regex: search, $options: "i" };
    }

    if (isActive === "1" || isActive === "2") {
      query.isActive = Number(isActive);
    }

    const [rows, total] = await Promise.all([
      AssetCategory.find(query)
        .select("title isActive")
        .skip(skip)
        .limit(limit || 0)
        .sort({ title: 1 })
        .collation({ locale: "en", strength: 2 }),
      AssetCategory.countDocuments(query),
    ]);

    return await preparePaginationResponse(StatusCodes.OK, req, res, rows, {
      total,
      page: page || 1,
      limit: limit || total,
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

export const updateAssetCategory = async (req: Request, res: Response) => {
  try {
    const { _id, title } = req.body;
    const companyId: any = await getCompanyId(req);

    const category = await AssetCategory.findOne({ _id, companyId, isDeleted: 0 });
    if (!category) {
      return throwError("asset.category_not_found", StatusCodes.NOT_FOUND);
    }

    category.title = title.trim();
    await category.save();

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "asset.category_updated");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const toggleAssetCategoryStatus = async (req: Request, res: Response) => {
  try {
    const categoryId = req.query.categoryId as string;

    if (!categoryId || !Types.ObjectId.isValid(categoryId)) {
      return throwError("asset.category_id_invalid", StatusCodes.BAD_REQUEST);
    }

    const companyId: any = await getCompanyId(req);
    const category = await AssetCategory.findOne({
      _id: categoryId,
      isDeleted: 0,
      companyId,
    });

    if (!category) {
      return throwError("asset.category_not_found", StatusCodes.NOT_FOUND);
    }

    const newStatus = category.isActive === 1 ? 2 : 1;
    if (newStatus === 2) {
      const inUse = await Asset.exists({ category: categoryId, companyId, isDeleted: 0 });
      if (inUse) {
        return throwError("asset.category_in_use", StatusCodes.BAD_REQUEST);
      }
    }

    category.isActive = newStatus;
    await category.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      newStatus === 1 ? "asset.category_activated" : "asset.category_deactivated"
    );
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
  createAssetCategory,
  getAssetCategories,
  updateAssetCategory,
  toggleAssetCategoryStatus,
};
