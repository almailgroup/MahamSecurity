import { z, ZodSchema } from "zod";
import {
    CompanyLeavePaidType,
    CompanyLeaveYearType,
    LeavePolicyApplicableFor,
    normalizeCompanyLeaveYearType,
    normalizeLeavePolicyApplicableFor,
} from "@/components/common/company-leave-policy/companyLeavePolicyEnums";
import {
    LEAVE_ALPHABETIC_NAME_MAX_LENGTH,
    LEAVE_ALPHANUMERIC_NAME_REGEX as LEAVE_ALPHABETIC_NAME_REGEX,
    LEAVE_CARRY_FORWARD_MAX,
} from "@/utils/leavePolicyUtils";


const zodIssuesToFieldErrors = (error: unknown): Record<string, string> => {
    const issues = (error as { issues?: { path: (string | number)[]; message: string }[] })?.issues ?? [];
    return issues.reduce<Record<string, string>>((acc, issue) => {
        const field = issue.path?.[0];
        if (field !== undefined && field !== null) {
            acc[String(field)] = issue.message;
        }
        return acc;
    }, {});
};

export const createLeavePolicyZodValidator = (schema: ZodSchema) => {
    return async (values: Record<string, unknown>) => {
        try {
            schema.parse(values);
            return {};
        } catch (error: unknown) {
            return zodIssuesToFieldErrors(error);
        }
    };
};

export const leavePolicyValidationSchema = (t: (key: string) => string) =>
    z
        .object({
            policyName: z.preprocess(
                (val) => {
                    if (val === "" || val === undefined || val === null) return undefined;
                    const trimmed = String(val).trim();
                    return trimmed === "" ? undefined : trimmed;
                },
                z
                    .string({ required_error: t("leavePolicy1.policy_name_required") })
                    .min(2, { message: t("leavePolicy1.policy_name_min") })
                    .max(LEAVE_ALPHABETIC_NAME_MAX_LENGTH, {
                        message: t("leavePolicy1.policy_name_max"),
                    })
                    .regex(LEAVE_ALPHABETIC_NAME_REGEX, {
                        message: t("leavePolicy1.alphabetic_only"),
                    })
            ),
            leaveYearType: z.preprocess(
                (val) => normalizeCompanyLeaveYearType(val),
                z.nativeEnum(CompanyLeaveYearType, {
                    required_error: t("leavePolicy1.leave_year_type_required"),
                    invalid_type_error: t("leavePolicy1.leave_year_type_required"),
                })
            ),
            applicableFor: z.preprocess(
                (val) => normalizeLeavePolicyApplicableFor(val),
                z.nativeEnum(LeavePolicyApplicableFor, {
                    required_error: t("leavePolicy1.applicable_for_required"),
                    invalid_type_error: t("leavePolicy1.applicable_for_required"),
                })
            ),
            financialYearStart: z.date().optional(),
        })
        .superRefine((data, ctx) => {
            if (data.leaveYearType === CompanyLeaveYearType.FINANCIAL && !data.financialYearStart) {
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
            leaveName: z.preprocess(
                (val) => {
                    if (val === "" || val === undefined || val === null) return undefined;
                    const trimmed = String(val).trim();
                    return trimmed === "" ? undefined : trimmed;
                },
                z
                    .string({ required_error: t("leavePolicy1.leave_name_required") })
                    .min(2, { message: t("leavePolicy1.leave_name_min") })
                    .max(LEAVE_ALPHABETIC_NAME_MAX_LENGTH, {
                        message: t("leavePolicy1.leave_name_max"),
                    })
                    .regex(LEAVE_ALPHABETIC_NAME_REGEX, {
                        message: t("leavePolicy1.alphabetic_only"),
                    })
            ),
            leaveCode: z.preprocess(
                (val) => {
                    if (val === "" || val === undefined || val === null) return undefined;
                    const trimmed = String(val).trim();
                    return trimmed === "" ? undefined : trimmed;
                },
                z
                    .string({ required_error: t("leavePolicy1.leave_code_required") })
                    .min(2, { message: t("leavePolicy1.leave_code_min") })
                    .max(10, { message: t("leavePolicy1.leave_code_invalid") })
                    .regex(/^[A-Z]+$/, { message: t("leavePolicy1.leave_code_invalid") })
            ),
            leaveType: z.preprocess(
                (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
                z
                    .number({
                        required_error: t("leavePolicy1.paid_type_required"),
                        invalid_type_error: t("leavePolicy1.paid_type_required"),
                    })
                    .refine(
                        (value) =>
                            value === CompanyLeavePaidType.PAID ||
                            value === CompanyLeavePaidType.UNPAID,
                        { message: t("leavePolicy1.paid_type_required") }
                    )
            ),
            eligibleAfterDays: z.preprocess(
                (val) => (val === "" || val === undefined || val === null ? undefined : val),
                z.coerce
                    .number({
                        required_error: t("leavePolicy1.eligible_after_days_required"),
                        invalid_type_error: t("leavePolicy1.eligible_after_days_required"),
                    })
                    .min(0, { message: t("leavePolicy1.eligible_after_days_required") })
                    .max(732, { message: t("leavePolicy1.eligible_after_days_max") })
                    .int({ message: t("leavePolicy1.eligible_after_days_required") })
            ),
            numberOfDaysPerYear: z.preprocess(
                (val) => (val === "" || val === undefined || val === null ? undefined : val),
                z.coerce
                    .number({
                        required_error: t("leavePolicy1.number_of_days_per_year_required"),
                        invalid_type_error: t("leavePolicy1.number_of_days_per_year_required"),
                    })
                    .min(1, { message: t("leavePolicy1.number_of_days_per_year_required") })
                    .max(365, { message: t("leavePolicy1.number_of_days_per_year_max") })
                    .int({ message: t("leavePolicy1.number_of_days_per_year_required") })
            ),
            carryForwardDays: z.preprocess(
                (val) => {
                    if (val === "" || val === undefined || val === null) return 0;
                    return val;
                },
                z.coerce
                    .number({ invalid_type_error: t("leavePolicy1.carry_forward_invalid") })
                    .min(0, { message: t("leavePolicy1.carry_forward_min") })
                    .max(LEAVE_CARRY_FORWARD_MAX, { message: t("leavePolicy1.carry_forward_max") })
                    .int({ message: t("leavePolicy1.carry_forward_invalid") })
            ),
            medicalDocumentRequired: z.preprocess(
                (val) => (typeof val === "boolean" ? val : undefined),
                z.boolean({
                    required_error: t("leavePolicy1.medical_doc_required"),
                    invalid_type_error: t("leavePolicy1.medical_doc_required"),
                })
            ),
            advanceNoticeRequired: z.preprocess(
                (val) => (typeof val === "boolean" ? val : undefined),
                z.boolean({
                    required_error: t("leavePolicy1.advance_notice_required"),
                    invalid_type_error: t("leavePolicy1.advance_notice_required"),
                })
            ),
            advanceNoticeDays: z.array(
                z.object({
                    leaveDays: z.coerce
                        .number()
                        .min(0.5, { message: t("leavePolicy1.leave_days_field_min") })
                        .max(366, { message: t("leavePolicy1.leave_days_field_max") }),
                    applyBeforeDays: z.coerce
                        .number()
                        .min(1, { message: t("leavePolicy1.apply_before_field_min") })
                        .max(366, { message: t("leavePolicy1.apply_before_field_max") })
                        .int({ message: t("leavePolicy1.apply_before_field_min") }),
                })
            ),
        })
        .superRefine((data, ctx) => {
            const daysPerYear = Number(data.numberOfDaysPerYear);
            const carryForwardDays = Number(data.carryForwardDays);
            if (
                !Number.isNaN(daysPerYear) &&
                !Number.isNaN(carryForwardDays) &&
                carryForwardDays > daysPerYear
            ) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["carryForwardDays"],
                    message: t("leavePolicy1.carry_forward_exceeds_days_per_year"),
                });
            }
            if (data.advanceNoticeRequired === true && data.advanceNoticeDays.length === 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["advanceNoticeDays"],
                    message: t("leavePolicy1.notice_rules_min_one"),
                });
            }
            const seenLeaveDays = new Set<number>();
            data.advanceNoticeDays.forEach((rule, index) => {
                const leaveDaysKey = Number(rule.leaveDays);
                if (seenLeaveDays.has(leaveDaysKey)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        path: ["advanceNoticeDays", index],
                        message: t("leavePolicy1.leave_days_duplicate"),
                    });
                }
                seenLeaveDays.add(leaveDaysKey);
            });
        });
