import { z } from "zod";
import { Request } from "express";

const toOptionalNumber = (val: unknown) => {
    if (val === "" || val === null || val === undefined) return undefined;
    return Number(val);
};

const toNumber = (val: unknown) => {
    if (val === "" || val === null || val === undefined) return val;
    return Number(val);
};

export const settingValidator = (req: Request) =>
    z.object({
        type: z.preprocess(toNumber, z.number({
            required_error: req.t("validation.type_required")
        })),
        days: z.preprocess(toNumber, z.number({
            required_error: req.t("validation.days_required")
        }).refine(val => val >= 0, {
            message: req.t("setting.days_min")
        }).refine(val => val <= 27, {
            message: req.t("setting.days_max")
        })),
        lateCheckInTime: z.preprocess(toOptionalNumber, z.number().min(5, { message: req.t("setting.time_min") }).max(120, { message: req.t("setting.time_max") }).optional()),
        earlyCheckInTime: z.preprocess(toOptionalNumber, z.number().min(5, { message: req.t("setting.time_min") }).max(120, { message: req.t("setting.time_max") }).optional()),
        earlyCheckOutTime: z.preprocess(toOptionalNumber, z.number().min(5, { message: req.t("setting.time_min") }).max(120, { message: req.t("setting.time_max") }).optional()),
        autoCheckoutAfterShiftMinutes: z.preprocess(
            toOptionalNumber,
            z
                .number()
                .min(5, { message: req.t("setting.time_min") })
                .max(480, { message: req.t("setting.autoCheckoutAfterShift_max") })
                .optional()
        ),
        profileUpdateThreshold: z.preprocess(toOptionalNumber, z.number().min(30, { message: req.t("setting.profileUpdateThreshold_min") }).max(10080, { message: req.t("setting.profileUpdateThreshold_max") }).optional()),
        supportTicketReminderInterval: z.preprocess(toOptionalNumber, z.number().min(5, { message: req.t("setting.supportTicketReminderInterval_min") }).max(10080, { message: req.t("setting.supportTicketReminderInterval_max") }).optional()),
        supportTicketEscalationInterval: z.preprocess(toOptionalNumber, z.number().min(5, { message: req.t("setting.supportTicketEscalationInterval_min") }).max(10080, { message: req.t("setting.supportTicketEscalationInterval_max") }).optional()),
        complaintReminderMinutes: z.preprocess(toOptionalNumber, z.number().min(5, { message: req.t("setting.complaintReminderMinutes_min") }).max(10080, { message: req.t("setting.complaintReminderMinutes_max") }).optional()),
        complaintEscalationMinutes: z.preprocess(toOptionalNumber, z.number().min(5, { message: req.t("setting.complaintEscalationMinutes_min") }).max(10080, { message: req.t("setting.complaintEscalationMinutes_max") }).optional()),
        leavePendingReminderIntervalMinutes: z.preprocess(
            toOptionalNumber,
            z
                .number()
                .int()
                .min(1, { message: req.t("company.leave_reminder_interval_invalid") })
                .max(10080, { message: req.t("setting.profileUpdateThreshold_max") })
                .optional()
        ),
        guardOneTimeTaskReminderMinutes: z.preprocess(toOptionalNumber, z.number().min(30, { message: req.t("setting.task_reminder_interval_min") }).max(1440, { message: req.t("setting.task_reminder_interval_max") }).optional()),
        guardDailyTaskReminderMinutes: z.preprocess(toOptionalNumber, z.number().min(30, { message: req.t("setting.task_reminder_interval_min") }).max(1440, { message: req.t("setting.task_reminder_interval_max") }).optional()),
        guardWeeklyTaskReminderMinutes: z.preprocess(toOptionalNumber, z.number().min(30, { message: req.t("setting.task_reminder_interval_min") }).max(1440, { message: req.t("setting.task_reminder_interval_max") }).optional()),
        siteOneTimeTaskReminderMinutes: z.preprocess(toOptionalNumber, z.number().min(30, { message: req.t("setting.task_reminder_interval_min") }).max(1440, { message: req.t("setting.task_reminder_interval_max") }).optional()),
        siteDailyTaskReminderMinutes: z.preprocess(toOptionalNumber, z.number().min(30, { message: req.t("setting.task_reminder_interval_min") }).max(1440, { message: req.t("setting.task_reminder_interval_max") }).optional()),
        siteWeeklyTaskReminderMinutes: z.preprocess(toOptionalNumber, z.number().min(30, { message: req.t("setting.task_reminder_interval_min") }).max(1440, { message: req.t("setting.task_reminder_interval_max") }).optional()),
        selfieReminderCount: z.preprocess(
            toOptionalNumber,
            z
                .number()
                .int()
                .min(0, { message: req.t("setting.selfieReminderCount_min") })
                .max(20, { message: req.t("setting.selfieReminderCount_max") })
                .optional()
        ),
        selfieActionTimeoutMinutes: z.preprocess(
            toOptionalNumber,
            z
                .number()
                .int()
                .min(1, { message: req.t("setting.selfieActionTimeoutMinutes_min") })
                .max(120, { message: req.t("setting.selfieActionTimeoutMinutes_max") })
                .optional()
        ),
        applyTo: z.union([z.literal(0), z.literal(1)]).optional(),
    }).refine(
        (data) => {
            if (data.supportTicketReminderInterval !== undefined && data.supportTicketEscalationInterval !== undefined) {
                return data.supportTicketReminderInterval < data.supportTicketEscalationInterval;
            }
            return true;
        },
        {
            message: req.t("setting.supportTicketReminderLessThanEscalation"),
            path: ["supportTicketReminderInterval"]
        }
    ).refine(
        (data) => {
            if (data.complaintReminderMinutes !== undefined && data.complaintEscalationMinutes !== undefined) {
                return data.complaintReminderMinutes < data.complaintEscalationMinutes;
            }
            return true;
        },
        {
            message: req.t("setting.complaintReminderLessThanEscalation"),
            path: ["complaintReminderMinutes"]
        }
    );

export default {
    settingValidator
};
