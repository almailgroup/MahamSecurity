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

const stripHtmlToText = (html: string) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();

const contentItemSchema = (req: Request) =>
  z.object({
    subject: z
      .string({ required_error: req.t("validation.subject_required") })
      .trim()
      .min(5, req.t("validation.title_min"))
      .max(200, req.t("validation.title_max")),
    description: z
      .string({ required_error: req.t("validation.description_required") })
      .refine((val) => stripHtmlToText(val).length > 0, {
        message: req.t("validation.description_required"),
      })
      .refine((val) => stripHtmlToText(val).length >= 10, {
        message: req.t("validation.description_min_length"),
      })
      .refine((val) => stripHtmlToText(val).length <= 5000, {
        message: req.t("validation.description_max_length"),
      })
      .refine((val) => String(val || "").length <= 50000, {
        message: req.t("validation.description_max_length"),
      }),
  });

const attachmentSchema = (req: Request) =>
  z.object({
    path: z
      .string({ required_error: req.t("validation.path_required") || "Attachment path is required" })
      .trim()
      .min(1),
    fileName: z
      .string({ required_error: req.t("validation.file_name_required") || "File name is required" })
      .trim()
      .min(1)
      .max(255),
    mimeType: z.string().trim().optional(),
    size: z.number().optional(),
  });

export const sendEmailCreateValidator = (req: Request) =>
  z
    .object({
      contents: z
        .record(z.string(), contentItemSchema(req))
        .refine((val) => val && typeof val === "object", {
          message: req.t("validation.contents_required"),
        })
        .refine(
          (val) =>
            languages.every(
              (lang) => Boolean(val?.[lang]?.subject && val?.[lang]?.description)
            ),
          {
            message: req.t("validation.contents_all_languages_required"),
          }
        )
        .refine((val) => Object.keys(val).every((key) => languages.includes(key)), {
          message: req.t("validation.lang_invalid"),
        }),
      targetType: z.enum(SEND_TARGET_TYPES, {
        required_error: req.t("validation.target_type_required"),
        invalid_type_error: req.t("validation.target_type_invalid"),
      }),
      roleIds: roleIdArray(req),
      siteIds: siteIdArray(req),
      attachments: z.array(attachmentSchema(req)).optional().default([]),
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
  sendEmailCreateValidator,
};
