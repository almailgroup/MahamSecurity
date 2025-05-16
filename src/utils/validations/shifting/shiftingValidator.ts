import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";

const baseShiftingSchema = (req: Request) =>
    z.object({
        siteId: objectIdValidator(req, "siteId"),
        shiftName: z.enum(["Morning", "Evening", "Night", "Custom"], {
            required_error: req.t("validation.shift_name_required"),
        }),
        startTime: z
            .string({ required_error: req.t("validation.start_time_required") })
            .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format")),
        endTime: z
            .string({ required_error: req.t("validation.end_time_required") })
            .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format")),
        description: z.string().optional(),
    });

const shiftingValidator = (req: Request) =>
    baseShiftingSchema(req).superRefine((data, ctx) => {
        const toMinutes = (time: string) => {
            const [h, m] = time.split(":").map(Number);
            return h * 60 + m;
        };
        if (toMinutes(data.startTime) >= toMinutes(data.endTime)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.start_must_be_less_than_end"),
                path: ["startTime"],
            });
        }
    });

// Now for update, extend base schema first
const updateShiftingValidator = (req: Request) =>
    baseShiftingSchema(req)
        .partial() // all fields optional
        .extend({
            shiftingId: objectIdValidator(req, "shiftingId"),
        })
        .superRefine((data, ctx) => {
            // Only check if both startTime and endTime present in update payload
            if (data.startTime && data.endTime) {
                const toMinutes = (time: string) => {
                    const [h, m] = time.split(":").map(Number);
                    return h * 60 + m;
                };
                if (toMinutes(data.startTime) >= toMinutes(data.endTime)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("validation.start_must_be_less_than_end"),
                        path: ["startTime"],
                    });
                }
            }
        });

// const shiftingStatusValidator = (req: Request) =>
//     z.object({
//         shiftingId: objectIdValidator(req, "shiftingId"),
//         isActive: z.number({
//             required_error: req.t("validation.is_active_required"),
//             invalid_type_error: req.t("validation.is_active_number"),
//         }),
//     }).superRefine((data, ctx: any) => {
//         if (![1, 2].includes(data.isActive)) {
//             ctx.addIssue({
//                 path: ["isActive"],
//                 message: req.t("validation.invalid_status_value"),
//             });
//         }
//     });


export default { shiftingValidator, updateShiftingValidator };
