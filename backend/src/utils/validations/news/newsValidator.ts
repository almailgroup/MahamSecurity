import { z } from "zod";
import { Request } from "express";
import { UserType } from "../../../utils/enum";
import { UserPayload } from "../../../utils/interface/user";

const documentSchema = z.object({
  name:        z.string().optional().default(""),
  description: z.string().optional().default(""),
  type:        z.union([z.string(), z.number()]).optional().transform((val) => val !== undefined ? String(val) : "").default(""),
  path:        z.string().optional().default(""),
  fileUrl:     z.string().optional().default(""),
  url:         z.string().optional().default(""),
  size:        z.union([z.string(), z.number()]).optional().transform((val) => val !== undefined ? String(val) : "").default(""),
  thumbnail:   z.string().nullable().optional().default(""),
});

// targetType: 3 Company, 5 Employee, 6 Site Management, 8 Site Supervisor
const validTargetTypes = [
  UserType.COMPANY,
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
] as const;

const parseBoolean = (val: unknown): boolean => {
  if (val === true || val === 1 || val === "1" || val === "true") return true;
  return false;
};

export const newsValidator = (req: Request) =>
  z
    .object({
      _id: z.string().optional(),

      title: z.preprocess(
        (val) => {
          if (val === "" || val === null || val === undefined) return undefined;
          // If object (multilingual) → extract first string value
          if (typeof val === "object") {
            const first = Object.values(val as Record<string, any>).find(
              (v) => typeof v === "string" && v.trim() !== ""
            );
            return first ?? undefined;
          }
          return val;
        },
        z
          .string({ required_error: req.t("validation.title_required") })
          .min(2, req.t("validation.title_min"))
          .max(255, req.t("validation.title_max"))
      ),

      description: z.preprocess(
        (val) => {
          if (val === "" || val === null || val === undefined) return undefined;
          if (typeof val === "object") {
            const first = Object.values(val as Record<string, any>).find(
              (v) => typeof v === "string" && v.trim() !== ""
            );
            return first ?? undefined;
          }
          return val;
        },
        z
          .string({ required_error: req.t("validation.description_required") })
          .min(2, req.t("validation.description_min_length"))
      ),

      targetType: z.preprocess(
        (val) => (val !== undefined && val !== "" ? Number(val) : undefined),
        z.number({ required_error: req.t("validation.target_type_required") })
         .refine((v) => (validTargetTypes as readonly number[]).includes(v), {
           message: req.t("validation.target_type_required"),
         })
      ),

      targetOwner: z.preprocess(parseBoolean, z.boolean().optional().default(false)),

      // Optional — only needed when targetType = Company (3)
      roleCodes: z.array(z.string()).optional().default([]),

      document:  z.array(documentSchema).optional().default([]),
      documents: z.array(documentSchema).optional().default([]),
    })
    .superRefine((data, ctx) => {
      if (data.targetType !== UserType.COMPANY) return;

      const userType = (req.user as UserPayload)?.userType;
      const isAdminCreator =
        userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;
      const hasRoles =
        Array.isArray(data.roleCodes) &&
        data.roleCodes.some((c) => typeof c === "string" && c.trim() !== "");

      if (isAdminCreator) {
        if (!data.targetOwner && !hasRoles) {
          ctx.addIssue({
            path: ["targetOwner"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.company_target_audience_required"),
          });
        }
        return;
      }

      if (!hasRoles) {
        ctx.addIssue({
          path: ["roleCodes"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.role_ids_required"),
        });
      }
    });

export default { newsValidator };
