import { CompanyLeavePaidType } from "@/components/common/company-leave-policy/companyLeavePolicyEnums";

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
