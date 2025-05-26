import { z } from "zod";
import { Request } from "express";

export const availabilitySettingValidator = (req: Request) =>
  z.object({
    days: z.preprocess(
      (val) => (val === "" ? undefined : val),
      z
        .array(z.number(), {
          required_error: req.t("validation.days_required"),
          invalid_type_error: req.t("validation.days_invalid"),
        })
        .min(1, req.t("validation.days_min"))
        .max(7, req.t("validation.days_max"))
        .refine(
          (days) => days.every((day) => day >= 0 && day <= 6),
          {
            message: req.t("validation.days_invalid_range"),
          }
        )
        .refine(
          (days) => new Set(days).size === days.length,
          {
            message: req.t("validation.days_not_unique"),
          }
        )
    ),
  });

export default {
  availabilitySettingValidator,
};
