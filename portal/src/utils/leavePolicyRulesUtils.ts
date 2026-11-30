export type AdvanceNoticeRule = {
    leaveDays: number;
    applyBeforeDays: number;
};

export type LeavePolicyBalanceRules = {
    eligibleAfterDays?: number;
    medicalDocumentRequired?: boolean;
    advanceNoticeRequired?: boolean;
    advanceNoticeDays?: AdvanceNoticeRule[];
};

/** Pick the advance-notice tier for the requested leave duration.
 * Uses the highest configured leaveDays that is still <= requested days.
 * Example (rules 0.5→3, 1→5): 0.5d→0.5 rule, 1d→1 rule, 2d→1 rule (not the 0.5 min).
 * If requested days are below every tier, uses the smallest configured tier.
 */
export const resolveAdvanceNoticeRule = (
    advanceNoticeDays: AdvanceNoticeRule[] | undefined,
    totalDays: number
): AdvanceNoticeRule | null => {
    if (!advanceNoticeDays?.length) {
        return null;
    }

    const requestedDays = Number(totalDays);
    if (!Number.isFinite(requestedDays) || requestedDays <= 0) {
        return null;
    }

    const normalized = advanceNoticeDays
        .map((rule) => ({
            leaveDays: Number(rule.leaveDays),
            applyBeforeDays: Number(rule.applyBeforeDays),
        }))
        .filter(
            (rule) =>
                Number.isFinite(rule.leaveDays) &&
                rule.leaveDays > 0 &&
                Number.isFinite(rule.applyBeforeDays) &&
                rule.applyBeforeDays > 0
        )
        .sort((a, b) => b.leaveDays - a.leaveDays);

    if (!normalized.length) {
        return null;
    }

    const matched = normalized.find((rule) => rule.leaveDays <= requestedDays);
    return matched ?? normalized[normalized.length - 1];
};

export const isLeaveTypeEligibleByJoinDate = (
    joinDate: Date | string | undefined,
    eligibleAfterDays: number,
    referenceDate: Date,
    timezone?: string
): boolean => {
    if (!eligibleAfterDays || eligibleAfterDays <= 0 || !joinDate) {
        return true;
    }

    const eligibleFrom = new Date(joinDate);
    eligibleFrom.setHours(0, 0, 0, 0);
    eligibleFrom.setDate(eligibleFrom.getDate() + eligibleAfterDays);

    const reference = new Date(referenceDate);
    reference.setHours(0, 0, 0, 0);

    return reference >= eligibleFrom;
};

export type LeavePolicyRuleValidationResult = {
    medicalDocument?: string;
    advanceNotice?: string;
    eligibility?: string;
};

export const validateLeavePolicyRulesClient = (
    balance: LeavePolicyBalanceRules | undefined,
    params: {
        totalDays: number;
        earliestLeaveDate: Date | undefined;
        joinDate?: Date | string;
        attachmentCount: number;
        t: (key: string, options?: Record<string, string | number>) => string;
        timezone?: string;
        /** When false, medicalDocumentRequired is not enforced (site/company). Defaults to true. */
        enforceMedicalDocument?: boolean;
        /** When false, advance-notice is not enforced (company/site on behalf). Defaults to true. */
        enforceAdvanceNotice?: boolean;
    }
): LeavePolicyRuleValidationResult => {
    const errors: LeavePolicyRuleValidationResult = {};
    if (!balance) {
        return errors;
    }

    const {
        totalDays,
        earliestLeaveDate,
        joinDate,
        attachmentCount,
        t,
        enforceMedicalDocument = true,
        enforceAdvanceNotice = true,
    } = params;

    if (
        balance.eligibleAfterDays &&
        balance.eligibleAfterDays > 0 &&
        earliestLeaveDate &&
        !isLeaveTypeEligibleByJoinDate(joinDate, balance.eligibleAfterDays, earliestLeaveDate)
    ) {
        errors.eligibility = t("leave.not_eligible_for_leave_type", { days: balance.eligibleAfterDays });
    }

    if (enforceMedicalDocument && balance.medicalDocumentRequired && attachmentCount < 1) {
        errors.medicalDocument = t("leave.medical_document_required");
    }

    if (
        enforceAdvanceNotice &&
        balance.advanceNoticeRequired &&
        earliestLeaveDate &&
        balance.advanceNoticeDays?.length
    ) {
        const rule = resolveAdvanceNoticeRule(balance.advanceNoticeDays, totalDays);
        if (rule) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const earliest = new Date(earliestLeaveDate);
            earliest.setHours(0, 0, 0, 0);
            const msPerDay = 24 * 60 * 60 * 1000;
            const daysUntilLeave = Math.round((earliest.getTime() - today.getTime()) / msPerDay);

            if (daysUntilLeave < rule.applyBeforeDays) {
                errors.advanceNotice = t("leave.advance_notice_violation", {
                    applyBeforeDays: rule.applyBeforeDays,
                    leaveDays: rule.leaveDays,
                });
            }
        }
    }

    return errors;
};
