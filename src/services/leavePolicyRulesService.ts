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
};

/** Pick the advance-notice tier for the requested leave duration. */
export const resolveAdvanceNoticeRule = (
    advanceNoticeDays: AdvanceNoticeDay[],
    totalDays: number
): AdvanceNoticeDay | null => {
    if (!advanceNoticeDays?.length) {
        return null;
    }

    const sorted = [...advanceNoticeDays].sort((a, b) => b.leaveDays - a.leaveDays);
    return sorted.find((rule) => rule.leaveDays <= totalDays) ?? sorted[sorted.length - 1];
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
    } = context;

    if (balance.eligibleAfterDays > 0 && joinDate) {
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

    if (balance.advanceNoticeRequired && balance.advanceNoticeDays?.length) {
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
