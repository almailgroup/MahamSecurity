import { z } from "zod";
import { Request } from "express";

const toOptionalNumber = (val: unknown) => {
    if (val === "" || val === null || val === undefined) return undefined;
    return Number(val);
};

export const selfieReminderSettingValidator = (req: Request) =>
    z.object({
        selfieReminderEnabled: z.boolean({
            required_error: req.t("setting.selfieReminderEnabled_required"),
        }),
        selfieReminderCount: z.preprocess(
            toOptionalNumber,
            z
                .number()
                .int()
                .min(0, { message: req.t("setting.selfieReminderCount_min") })
                .max(20, { message: req.t("setting.selfieReminderCount_max") })
        ),
        selfieActionTimeoutMinutes: z.preprocess(
            toOptionalNumber,
            z
                .number()
                .int()
                .min(1, { message: req.t("setting.selfieActionTimeoutMinutes_min") })
                .max(120, { message: req.t("setting.selfieActionTimeoutMinutes_max") })
        ),
        siteOverrides: z
            .array(
                z.object({
                    siteId: z.string().min(1),
                    selfieReminderEnabled: z.boolean().optional().nullable(),
                    selfieReminderCount: z.preprocess(
                        toOptionalNumber,
                        z
                            .number()
                            .int()
                            .min(0)
                            .max(20)
                            .optional()
                            .nullable()
                    ),
                    selfieActionTimeoutMinutes: z.preprocess(
                        toOptionalNumber,
                        z
                            .number()
                            .int()
                            .min(1)
                            .max(120)
                            .optional()
                            .nullable()
                    ),
                })
            )
            .optional()
            .default([]),
    });

export default {
    selfieReminderSettingValidator,
};
