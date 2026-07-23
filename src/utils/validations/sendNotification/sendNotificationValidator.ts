import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import { languages } from "../../../i18n/i18n";
import { DEFAULT_ROLE_TEMPLATES } from "../../helper/roleHelper";

const SEND_TARGET_TYPES = ["company", "site"] as const;
const TEMPLATE_ROLE_CODES: string[] = DEFAULT_ROLE_TEMPLATES.map((t) => t.roleCode);

const siteIdArray = (req: Request) =>
  z
    .array(
      z
        .string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: req.t("validation.siteId_invalid"),
        })
    )
    .optional()
    .default([]);

/** Accept template roleCode (CEO, HR, ...) or legacy Mongo ObjectId */
const roleIdArray = (req: Request) =>
  z
    .array(
      z
        .string()
        .min(1)
        .refine(
          (val) =>
            TEMPLATE_ROLE_CODES.includes(val) ||
            (mongoose.Types.ObjectId.isValid(val) &&
              String(new mongoose.Types.ObjectId(val)) === val),
          { message: req.t("validation.roleId_invalid") }
        )
    )
    .optional()
    .default([]);

const contentItemSchema = (req: Request) =>
  z.object({
    title: z
      .string({ required_error: req.t("validation.title_required") })
      .trim()
      .min(5, req.t("validation.title_min"))
      .max(100, req.t("validation.title_max")),
    description: z
      .string({ required_error: req.t("validation.description_required") })
      .trim()
      .min(10, req.t("validation.description_min_length"))
      .max(500, req.t("validation.description_max_length")),
  });

export const sendNotificationCreateValidator = (req: Request) =>
  z
    .object({
      // Title + description required for every supported language
      contents: z
        .record(z.string(), contentItemSchema(req))
        .refine((val) => val && typeof val === "object", {
          message: req.t("validation.contents_required"),
        })
        .refine((val) => languages.every((lang) => Boolean(val?.[lang]?.title && val?.[lang]?.description)), {
          message: req.t("validation.contents_all_languages_required"),
        })
        .refine(
          (val) => Object.keys(val).every((key) => languages.includes(key)),
          { message: req.t("validation.lang_invalid") }
        ),
      targetType: z.enum(SEND_TARGET_TYPES, {
        required_error: req.t("validation.target_type_required"),
        invalid_type_error: req.t("validation.target_type_invalid"),
      }),
      roleIds: roleIdArray(req),
      siteIds: siteIdArray(req),
    })
    .superRefine((data, ctx) => {
      if (data.targetType === "company" && (!data.roleIds || data.roleIds.length === 0)) {
        ctx.addIssue({
          path: ["roleIds"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.role_ids_required"),
        });
      }
      if (data.targetType === "site" && (!data.siteIds || data.siteIds.length === 0)) {
        ctx.addIssue({
          path: ["siteIds"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.site_ids_required"),
        });
      }
    });

export default {
  sendNotificationCreateValidator,
};
