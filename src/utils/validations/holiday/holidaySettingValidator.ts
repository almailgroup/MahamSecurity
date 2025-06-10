import { z } from "zod";
import { Request } from "express";
import { someCheckHolidayTitleExists } from "../../helper/userHelper";

export const holidaySettingValidator = (req: Request) => {
  const singleHolidaySchema = z
    .object({
      title: z.preprocess(
        (val) => (val === "" ? undefined : val),
        z
          .string({
            required_error: req.t("validation.title_required"),
            invalid_type_error: req.t("validation.title_invalid"),
          })
          .min(2, req.t("validation.title_min"))
          .max(255, req.t("validation.title_max"))
          .transform((val) => val.trim())
      ),
      date: z.preprocess(
        (val) => (val === "" ? undefined : val),
        z
          .string({
            required_error: req.t("validation.date_required"),
            invalid_type_error: req.t("validation.date_invalid"),
          })
          .refine((val) => !isNaN(Date.parse(val)), {
            message: req.t("validation.date_invalid_format"),
          })
          .refine((val) => new Date(val) >= new Date(), {
            message: req.t("validation.date_past_not_allowed"),
          })
      ),
    });

  return z.object({
    holidays: z.array(singleHolidaySchema)
  }).superRefine((data, ctx) => {
    if (data.holidays && data.holidays.length > 0) {
      const firstHoliday = data.holidays[0];
      if (firstHoliday.title && !/^[a-zA-Z0-9 ]+$/.test(firstHoliday.title)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.title_invalid_chars"),
          path: ["title"]
        });
      }
    }
  });
};

export default {
  holidaySettingValidator,
};