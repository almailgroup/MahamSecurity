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
    })
  //   .superRefine(async (data, ctx) => {
  //     const userId = (req.user as any)?._id;

  //     if (!data.title || !data.date || !userId) return;

  //     const duplicate = await someCheckHolidayTitleExists(
  //       data.title,
  //       userId,
  //       new Date(data.date)
  //     );

  //     if (duplicate) {
  //       ctx.addIssue({
  //         path: ["title"],
  //         message: req.t("holidaySetting.Holiday_setting_title_exist"),
  //         code: "custom",
  //       });

  //       ctx.addIssue({
  //         path: ["date"],
  //         message: req.t("holidaySetting.Holiday_setting_date_exist"),
  //         code: "custom",
  //       });
  //     }
  //   });

  return z.array(singleHolidaySchema);
};

export default {
  holidaySettingValidator,
};
