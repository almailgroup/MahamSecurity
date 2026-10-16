import { Request } from "express";
import { z } from "zod";

const toNumber = (value: unknown) => {
    if (value === "" || value === null || value === undefined) return value;
    return Number(value);
};

const adminSettingValidator = (req: Request) =>
    z
        .object({
            supportTicketReminderInterval: z.preprocess(
                toNumber,
                z
                    .number({
                        required_error: req.t("setting.supportTicketReminderInterval_required"),
                    })
                    .min(5, { message: req.t("setting.supportTicketReminderInterval_min") })
                    .max(10080, { message: req.t("setting.supportTicketReminderInterval_max") })
            ),
            supportTicketEscalationInterval: z.preprocess(
                toNumber,
                z
                    .number({
                        required_error: req.t("setting.supportTicketEscalationInterval_required"),
                    })
                    .min(5, { message: req.t("setting.supportTicketEscalationInterval_min") })
                    .max(10080, { message: req.t("setting.supportTicketEscalationInterval_max") })
            ),
            chatMessageEditWindowMinutes: z.preprocess(
                (value) => {
                    if (value === "" || value === null || value === undefined) return undefined;
                    return Number(value);
                },
                z
                    .number()
                    .min(1, { message: req.t("setting.chatMessageEditWindowMinutes_min") })
                    .max(10080, { message: req.t("setting.chatMessageEditWindowMinutes_max") })
                    .optional()
            ),
        })
        .refine(
            (data) => data.supportTicketReminderInterval < data.supportTicketEscalationInterval,
            {
                message: req.t("setting.supportTicketReminderLessThanEscalation"),
                path: ["supportTicketReminderInterval"],
            }
        );

export default { adminSettingValidator };
