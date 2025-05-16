import { z } from "zod";
import { Request } from "express";
import { Package } from "../../../models/packageModel";

export const packageValidator = (req: Request) =>
    z.object({
        title: z.preprocess(
            val => typeof val === "string" ? val.trim() : val,
            z.string({
                required_error: req.t("validation.title_required")
            })
                .min(2, req.t("validation.title_min"))
                .max(255, req.t("validation.title_max"))
        )
            .superRefine(async (title, ctx: any) => {
                title = title.trim();
                const existingTitle = await Package.findOne({
                    title: { $regex: `^${title}$`, $options: "i" },
                    isDeleted: 0
                });
                if (existingTitle) {
                    ctx.addIssue({
                        message: req.t("package.Package_title_already_exists"),
                    });
                }
            }),

        interval: z.preprocess(
            Number,
            z.number({
                required_error: req.t("validation.interval_required"),
                invalid_type_error: req.t("validation.interval_invalid")
            }).int().min(0).max(3) // Enum range: 0 - 3
        ),

        amount: z.preprocess(
            Number,
            z.number({
                required_error: req.t("validation.amount_required"),
                invalid_type_error: req.t("validation.amount_invalid")
            }).gt(0, req.t("validation.amount_gt_zero"))
        ),


        guardLimit: z.preprocess(
            Number,
            z.number({
                required_error: req.t("validation.guard_limit_required"),
                invalid_type_error: req.t("validation.guard_limit_invalid")
            }).int().gt(0, req.t("validation.guard_limit_gt_zero"))
        ),

        siteLimit: z.preprocess(
            Number,
            z.number({
                required_error: req.t("validation.site_limit_required"),
                invalid_type_error: req.t("validation.site_limit_invalid")
            }).int().gt(0, req.t("validation.site_limit_gt_zero"))
        ),


        showUserLoggedHistory: z.preprocess(
            val => val === 'true' || val === true,
            z.boolean({
                required_error: req.t("validation.show_user_logged_history_required")
            })
        ),

        couponApplicable: z.preprocess(
            val => val === 'true' || val === true,
            z.boolean({
                required_error: req.t("validation.coupon_applicable_required")
            })
        )
    });

export default {
    packageValidator
}