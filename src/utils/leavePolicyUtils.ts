import { CompanyLeavePaidType } from "@/components/common/company-leave-policy/companyLeavePolicyEnums";

export const LEAVE_ALPHABETIC_NAME_MAX_LENGTH = 50;

export const LEAVE_ALPHANUMERIC_NAME_REGEX = /^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/;

/**
 * Allows A–Z/a–z/0-9 and single spaces between words; blocks other special chars and enforces max length.
 */
export const sanitizeLeaveAlphabeticNameInput = (value: string): string => {
    let sanitized = "";
    let previousWasSpace = false;

    for (const char of value) {
        if (
            (char >= "A" && char <= "Z") ||
            (char >= "a" && char <= "z") ||
            (char >= "0" && char <= "9")
        ) {
            sanitized += char;
            previousWasSpace = false;
        } else if (char === " " && sanitized.length > 0 && !previousWasSpace) {
            sanitized += char;
            previousWasSpace = true;
        }

        if (sanitized.length >= LEAVE_ALPHABETIC_NAME_MAX_LENGTH) {
            break;
        }
    }

    return sanitized;
};

export const LEAVE_CARRY_FORWARD_MAX = 100;

/** Strips non-digits for integer-only fields (e.g. carry forward days). */
export const sanitizeNumericIntegerInput = (value: string, maxLength = 3): string =>
    value.replace(/\D/g, "").slice(0, maxLength);

export interface AdvanceNoticeDay {
    leaveDays: number;
    applyBeforeDays: number;
}

export interface LeaveTypePayload {
    leaveName: string;
    leaveCode: string;
    leaveType: CompanyLeavePaidType;
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
}

export interface LeaveTypeFormInput {
    leaveName: string;
    leaveCode: string;
    leaveType: number | string;
    eligibleAfterDays: number | string;
    numberOfDaysPerYear: number | string;
    carryForwardDays: number | string;
    medicalDocumentRequired: boolean | undefined;
    advanceNoticeRequired: boolean | undefined;
    advanceNoticeDays: Array<{ leaveDays: number | string; applyBeforeDays: number | string }>;
}

export function buildLeaveTypePayload(values: LeaveTypeFormInput): LeaveTypePayload {
    return {
        leaveName: values.leaveName.trim(),
        leaveCode: values.leaveCode.trim().toUpperCase(),
        leaveType: Number(values.leaveType) as CompanyLeavePaidType,
        eligibleAfterDays: Number(values.eligibleAfterDays),
        numberOfDaysPerYear: Number(values.numberOfDaysPerYear),
        carryForwardDays: Number(values.carryForwardDays),
        medicalDocumentRequired: values.medicalDocumentRequired === true,
        advanceNoticeRequired: values.advanceNoticeRequired === true,
        advanceNoticeDays: values.advanceNoticeRequired === true
            ? values.advanceNoticeDays.map((rule) => ({
                leaveDays: Number(rule.leaveDays),
                applyBeforeDays: Number(rule.applyBeforeDays),
            }))
            : [],
    };
}
