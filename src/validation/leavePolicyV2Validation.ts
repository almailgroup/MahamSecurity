import { z } from "zod";

const leaveYearTypes = ["calendar", "financial", "anniversary"] as const;
const paidTypes = ["paid", "unpaid"] as const;

export const leavePolicyValidationSchema = (t: (key: string) => string) =>
    z
        .object({
            policyName: z
                .string({ required_error: t("leavePolicy1.policy_name_required") })
                .trim()
                .min(2, { message: t("leavePolicy1.policy_name_required") })
                .max(100, { message: t("leavePolicy1.policy_name_required") }),
            leaveYearType: z.preprocess(
                (val) => (val === "" ? undefined : val),
                z.enum(leaveYearTypes, {
                    required_error: t("leavePolicy1.leave_year_type_required"),
                    invalid_type_error: t("leavePolicy1.leave_year_type_required"),
                })
            ),
            financialYearStart: z.date().optional(),
        })
        .superRefine((data, ctx) => {
            if (data.leaveYearType === "financial" && !data.financialYearStart) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["financialYearStart"],
                    message: t("leavePolicy1.financial_year_start_required"),
                });
            }
        });

export const leaveTypeValidationSchema = (t: (key: string) => string) =>
    z
        .object({
            leaveName: z
                .string({ required_error: t("leavePolicy1.leave_name_required") })
                .trim()
                .min(1, { message: t("leavePolicy1.leave_name_required") }),
            leaveCode: z
                .string({ required_error: t("leavePolicy1.leave_code_required") })
                .trim()
                .min(1, { message: t("leavePolicy1.leave_code_required") })
                .max(10, { message: t("leavePolicy1.leave_code_invalid") })
                .regex(/^[A-Z]+$/, { message: t("leavePolicy1.leave_code_invalid") }),
            paidType: z.preprocess(
                (val) => (val === "" ? undefined : val),
                z.enum(paidTypes, {
                    required_error: t("leavePolicy1.paid_type_required"),
                    invalid_type_error: t("leavePolicy1.paid_type_required"),
                })
            ),
            eligibleAfterDays: z.coerce
                .number({ invalid_type_error: t("leavePolicy1.eligible_after_days") })
                .min(0, { message: t("leavePolicy1.eligible_after_days") })
                .int({ message: t("leavePolicy1.eligible_after_days") }),
            numberOfDaysPerYear: z.coerce
                .number({ invalid_type_error: t("leavePolicy1.number_of_days_per_year_min") })
                .min(1, { message: t("leavePolicy1.number_of_days_per_year_min") }),
            carryForwardDays: z.coerce
                .number({ invalid_type_error: t("leavePolicy1.carry_forward_days") })
                .min(0, { message: t("leavePolicy1.carry_forward_days") }),
            medicalDocumentRequired: z.boolean(),
            advanceNoticeRequired: z.boolean(),
            advanceNoticeDays: z.array(
                z.object({
                    leaveDays: z.coerce.number().min(0.5, { message: t("leavePolicy1.leave_days_min") }),
                    applyBeforeDays: z.coerce
                        .number()
                        .min(1, { message: t("leavePolicy1.apply_before_days_min") })
                        .int({ message: t("leavePolicy1.apply_before_days_min") }),
                })
            ),
        })
        .superRefine((data, ctx) => {
            if (data.advanceNoticeRequired && data.advanceNoticeDays.length === 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["advanceNoticeDays"],
                    message: t("leavePolicy1.notice_rules_required"),
                });
            }
        });
