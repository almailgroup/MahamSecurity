import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import {
  AssetAssignmentLevel,
  AssetCondition,
  UserType,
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

const ASSET_NAME_MAX = 50;
const ASSET_SERIAL_MAX = 50;
const ASSET_DESCRIPTION_MAX = 255;
const assetNamePattern = new RegExp("^[\\p{L}\\p{N} ._\\-]+$", "u");
const assetSerialPattern = new RegExp("^[\\p{L}\\p{N}._\\-/]+$", "u");

const nameSchema = (req: Request) =>
  z
    .string({
      required_error: req.t("asset.name_required"),
      invalid_type_error: req.t("asset.name_required"),
    })
    .trim()
    .min(1, req.t("asset.name_required"))
    .min(2, req.t("asset.name_min"))
    .max(ASSET_NAME_MAX, req.t("asset.name_max"))
    .regex(assetNamePattern, req.t("asset.name_format"));

const serialNumberSchema = (req: Request) =>
  z
    .string({
      required_error: req.t("asset.serial_required"),
      invalid_type_error: req.t("asset.serial_required"),
    })
    .trim()
    .min(1, req.t("asset.serial_required"))
    .min(2, req.t("asset.serial_min"))
    .max(ASSET_SERIAL_MAX, req.t("asset.serial_max"))
    .regex(assetSerialPattern, req.t("asset.serial_format"));

const descriptionSchema = (req: Request) =>
  z
    .string()
    .trim()
    .max(ASSET_DESCRIPTION_MAX, req.t("asset.description_max"))
    .optional()
    .nullable();

const notesSchema = (req: Request) =>
  z
    .string()
    .trim()
    .max(ASSET_DESCRIPTION_MAX, req.t("asset.notes_max"))
    .optional()
    .nullable();

export const createAssetValidator = (req: Request) =>
  z.object({
    name: nameSchema(req),
    serialNumber: serialNumberSchema(req),
    category: categorySchema(req),
    condition: conditionSchema(req).optional().nullable(),
    description: descriptionSchema(req),
    photos: z.array(photoSchema(req)).max(5).optional().nullable(),
  });

export const updateAssetValidator = (req: Request) =>
  z.object({
    name: nameSchema(req).optional(),
    serialNumber: serialNumberSchema(req).optional(),
    category: categorySchema(req).optional(),
    condition: conditionSchema(req).optional().nullable(),
    description: descriptionSchema(req),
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
  z
    .object({
      level: z
        .number()
        .refine(
          (value) =>
            value === AssetAssignmentLevel.COMPANY_TO_SITE ||
            value === AssetAssignmentLevel.SITE_TO_GUARD,
          { message: req.t("asset.level_invalid") }
        )
        .optional(),
      toUserId: z.string().optional().nullable(),
      toSiteId: z.string().optional().nullable(),
      assetIds: z.array(z.string()).min(1, req.t("asset.asset_ids_required")),
      notes: notesSchema(req),
      conditionAtAssign: conditionSchema(req).optional().nullable(),
    })
    .superRefine((data, ctx) => {
      const level =
        data.level ??
        (req.user?.userType === UserType.SITES
          ? AssetAssignmentLevel.SITE_TO_GUARD
          : AssetAssignmentLevel.COMPANY_TO_SITE);

      if (level === AssetAssignmentLevel.COMPANY_TO_SITE) {
        if (!data.toSiteId || !mongoose.Types.ObjectId.isValid(data.toSiteId)) {
          ctx.addIssue(objectIdIssue(req, "toSiteId", "asset.to_site_required"));
        }
      } else {
        if (!data.toUserId || !mongoose.Types.ObjectId.isValid(data.toUserId)) {
          ctx.addIssue(objectIdIssue(req, "toUserId", "asset.to_user_required"));
        }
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
    notes: notesSchema(req),
    lineIds: z.array(z.string()).optional().nullable(),
    conditionAtReturn: conditionSchema(req).optional().nullable(),
    damageNotes: notesSchema(req),
    lostNotes: notesSchema(req),
    /** Guard return destination: company pool or site pool */
    returnTo: z.enum(["company", "site"]).optional().nullable(),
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
    notes: notesSchema(req),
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
