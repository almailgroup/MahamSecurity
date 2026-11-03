import { z } from "zod";
import { Request } from "express";
import {
    CompanyLeavePaidType,
    CompanyLeaveYearType,
    LeavePolicyApplicableFor,
    normalizeCompanyLeaveYearType,
    normalizeLeavePolicyApplicableFor,
} from "../../enum";

const preprocessTrimmedString = (val: unknown) =>
    typeof val === "string" ? val.trim() : val;

const preprocessNonNegativeInteger = (val: unknown, defaultValue = 0) => {
    if (val === undefined || val === null || val === "") return defaultValue;
    if (typeof val === "number") {
        return Number.isFinite(val) && Number.isInteger(val) ? val : val;
    }
    if (typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed === "") return defaultValue;
        if (!/^\d+$/.test(trimmed)) return trimmed;
        return Number(trimmed);
    }
    return val;
};

const ALPHABETIC_NAME_REGEX = /^(?=.*\p{L})[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u;
const ALPHANUMERIC_NAME_REGEX = /^[\p{L}\p{M}0-9]+(?: [\p{L}\p{M}0-9]+)*$/u;

const buildAlphabeticNameField = (
    req: Request,
    options: {
        requiredKey: string;
        minLength: number;
        minKey: string;
    }
) =>
    z.preprocess(
        preprocessTrimmedString,
        z
            .string({
                required_error: req.t(options.requiredKey),
            })
            .min(options.minLength, req.t(options.minKey))
            .max(50, req.t("leavePolicy1.name_max_length"))
            .regex(ALPHANUMERIC_NAME_REGEX, req.t("leavePolicy1.name_alpha_only"))
    );

const normalizeLeaveTypePayload = (val: unknown) => {
    if (!val || typeof val !== "object") return val;
    const data = { ...(val as Record<string, unknown>) };
    if (data.eligibleAfterDays === undefined && data.eligibleAfterMonths !== undefined) {
        data.eligibleAfterDays = data.eligibleAfterMonths;
    }
    if (data.numberOfDaysPerYear === undefined && data.daysPerYear !== undefined) {
        data.numberOfDaysPerYear = data.daysPerYear;
    }
    if (data.leaveType === undefined && data.paidType !== undefined) {
        if (data.paidType === "paid") {
            data.leaveType = CompanyLeavePaidType.PAID;
        } else if (data.paidType === "unpaid") {
            data.leaveType = CompanyLeavePaidType.UNPAID;
        } else {
            data.leaveType = data.paidType;
        }
    }
    return data;
};

const leaveTypeAdvanceNoticeRefine = (req: Request) => (data: {
    advanceNoticeRequired?: boolean;
    advanceNoticeDays?: { leaveDays?: number; applyBeforeDays?: number }[];
}, ctx: z.RefinementCtx) => {
    if (data.advanceNoticeRequired) {
        const days = data.advanceNoticeDays ?? [];
        if (days.length === 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("leavePolicy1.notice_rules_min_one"),
                path: ["advanceNoticeDays"],
            });
        } else {
            const seenLeaveDays = new Set<number>();
            days.forEach((rule, index) => {
                const leaveDaysKey = Number(rule.leaveDays ?? 0);
                if (seenLeaveDays.has(leaveDaysKey)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("leavePolicy1.leave_days_duplicate"),
                        path: ["advanceNoticeDays", index],
                    });
                }
                seenLeaveDays.add(leaveDaysKey);
            });
        }
    }
};

const buildLeaveTypeFieldsSchema = (req: Request) =>
    z.object({
        leaveName: buildAlphabeticNameField(req, {
            requiredKey: "leavePolicy1.leave_name_required",
            minLength: 1,
            minKey: "leavePolicy1.leave_name_required",
        }),
        leaveCode: z.preprocess(
            (val) => (typeof val === "string" ? val.trim().toUpperCase() : val),
            z
                .string({
                    required_error: req.t("leavePolicy1.leave_code_required"),
                })
                .max(10, req.t("leavePolicy1.leave_code_invalid"))
                .regex(/^[A-Z]+$/, req.t("leavePolicy1.leave_code_invalid"))
        ),
        leaveType: z.coerce
            .number({
                required_error: req.t("leavePolicy1.paid_type_required"),
                invalid_type_error: req.t("leavePolicy1.paid_type_required"),
            })
            .refine(
                (value) =>
                    value === CompanyLeavePaidType.PAID ||
                    value === CompanyLeavePaidType.UNPAID,
                req.t("leavePolicy1.paid_type_required")
            ),
        eligibleAfterDays: z.coerce
            .number({
                required_error: req.t("leavePolicy1.eligible_after_days"),
                invalid_type_error: req.t("leavePolicy1.eligible_after_days"),
            })
            .min(0, req.t("leavePolicy1.eligible_after_days")),
        numberOfDaysPerYear: z.coerce
            .number({
                required_error: req.t("leavePolicy1.number_of_days_per_year_min"),
                invalid_type_error: req.t("leavePolicy1.number_of_days_per_year_min"),
            })
            .min(1, req.t("leavePolicy1.number_of_days_per_year_min"))
            .max(365, req.t("leavePolicy1.number_of_days_per_year_max"))
            .int(req.t("leavePolicy1.number_of_days_per_year_min")),
        carryForwardDays: z.preprocess(
            (val) => preprocessNonNegativeInteger(val, 0),
            z
                .number({
                    invalid_type_error: req.t("leavePolicy1.carry_forward_numeric"),
                })
                .int(req.t("leavePolicy1.carry_forward_numeric"))
                .min(0, req.t("leavePolicy1.carry_forward_min"))
                .max(365, req.t("leavePolicy1.carry_forward_max"))
        ),
        medicalDocumentRequired: z.coerce.boolean({
            required_error: req.t("leavePolicy1.medical_doc_required"),
            invalid_type_error: req.t("leavePolicy1.medical_doc_required"),
        }),
        advanceNoticeRequired: z.coerce.boolean({
            required_error: req.t("leavePolicy1.advance_notice_required"),
            invalid_type_error: req.t("leavePolicy1.advance_notice_required"),
        }),
        advanceNoticeDays: z
            .array(
                z.object({
                    leaveDays: z.coerce
                        .number()
                        .min(0.5, req.t("leavePolicy1.leave_days_min"))
                        .refine(
                            (value) => {
                                const decimalPart = String(value).split(".")[1];
                                return !decimalPart || decimalPart.length <= 1;
                            },
                            req.t("leavePolicy1.leave_days_one_decimal")
                        ),
                    applyBeforeDays: z.coerce
                        .number()
                        .int(req.t("leavePolicy1.apply_before_days_min"))
                        .min(1, req.t("leavePolicy1.apply_before_days_min")),
                })
            )
            .optional()
            .default([]),
    })
        .superRefine((data, ctx) => {
            if (data.carryForwardDays > data.numberOfDaysPerYear) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: req.t("leavePolicy1.carry_forward_exceeds_days_per_year"),
                    path: ["carryForwardDays"],
                });
            }

            if (data.advanceNoticeRequired) {
                if (!data.advanceNoticeDays || data.advanceNoticeDays.length === 0) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("leavePolicy1.notice_rules_min_one"),
                        path: ["advanceNoticeDays"],
                    });
                } else {
                    const seenLeaveDays = new Set<number>();
                    data.advanceNoticeDays.forEach((rule, index) => {
                        const leaveDaysKey = Number(rule.leaveDays);
                        if (seenLeaveDays.has(leaveDaysKey)) {
                            ctx.addIssue({
                                code: z.ZodIssueCode.custom,
                                message: req.t("leavePolicy1.leave_days_duplicate"),
                                path: ["advanceNoticeDays", index],
                            });
                        }
                        seenLeaveDays.add(leaveDaysKey);
                    });
                }
            }
        });

export const companyLeavePolicyValidator = (req: Request) =>
    z
        .object({
            policyName: z.preprocess(
                preprocessTrimmedString,
                z
                    .string({
                        required_error: req.t("leavePolicy1.policy_name_required"),
                    })
                    .min(2, req.t("leavePolicy1.policy_name_min"))
                    .max(50, req.t("leavePolicy1.name_max_length"))
                    .regex(ALPHANUMERIC_NAME_REGEX, req.t("leavePolicy1.name_alpha_only"))
            ),
            leaveYearType: z.preprocess(
                (val) => normalizeCompanyLeaveYearType(val),
                z.nativeEnum(CompanyLeaveYearType, {
                    required_error: req.t("leavePolicy1.leave_year_type_required"),
                    invalid_type_error: req.t("leavePolicy1.leave_year_type_required"),
                })
            ),
            applicableFor: z.preprocess(
                (val) => normalizeLeavePolicyApplicableFor(val),
                z.nativeEnum(LeavePolicyApplicableFor, {
                    required_error: req.t("leavePolicy1.applicable_for_required"),
                    invalid_type_error: req.t("leavePolicy1.applicable_for_required"),
                })
            ),
            financialYearStart: z
                .union([z.string(), z.date()])
                .optional()
                .nullable(),
            financialYearEnd: z.union([z.string(), z.date()]).optional().nullable(),
            leaveTypes: z
                .array(
                    z.preprocess(
                        normalizeLeaveTypePayload,
                        buildLeaveTypeFieldsSchema(req)
                    )
                )
                .min(1, req.t("leavePolicy1.at_least_one_leave_type")),
        })
        .superRefine((data, ctx) => {
            if (data.leaveYearType === CompanyLeaveYearType.FINANCIAL) {
                const start = data.financialYearStart;
                if (
                    start === undefined ||
                    start === null ||
                    (typeof start === "string" && !start.trim()) ||
                    (typeof start === "string" && Number.isNaN(Date.parse(start)))
                ) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: req.t("leavePolicy1.financial_year_start_required"),
                        path: ["financialYearStart"],
                    });
                }
            }
        });

export const updateLeaveTypeValidator = (req: Request) =>
    z.preprocess(
        normalizeLeaveTypePayload,
        buildLeaveTypeFieldsSchema(req).superRefine(leaveTypeAdvanceNoticeRefine(req))
    );

export default {
    companyLeavePolicyValidator,
    updateLeaveTypeValidator,
};
