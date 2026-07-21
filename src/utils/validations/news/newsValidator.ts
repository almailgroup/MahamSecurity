import { z } from "zod";
import { Request } from "express";
import { UserType } from "../../../utils/enum";

const documentSchema = z.object({
  name:        z.string().optional().default(""),
  description: z.string().optional().default(""),
  type:        z.union([z.string(), z.number()]).optional().transform((val) => val !== undefined ? String(val) : "").default(""),
  path:        z.string().optional().default(""),
  fileUrl:     z.string().optional().default(""),
  url:         z.string().optional().default(""),
  size:        z.union([z.string(), z.number()]).optional().transform((val) => val !== undefined ? String(val) : "").default(""),
  thumbnail:   z.string().optional().default(""),
});

// targetType accepts UserType numbers: 3 (Company), 5 (Guard), 8 (Site)
const validTargetTypes = [UserType.COMPANY, UserType.GUARD, UserType.SITES] as const;

export const newsValidator = (req: Request) =>
  z.object({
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

    // Optional — only needed when targetType = Company (3)
    roleCodes: z.array(z.string()).optional().default([]),

    document:  z.array(documentSchema).optional().default([]),
    documents: z.array(documentSchema).optional().default([]),
  });

export default { newsValidator };
