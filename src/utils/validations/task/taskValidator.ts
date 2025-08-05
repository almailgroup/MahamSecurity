import { z } from "zod";
import { Request } from "express";
import { TaskStatus } from "../../enum";

const dateStringOrDate = z.preprocess((arg) => {
    if (typeof arg === "string" || arg instanceof Date) {
        const date = new Date(arg);
        return isNaN(date.getTime()) ? undefined : date;
    }
    return undefined;
}, z.date());

export const taskCreteAndUpdateValidator = (req: Request) =>
    z
        .object({
            guardId: z
                .string({
                    required_error: req.t("task.guard_required"),
                })
                .min(1, req.t("task.guard_required"))
                .refine((val) => /^[a-f\d]{24}$/i.test(val), {
                    message: req.t("task.guard_invalid"),
                }),
            title: z
                .string({
                    required_error: req.t("validation.title_required"),
                    invalid_type_error: req.t("validation.title_string"),
                })
                .min(2, req.t("validation.title_min"))
                .max(55, req.t("validation.title_max"))
                .transform((val) => val.trim()),
            description: z
                .string({
                    required_error: req.t("task.description_required"),
                    invalid_type_error: req.t("task.description_string"),
                })
                .min(2, req.t("task.description_min_length"))
                .transform((val) => val.trim()),
            startDate: dateStringOrDate.optional(),
            // .refine(
            //     (date) => {
            //         if (!date) return true; // allow undefined
            //         const today = new Date();
            //         today.setHours(0, 0, 0, 0); // start of today
            //         return date >= today;
            //     },
            //     {
            //         message: req.t("task.start_date_cannot_be_past"),
            //     }
            // ),
            endDate: dateStringOrDate.optional().refine(
                (date) => {
                    if (!date) return true; // allow undefined
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    return date >= today;
                },
                {
                    message: req.t("task.end_date_cannot_be_past"),
                }
            ),
            type: z
                .number({ required_error: req.t("validation.type_required") })
                .int()
                .min(1)
                .max(2),
        })
        .refine(
            (data) => {
                if (data.startDate && data.endDate) {
                    return data.endDate >= data.startDate;
                }
                return true;
            },
            {
                message: req.t("task.end_date_must_be_after_start_date"),
                path: ["endDate"],
            }
        );

export const updateTaskStatusValidator = (req: Request) =>
    z
        .object({
            taskId: z
                .string({ required_error: req.t("task.task_id_required") })
                .min(1, req.t("task.task_id_required")),
            type: z
                .number({ required_error: req.t("task.update_type_required") })
                .int()
                .min(1)
                .max(2),
            status: z
                .number({ required_error: req.t("task.status_required") })
                .min(1, req.t("task.status_required"))
                .refine(
                    (val) =>
                        [
                            TaskStatus.IN_PROGRESS,
                            TaskStatus.COMPLETED,
                            TaskStatus.CANCELED,
                        ].includes(val),
                    { message: req.t("task.status_invalid") }
                )
                .optional(),
            note: z
                .string()
                .trim()
                // .min(2, req.t("task.note_min_length"))
                .optional(),
            scheduleDocument: z
                .array(z.any(), { required_error: req.t("task.schedule_document_must_be_array") })
                .optional(),
            scheduleremoveDocument: z
                .array(z.any(), { required_error: req.t("task.scheduleremove_document_must_be_array") })
                .optional(),
        })
        .refine(
            (data) => {
                if (data.type === 1) {
                    return data.status !== undefined;
                }
                return true;
            },
            {
                message: req.t("task.status_required"),
                path: ["status"],
            }
        );
// .refine(
//     (data) => {
//         if (data.type === 2) {
//             return data.note !== undefined || (data.scheduleDocument && data.scheduleDocument.length > 0);
//         }
//         return true;
//     },
//     {
//         message: req.t("task.note_or_document_required"),
//         path: ["note"],
//     }
// );

export default {
    taskCreteAndUpdateValidator,
    updateTaskStatusValidator,
};
