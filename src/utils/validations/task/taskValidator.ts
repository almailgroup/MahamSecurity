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
                .string()
                .min(1, req.t("task.title_required"))
                .max(255, req.t("task.title_max")),
            startDate: dateStringOrDate.optional().refine(
                (date) => {
                    if (!date) return true; // allow undefined
                    const today = new Date();
                    today.setHours(0, 0, 0, 0); // start of today
                    return date >= today;
                },
                {
                    message: req.t("task.start_date_cannot_be_past"),
                }
            ),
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
            type: z.number().optional(),
        })
        .refine(
            (data) => {
                if (data.startDate && data.endDate) {
                    return data.endDate > data.startDate;
                }
                return true;
            },
            {
                message: req.t("task.end_date_must_be_after_start_date"),
                path: ["endDate"],
            }
        );

export const updateTaskStatusValidator = (req: Request) =>
    z.object({
        taskId: z
            .string({ required_error: req.t("task.task_id_required") })
            .min(1, req.t("task.task_id_required")),
        status: z
            .number({ required_error: req.t("task.status_required") })
            .min(1, req.t("task.status_required"))
            .refine(
                (val) => [TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, TaskStatus.CANCELED,].includes(val),
                { message: req.t("task.status_invalid"), }
            ),
    });

export default {
    taskCreteAndUpdateValidator,
    updateTaskStatusValidator,
};
