import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import {
  AssetAssignmentLevel,
  AssetCondition,
} from "../../enum";

const objectIdIssue = (req: Request, path: string, messageKey: string) => ({
  path: [path],
  code: z.ZodIssueCode.custom,
  message: req.t(messageKey),
});

const photoSchema = (req: Request) =>
  z.object({
    name: z.string().min(1, req.t("asset.photos_invalid")),
    fileUrl: z.string().optional().nullable(),
    path: z.string().optional().nullable(),
    fileType: z.string().optional().nullable(),
    type: z.string().optional().nullable(),
    fileSize: z.number().optional().nullable(),
    size: z.number().optional().nullable(),
    thumbnail: z.string().optional().nullable(),
  }).superRefine((data, ctx) => {
    if (!data.fileUrl && !data.path) {
      ctx.addIssue({
        path: ["fileUrl"],
        code: z.ZodIssueCode.custom,
        message: req.t("asset.photos_invalid"),
      });
    }
    const fileType = data.fileType || data.type;
    if (
      fileType &&
      !["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(fileType)
    ) {
      ctx.addIssue({
        path: ["fileType"],
        code: z.ZodIssueCode.custom,
        message: req.t("asset.photos_invalid_type"),
      });
    }
  });

const categorySchema = (req: Request) =>
  z
    .string({
      required_error: req.t("asset.category_required"),
      invalid_type_error: req.t("asset.category_invalid"),
    })
    .refine((value) => mongoose.Types.ObjectId.isValid(value), {
      message: req.t("asset.category_invalid"),
    });

const conditionSchema = (req: Request) =>
  z.number({ invalid_type_error: req.t("asset.condition_invalid") }).refine(
    (value) => Object.values(AssetCondition).includes(value),
    { message: req.t("asset.condition_invalid") }
  );

export const createAssetValidator = (req: Request) =>
  z.object({
    name: z.string().trim().min(2, req.t("asset.name_min")),
    assetTag: z.string().trim().min(1, req.t("asset.asset_tag_required")),
    serialNumber: z.string().trim().optional().nullable(),
    category: categorySchema(req),
    condition: conditionSchema(req).optional().nullable(),
    description: z.string().trim().optional().nullable(),
    photos: z.array(photoSchema(req)).max(5).optional().nullable(),
  });

export const updateAssetValidator = (req: Request) =>
  z.object({
    name: z.string().trim().min(2, req.t("asset.name_min")).optional(),
    assetTag: z.string().trim().min(1, req.t("asset.asset_tag_required")).optional(),
    serialNumber: z.string().trim().optional().nullable(),
    category: categorySchema(req).optional(),
    condition: conditionSchema(req).optional().nullable(),
    description: z.string().trim().optional().nullable(),
    photos: z.array(photoSchema(req)).max(5).optional().nullable(),
  });

export const assetStatusValidator = (req: Request) =>
  z.object({
    isActive: z
      .number()
      .refine((value) => value === 1 || value === 2, {
        message: req.t("asset.is_active_invalid"),
      }),
  });

export const createAssignmentValidator = (req: Request) =>
  z.object({
    level: z
      .number()
      .refine((value) => value === AssetAssignmentLevel.SUPERVISOR_TO_GUARD, {
        message: req.t("asset.level_invalid"),
      })
      .optional(),
    toUserId: z.string().min(1, req.t("asset.to_user_required")),
    toSiteId: z.string().optional().nullable(),
    assetIds: z
      .array(z.string())
      .min(1, req.t("asset.asset_ids_required")),
    notes: z.string().optional().nullable(),
    conditionAtAssign: conditionSchema(req).optional().nullable(),
  }).superRefine((data, ctx) => {
    if (!mongoose.Types.ObjectId.isValid(data.toUserId)) {
      ctx.addIssue(objectIdIssue(req, "toUserId", "asset.to_user_invalid"));
    }
    if (data.toSiteId && !mongoose.Types.ObjectId.isValid(data.toSiteId)) {
      ctx.addIssue(objectIdIssue(req, "toSiteId", "asset.to_user_invalid"));
    }
    data.assetIds.forEach((id, index) => {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        ctx.addIssue({
          path: ["assetIds", index],
          code: z.ZodIssueCode.custom,
          message: req.t("asset.asset_ids_invalid"),
        });
      }
    });
  });

export const assignmentActionValidator = (req: Request) =>
  z.object({
    notes: z.string().optional().nullable(),
    lineIds: z.array(z.string()).optional().nullable(),
    conditionAtReturn: conditionSchema(req).optional().nullable(),
    damageNotes: z.string().optional().nullable(),
    lostNotes: z.string().optional().nullable(),
  }).superRefine((data, ctx) => {
    (data.lineIds || []).forEach((id, index) => {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        ctx.addIssue({
          path: ["lineIds", index],
          code: z.ZodIssueCode.custom,
          message: req.t("asset.line_ids_invalid"),
        });
      }
    });
  });

export const reassignGuardValidator = (req: Request) =>
  z.object({
    fromGuardId: z.string().min(1, req.t("asset.from_guard_required")),
    toGuardId: z.string().min(1, req.t("asset.to_guard_required")),
    notes: z.string().optional().nullable(),
  }).superRefine((data, ctx) => {
    if (!mongoose.Types.ObjectId.isValid(data.fromGuardId)) {
      ctx.addIssue(objectIdIssue(req, "fromGuardId", "asset.to_user_invalid"));
    }
    if (!mongoose.Types.ObjectId.isValid(data.toGuardId)) {
      ctx.addIssue(objectIdIssue(req, "toGuardId", "asset.to_user_invalid"));
    }
    if (data.fromGuardId === data.toGuardId) {
      ctx.addIssue({
        path: ["toGuardId"],
        code: z.ZodIssueCode.custom,
        message: req.t("asset.same_guard"),
      });
    }
  });

export default {
  createAssetValidator,
  updateAssetValidator,
  assetStatusValidator,
  createAssignmentValidator,
  assignmentActionValidator,
  reassignGuardValidator,
};
