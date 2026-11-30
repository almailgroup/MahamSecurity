import { z } from "zod";
import { Request } from "express";

export const holidaySettingValidator = (req: Request) => {
  const singleHolidaySchema = z.object({
    title: z.string().optional(),
    date: z.string().optional(),
  });

  return z
    .object({
      holidays: z.array(singleHolidaySchema),
    })
    .superRefine((data, ctx) => {
      if (data.holidays && data.holidays.length > 0) {
        const first = data.holidays[0];

        // TITLE VALIDATION
        const title = first.title?.trim();
        if (!title) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.title_required"),
            path: ["title"],
          });
        } else if (title.length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.title_min"),
            path: ["title"],
          });
        } else if (title.length > 255) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.title_max"),
            path: ["title"],
          });
        } else if (!/^[\p{L}\p{M}0-9 ]+$/u.test(title)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.title_invalid_chars"),
            path: ["title"],
          });
        }

        // DATE VALIDATION
        const date = first.date;
        if (!date) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.date_required"),
            path: ["date"],
          });
        } else if (isNaN(Date.parse(date))) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.date_invalid_format"),
            path: ["date"],
          });
        } else if (new Date(date) < new Date()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.date_past_not_allowed"),
            path: ["date"],
          });
        }
      }
    });
};

export default {
  holidaySettingValidator,
};
