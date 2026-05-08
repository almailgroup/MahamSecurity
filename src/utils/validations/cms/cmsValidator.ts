import { z } from "zod";
import { Request } from "express";

export const cmsValidator = (req: Request) =>
    z.object({
        type: z.number({
            required_error: req.t("validation.type_required")
        }),
        lang: z
            .enum(["en", "ar", "hi", "ur"], {
                invalid_type_error: req.t("validation.language_required"),
            }),
        description: z.preprocess(
            val => typeof val === "string" ? val.trim() : val,
            z.string({
                required_error: req.t("validation.description_required")
            }).min(2, req.t("validation.description_min"))
        )
    });

export default {
    cmsValidator
};
