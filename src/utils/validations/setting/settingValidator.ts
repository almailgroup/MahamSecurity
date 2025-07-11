import { z } from "zod";
import { Request } from "express";

export const settingValidator = (req: Request) =>
    z.object({
        type: z.number({
            required_error: req.t("validation.type_required")
        }),
        days: z.number({
            required_error: req.t("validation.days_required")
        }).refine(val => val >= 0, {
            message: req.t("setting.days_min")
        }).refine(val => val <= 31, {
            message: req.t("setting.days_max")
        }),
    });

export default {
    settingValidator
};
