import { z } from "zod";
import { Request } from "express";

export const policyTemplateValidator = (req: Request) =>
  z.object({
    _id: z.string().optional(),
    title: z.object({
      en: z.string({ required_error: req.t("validation.title_en_required") }).trim().min(1, req.t("validation.title_en_required")),
      hi: z.string({ required_error: req.t("validation.title_hi_required") }).trim().min(1, req.t("validation.title_hi_required")),
      ar: z.string({ required_error: req.t("validation.title_ar_required") }).trim().min(1, req.t("validation.title_ar_required")),
      ur: z.string({ required_error: req.t("validation.title_ur_required") }).trim().min(1, req.t("validation.title_ur_required")),
    }),
    policyCode: z
      .string({ required_error: req.t("validation.policy_code_required") })
      .trim()
      .min(1, req.t("validation.policy_code_required")),
  });

export default { policyTemplateValidator };
