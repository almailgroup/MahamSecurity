import { Request } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { AssetCategory } from "../../../models/assetCategoryModel";
import { getCompanyId } from "../../helper/userHelper";

const titleSchema = (req: Request) =>
  z
    .string({
      required_error: req.t("asset.category_title_required"),
      invalid_type_error: req.t("asset.category_title_required"),
    })
    .trim()
    .min(2, req.t("asset.category_title_min"))
    .max(50, req.t("asset.category_title_max"))
    .regex(/^[\p{L}\p{N} .\-_]+$/u, req.t("asset.category_title_format"));

const categoryTitleExists = async (
  title: string,
  companyId: any,
  excludeId?: string
) => {
  const query: any = {
    companyId,
    isDeleted: 0,
    title: { $regex: `^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  };
  if (excludeId && Types.ObjectId.isValid(excludeId)) {
    query._id = { $ne: excludeId };
  }
  return AssetCategory.exists(query);
};

export const createAssetCategoryValidator = (req: Request) =>
  z.object({
    title: titleSchema(req).superRefine(async (title, ctx) => {
      const companyId = await getCompanyId(req);
      if (await categoryTitleExists(title, companyId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("asset.category_already_exists"),
        });
      }
    }),
  });

export const updateAssetCategoryValidator = (req: Request) =>
  z
    .object({
      _id: z
        .string({
          required_error: req.t("asset.category_id_required"),
          invalid_type_error: req.t("asset.category_id_required"),
        })
        .refine((value) => Types.ObjectId.isValid(value), {
          message: req.t("asset.category_id_invalid"),
        }),
      title: titleSchema(req),
    })
    .superRefine(async (data, ctx) => {
      const companyId = await getCompanyId(req);
      if (await categoryTitleExists(data.title, companyId, data._id)) {
        ctx.addIssue({
          path: ["title"],
          code: z.ZodIssueCode.custom,
          message: req.t("asset.category_already_exists"),
        });
      }
    });

export default {
  createAssetCategoryValidator,
  updateAssetCategoryValidator,
};
