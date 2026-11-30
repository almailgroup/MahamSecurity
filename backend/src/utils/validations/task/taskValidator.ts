import { z } from "zod";
import { Request } from "express";
import { TaskStatus, UserType, TaskPriority, TaskApprovedStatus, TaskType } from "../../enum";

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
                .string()
                .optional()
                .refine((val) => !val || /^[a-f\d]{24}$/i.test(val), {
                    message: req.t("task.guard_invalid"),
                }),
            siteSupervisorId: z
                .string()
                .optional()
                .refine((val) => !val || /^[a-f\d]{24}$/i.test(val), {
                    message: req.t("task.site_invalid"),
                }),
            // Legacy alias for siteSupervisorId
            siteId: z
                .string()
                .optional()
                .refine((val) => !val || /^[a-f\d]{24}$/i.test(val), {
                    message: req.t("task.site_invalid"),
                }),
            scheduleId: z
                .string()
                .optional()
                .refine((val) => !val || /^[a-f\d]{24}$/i.test(val), {
                    message: req.t("task.schedule_invalid"),
                }),
            title: z
                .string({
                    required_error: req.t("validation.title_required"),
                    invalid_type_error: req.t("validation.title_string"),
                })
                .trim()
                .min(5, req.t("validation.title_min"))
                .max(100, req.t("validation.title_max")),
            description: z
                .string({
                    required_error: req.t("task.description_required"),
                    invalid_type_error: req.t("task.description_string"),
                })
                .trim()
                .min(10, req.t("task.description_min_length"))
                .max(1000, req.t("task.description_max_length")),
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
            endDate: dateStringOrDate.optional(),
            // .refine(
            //     (date) => {
            //         if (!date) return true; // allow undefined
            //         const today = new Date();
            //         today.setHours(0, 0, 0, 0);
            //         return date >= today;
            //     },
            //     {
            //         message: req.t("task.end_date_cannot_be_past"),
            //     }
            // ),
            type: z
                .nativeEnum(TaskType, {
                    required_error: req.t("validation.type_required"),
                    invalid_type_error: req.t("validation.type_invalid") || req.t("validation.type_required"),
                }),
            userType: z
                .number()
                .int()
                .refine((val) => [UserType.GUARD, UserType.SITE_SUPERVISOR].includes(val), {
                    message: req.t("validation.invalid_user_type"),
                })
                .optional()
                .default(UserType.GUARD),
            priority: z
                .nativeEnum(TaskPriority, {
                    invalid_type_error: req.t("validation.priority_invalid"),
                })
                .optional()
                .default(TaskPriority.MEDIUM),
            daysOfWeek: z
                .array(z.number().int().min(0).max(6))
                .max(7)
                .refine((arr) => arr.length === new Set(arr).size, {
                    message: "daysOfWeek must contain unique integers between 0 and 6 only",
                })
                .optional(),
        })
        .refine(
            (data) => {
                if (data.type === TaskType.DAILY || data.type === TaskType.WEEKLY) {
                    return !!data.endDate;
                }
                return true;
            },
            {
                message: req.t("validation.endDate_required"),
                path: ["endDate"],
            }
        )
        .refine(
            (data) => {
                if (data.type === TaskType.ONE_TIME) {
                    return true;
                }
                if (data.startDate && data.endDate) {
                    if (data.type === TaskType.DAILY || data.type === TaskType.WEEKLY) {
                        return data.endDate.getTime() > data.startDate.getTime();
                    }
                    return data.endDate.getTime() >= data.startDate.getTime();
                }
                return true;
            },
            {
                message: req.t("task.end_date_must_be_after_start_date"),
                path: ["endDate"],
            }
        )
        .refine(
            (data) => {
                if (data.userType === UserType.SITE_SUPERVISOR) {
                    const id = data.siteSupervisorId || data.siteId;
                    return !!id && id.trim().length > 0;
                }
                return true;
            },
            {
                message: req.t("task.site_required"),
                path: ["siteSupervisorId"],
            }
        )
        .refine(
            (data) => {
                if (data.userType === UserType.GUARD) {
                    return !!data.guardId && data.guardId.trim().length > 0;
                }
                return true;
            },
            {
                message: req.t("task.guard_required"),
                path: ["guardId"],
            }
        )
        .refine(
            (data) => {
                if (
                    (data.userType === UserType.GUARD ||
                        data.userType === UserType.SITE_SUPERVISOR) &&
                    data.type !== TaskType.ONE_TIME
                ) {
                    return !!data.scheduleId && data.scheduleId.trim().length > 0;
                }
                return true;
            },
            {
                message: req.t("task.schedule_required"),
                path: ["scheduleId"],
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
                .max(3),
            status: z
                .nativeEnum(TaskStatus, { required_error: req.t("task.status_required") })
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
                if (data.type === 1 || data.type === 3) {
                    return data.status !== undefined;
                }
                return true;
            },
            {
                message: req.t("task.status_required"),
                path: ["status"],
            }
        )
        .superRefine((data, ctx) => {
            const note = data.note?.trim();
            if (data.status === TaskStatus.RESCHEDULED || data.status === TaskStatus.COMPLETED) {
                if (!note) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.notes_required"),
                        path: ["note"],
                    });
                } else {
                    if (note.length < 2) {
                        ctx.addIssue({
                            code: z.ZodIssueCode.custom,
                            message: req.t("task.notes_min"),
                            path: ["note"],
                        });
                    }
                    if (note.length > 255) {
                        ctx.addIssue({
                            code: z.ZodIssueCode.custom,
                            message: req.t("task.notes_max"),
                            path: ["note"],
                        });
                    }
                }
            } else if (note && note.length > 0) {
                if (note.length < 2) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.notes_min"),
                        path: ["note"],
                    });
                }
                if (note.length > 255) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.notes_max"),
                        path: ["note"],
                    });
                }
            }
        });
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

export const approveScheduledTaskValidator = (req: Request) =>
    z
        .object({
            scheduledTaskId: z
                .string({ required_error: req.t("task.task_id_required") })
                .min(1, req.t("task.task_id_required")),
            isApproved: z
                .nativeEnum(TaskApprovedStatus, {
                    invalid_type_error: req.t("task.status_invalid"),
                })
                .optional(),
            rescheduleReason: z.string().trim().optional(),
            rescheduleDate: z.string().trim().optional(),
            cancelSkipped: z.boolean().optional(),
        })
        .superRefine((data, ctx) => {
            const reason = data.rescheduleReason?.trim() || "";
            const date = data.rescheduleDate?.trim() || "";
            const isReschedule = reason.length > 0 || date.length > 0;
            const isCancelSkipped = data.cancelSkipped === true;
            if (isCancelSkipped) {
                return;
            }
            if (isReschedule) {
                if (!reason) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.reschedule_reason_required"),
                        path: ["rescheduleReason"],
                    });
                } else if (reason.length < 10) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.reschedule_reason_too_short"),
                        path: ["rescheduleReason"],
                    });
                } else if (reason.length > 250) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.reschedule_reason_too_long"),
                        path: ["rescheduleReason"],
                    });
                }
                if (!date) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.reschedule_date_required"),
                        path: ["rescheduleDate"],
                    });
                } else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("task.reschedule_date_invalid"),
                        path: ["rescheduleDate"],
                    });
                }
                return;
            }
            if (data.isApproved !== TaskApprovedStatus.APPROVED) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: req.t("task.status_invalid"),
                    path: ["isApproved"],
                });
            }
        });

export const updateTaskActiveStatusValidator = (req: Request) =>
    z.object({
        taskId: z
            .string({ required_error: req.t("task.task_id_required") })
            .min(1, req.t("task.task_id_required")),
    });

export default {
    taskCreteAndUpdateValidator,
    updateTaskStatusValidator,
    approveScheduledTaskValidator,
    updateTaskActiveStatusValidator,
};
