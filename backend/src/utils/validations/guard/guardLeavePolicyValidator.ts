import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";
import { objectIdValidator } from "../common/commonValidator";

const validateGuardIdParam = (req: Request, ctx: z.RefinementCtx) => {
    const guardIdParam = req.params.assigneeId || req.params.guardId;
    const guardId = typeof guardIdParam === "string" ? guardIdParam : guardIdParam?.[0];
    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
        ctx.addIssue({
            path: ["assigneeId"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.guardId_invalid"),
        });
    }
};

export const guardIdParamValidator = (req: Request) =>
    z.object({}).superRefine((_data, ctx) => {
        validateGuardIdParam(req, ctx);
    });

export const confirmPolicyChangeValidator = (req: Request) =>
    z
        .object({
            newPolicyId: objectIdValidator(req, "policyId"),
            leaveBalanceOverrides: z
                .array(
                    z.object({
                        leaveCode: z.preprocess(
                            (val) => (typeof val === "string" ? val.trim().toUpperCase() : val),
                            z
                                .string({
                                    required_error: req.t("leavePolicy1.leave_code_required"),
                                    invalid_type_error: req.t("leavePolicy1.leave_code_invalid"),
                                })
                                .min(1, req.t("leavePolicy1.leave_code_required"))
                                .max(10, req.t("leavePolicy1.leave_code_invalid"))
                                .regex(/^[A-Z]+$/, req.t("leavePolicy1.leave_code_invalid"))
                        ),
                        allocatedDays: z.coerce
                            .number({
                                required_error: req.t("leavePolicy1.number_of_days_per_year_min"),
                                invalid_type_error: req.t("leavePolicy1.number_of_days_per_year_min"),
                            })
                            .min(0, req.t("leavePolicy1.number_of_days_per_year_min"))
                            .max(365, req.t("leavePolicy1.number_of_days_per_year_max")),
                    })
                )
                .optional(),
        })
        .superRefine((_data, ctx) => {
            validateGuardIdParam(req, ctx);
        });

export default {
    guardIdParamValidator,
    confirmPolicyChangeValidator,
};
