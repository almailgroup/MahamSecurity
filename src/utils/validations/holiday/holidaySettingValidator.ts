// utils/validations/holidaySettingValidator.ts

import { z } from "zod";
import { Request } from "express";

export const holidaySettingValidator = (req: Request) =>
  z
    .object({
      title: z
        .string({
          required_error: req.t("validation.title_required"),
          invalid_type_error: req.t("validation.title_invalid"),
        })
        .min(2, req.t("validation.title_min"))
        .max(500, req.t("validation.title_max")),
      date: z
        .string({
          required_error: req.t("validation.date_required"),
          invalid_type_error: req.t("validation.date_invalid"),
        })
        .nonempty(req.t("validation.date_required"))
        .refine((val) => !isNaN(Date.parse(val)), {
          message: req.t("validation.date_invalid"),
        }),
    })

export default {
  holidaySettingValidator,
};