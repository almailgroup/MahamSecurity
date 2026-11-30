import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import { languages } from "../../../i18n/i18n";
import { UserType } from "../../enum";
import { DEFAULT_ROLE_TEMPLATES } from "../../helper/roleHelper";

const SEND_TARGET_TYPES = [
  "company",
  "site_management",
  "site_supervisor",
  "guard",
] as const;

const SITE_TARGET_TYPES = ["site_management", "site_supervisor"] as const;
const TEMPLATE_ROLE_CODES: string[] = DEFAULT_ROLE_TEMPLATES.map((t) => t.roleCode);

const parseBoolean = (val: unknown) => {
  if (typeof val === "boolean") return val;
  if (val === 1 || val === "1" || val === "true") return true;
  if (val === 0 || val === "0" || val === "false") return false;
  return Boolean(val);
};

const objectIdArray = (req: Request, messageKey: string) =>
  z
    .array(
      z
        .string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: req.t(messageKey),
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
      targetOwner: z.preprocess(parseBoolean, z.boolean().optional().default(false)),
      roleIds: roleIdArray(req),
      siteIds: objectIdArray(req, "validation.siteId_invalid"),
      guardIds: objectIdArray(req, "validation.guardId_invalid"),
    })
    .superRefine((data, ctx) => {
      const senderType = Number((req.user as any)?.userType);
      const isAdmin =
        senderType === UserType.ADMIN || senderType === UserType.SUB_ADMIN;
      const isCompanyActor =
        senderType === UserType.COMPANY || senderType === UserType.COMPANY_ROLE;
      const targetOwner = isAdmin && data.targetType === "company" ? Boolean(data.targetOwner) : false;
      const hasRoles = Array.isArray(data.roleIds) && data.roleIds.length > 0;

      if (data.targetType === "company") {
        if (isAdmin) {
          if (!targetOwner && !hasRoles) {
            ctx.addIssue({
              path: ["targetOwner"],
              code: z.ZodIssueCode.custom,
              message:
                req.t("validation.company_target_required") ||
                "Select Company Owner and/or at least one Company Role",
            });
          }
        } else if (!hasRoles) {
          ctx.addIssue({
            path: ["roleIds"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.role_ids_required"),
          });
        }
      }

      if (
        isCompanyActor &&
        (SITE_TARGET_TYPES as readonly string[]).includes(data.targetType) &&
        (!data.siteIds || data.siteIds.length === 0)
      ) {
        ctx.addIssue({
          path: ["siteIds"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.site_ids_required"),
        });
      }

      if (isCompanyActor && data.targetType === "guard" && (!data.guardIds || data.guardIds.length === 0)) {
        ctx.addIssue({
          path: ["guardIds"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.guard_ids_required") || "Please select at least one employee.",
        });
      }
    });

export default {
  sendNotificationCreateValidator,
};
