import moment from "moment-timezone";
import { StatusCodes } from "http-status-codes";
import { AdvanceNoticeDay } from "../models/companyLeaveTypeModel";
import { GuardLeaveBalanceSnapshot } from "../models/guardLeavePolicyAssignmentModel";
import { throwError } from "../utils/handler/errorHandler";

export type LeavePolicyRulesContext = {
    totalDays: number;
    earliestLeaveDate: Date;
    attendanceZone: string;
    joinDate?: Date | null;
    attachmentCount: number;
    /** When false, medicalDocumentRequired is not enforced (site/company add/edit). Defaults to true. */
    enforceMedicalDocument?: boolean;
    /**
     * When false, eligible-after-join and advance-notice rules are not enforced
     * (site/company apply/edit on behalf of employee). Defaults to true.
     */
    enforceApplicantTimingRules?: boolean;
};

/** Pick the advance-notice tier for the requested leave duration.
 * Uses the highest configured leaveDays that is still <= requested days.
 * Example (rules 0.5→3, 1→5): 0.5d→0.5 rule, 1d→1 rule, 2d→1 rule (not the 0.5 min).
 * If requested days are below every tier, uses the smallest configured tier.
 */
export const resolveAdvanceNoticeRule = (
    advanceNoticeDays: AdvanceNoticeDay[],
    totalDays: number
): AdvanceNoticeDay | null => {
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
    // Below every tier → smallest leaveDays rule (last after desc sort).
    return matched ?? normalized[normalized.length - 1];
};

export const validateLeavePolicyRules = (
    balance: GuardLeaveBalanceSnapshot,
    context: LeavePolicyRulesContext
): void => {
    const {
        totalDays,
        earliestLeaveDate,
        attendanceZone,
        joinDate,
        attachmentCount,
        enforceMedicalDocument = true,
        enforceApplicantTimingRules = true,
    } = context;

    if (enforceApplicantTimingRules && balance.eligibleAfterDays > 0 && joinDate) {
        const eligibleFrom = moment
            .tz(joinDate, attendanceZone)
            .startOf("day")
            .add(balance.eligibleAfterDays, "days");
        const earliestLeave = moment.tz(earliestLeaveDate, attendanceZone).startOf("day");

        if (earliestLeave.isBefore(eligibleFrom)) {
            throwError("leave.not_eligible_for_leave_type", StatusCodes.BAD_REQUEST, {
                days: balance.eligibleAfterDays,
            });
        }
    }

    if (enforceMedicalDocument && balance.medicalDocumentRequired && attachmentCount < 1) {
        throwError("leave.medical_document_required", StatusCodes.BAD_REQUEST);
    }

    if (
        enforceApplicantTimingRules &&
        balance.advanceNoticeRequired &&
        balance.advanceNoticeDays?.length
    ) {
        const rule = resolveAdvanceNoticeRule(balance.advanceNoticeDays, totalDays);
        if (rule) {
            const today = moment.tz(attendanceZone).startOf("day");
            const earliestLeave = moment.tz(earliestLeaveDate, attendanceZone).startOf("day");
            const daysUntilLeave = earliestLeave.diff(today, "days");

            if (daysUntilLeave < rule.applyBeforeDays) {
                throwError("leave.advance_notice_violation", StatusCodes.BAD_REQUEST, {
                    applyBeforeDays: rule.applyBeforeDays,
                    leaveDays: rule.leaveDays,
                });
            }
        }
    }
};

export const getEarliestLeaveDate = (
    leaveDates: Array<{ date: Date | string }>,
    attendanceZone: string
): Date => {
    const earliest = leaveDates
        .map((entry) => moment.tz(entry.date, attendanceZone).startOf("day"))
        .sort((a, b) => a.valueOf() - b.valueOf())[0];

    return earliest?.toDate() ?? new Date();
};
