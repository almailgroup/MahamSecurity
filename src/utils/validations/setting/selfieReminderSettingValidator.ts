import { z } from "zod";
import { Request } from "express";

const toOptionalNumber = (val: unknown) => {
    if (val === "" || val === null || val === undefined) return undefined;
    const n = Number(val);
    return Number.isFinite(n) ? n : undefined;
};

export const selfieReminderSettingValidator = (req: Request) =>
    z
        .object({
            selfieReminderEnabled: z.boolean({
                required_error: req.t("setting.selfieReminderEnabled_required"),
            }),
            // Allow 0 when disabled; min/required rules apply only when enabled (superRefine).
            selfieReminderCount: z.preprocess(
                toOptionalNumber,
                z
                    .number()
                    .int()
                    .min(0, { message: req.t("setting.selfieReminderCount_min") })
                    .max(20, { message: req.t("setting.selfieReminderCount_max") })
                    .optional()
                    .nullable()
            ),
            selfieActionTimeoutMinutes: z.preprocess(
                toOptionalNumber,
                z
                    .number()
                    .int()
                    .min(0, { message: req.t("setting.selfieActionTimeoutMinutes_min") })
                    .max(120, { message: req.t("setting.selfieActionTimeoutMinutes_max") })
                    .optional()
                    .nullable()
            ),
            selfieWarningUploadMinutes: z.preprocess(
                toOptionalNumber,
                z
                    .number()
                    .int()
                    .min(0, { message: req.t("setting.selfieWarningUploadMinutes_min") })
                    .max(120, { message: req.t("setting.selfieWarningUploadMinutes_max") })
                    .optional()
                    .nullable()
            ),
            selfieReminderResendCooldownMinutes: z.preprocess(
                toOptionalNumber,
                z
                    .number()
                    .int()
                    .min(0, { message: req.t("setting.selfieReminderResendCooldownMinutes_min") })
                    .max(1440, { message: req.t("setting.selfieReminderResendCooldownMinutes_max") })
                    .optional()
                    .nullable()
            ),
            siteOverrides: z
                .array(
                    z
                        .object({
                            siteId: z.string().min(1),
                            selfieReminderEnabled: z.boolean().optional().nullable(),
                            selfieReminderCount: z.preprocess(
                                toOptionalNumber,
                                z.number().int().min(0).max(20).optional().nullable()
                            ),
                            selfieActionTimeoutMinutes: z.preprocess(
                                toOptionalNumber,
                                z.number().int().min(0).max(120).optional().nullable()
                            ),
                            selfieWarningUploadMinutes: z.preprocess(
                                toOptionalNumber,
                                z.number().int().min(0).max(120).optional().nullable()
                            ),
                            selfieReminderResendCooldownMinutes: z.preprocess(
                                toOptionalNumber,
                                z.number().int().min(0).max(1440).optional().nullable()
                            ),
                        })
                        .superRefine((override, ctx) => {
                            if (override.selfieReminderEnabled !== true) return;

                            if (
                                override.selfieReminderCount === undefined ||
                                override.selfieReminderCount === null ||
                                override.selfieReminderCount < 1
                            ) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    path: ["selfieReminderCount"],
                                    message: req.t("setting.selfieReminderCount_required_when_enabled"),
                                });
                            }

                            if (
                                override.selfieActionTimeoutMinutes === undefined ||
                                override.selfieActionTimeoutMinutes === null ||
                                override.selfieActionTimeoutMinutes < 3
                            ) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    path: ["selfieActionTimeoutMinutes"],
                                    message: req.t(
                                        "setting.selfieActionTimeoutMinutes_required_when_enabled"
                                    ),
                                });
                            }

                            if (
                                override.selfieWarningUploadMinutes === undefined ||
                                override.selfieWarningUploadMinutes === null ||
                                override.selfieWarningUploadMinutes < 3
                            ) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    path: ["selfieWarningUploadMinutes"],
                                    message: req.t(
                                        "setting.selfieWarningUploadMinutes_required_when_enabled"
                                    ),
                                });
                            }

                            if (
                                override.selfieReminderResendCooldownMinutes === undefined ||
                                override.selfieReminderResendCooldownMinutes === null ||
                                override.selfieReminderResendCooldownMinutes < 1
                            ) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    path: ["selfieReminderResendCooldownMinutes"],
                                    message: req.t(
                                        "setting.selfieReminderResendCooldownMinutes_required_when_enabled"
                                    ),
                                });
                            }
                        })
                )
                .optional()
                .default([]),
        })
        .superRefine((data, ctx) => {
            if (!data.selfieReminderEnabled) return;

            if (
                data.selfieReminderCount === undefined ||
                data.selfieReminderCount === null ||
                data.selfieReminderCount < 1
            ) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["selfieReminderCount"],
                    message: req.t("setting.selfieReminderCount_required_when_enabled"),
                });
            }

            if (
                data.selfieActionTimeoutMinutes === undefined ||
                data.selfieActionTimeoutMinutes === null ||
                data.selfieActionTimeoutMinutes < 3
            ) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["selfieActionTimeoutMinutes"],
                    message: req.t("setting.selfieActionTimeoutMinutes_required_when_enabled"),
                });
            }

            if (
                data.selfieWarningUploadMinutes === undefined ||
                data.selfieWarningUploadMinutes === null ||
                data.selfieWarningUploadMinutes < 3
            ) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["selfieWarningUploadMinutes"],
                    message: req.t("setting.selfieWarningUploadMinutes_required_when_enabled"),
                });
            }

            if (
                data.selfieReminderResendCooldownMinutes === undefined ||
                data.selfieReminderResendCooldownMinutes === null ||
                data.selfieReminderResendCooldownMinutes < 1
            ) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["selfieReminderResendCooldownMinutes"],
                    message: req.t("setting.selfieReminderResendCooldownMinutes_required_when_enabled"),
                });
            }
        });

export default {
    selfieReminderSettingValidator,
};
