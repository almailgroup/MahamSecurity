import { ClientSession, Types } from "mongoose";
import moment from "moment-timezone";
import { CompanyLeaveType } from "../models/companyLeaveTypeModel";
import {
    GuardLeavePolicyAssignment,
    GuardLeaveBalanceSnapshot,
    GuardLeavePolicyAssignmentDoc,
} from "../models/guardLeavePolicyAssignmentModel";
import { Guard } from "../models/guardModel";
import { CompanyLeaveYearType, normalizeCompanyLeaveYearType } from "../utils/enum";

const toObjectId = (id: string | Types.ObjectId) =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

/** End of the leave-year period that contains effectiveFrom, based on policy leaveYearType. */
export const computeAssignmentEffectiveTo = ({
    leaveYearType,
    effectiveFrom,
    financialYearStart,
    joinDate,
}: {
    leaveYearType: CompanyLeaveYearType;
    effectiveFrom: Date;
    financialYearStart?: Date | null;
    joinDate?: Date | null;
}): Date => {
    const normalizedLeaveYearType = normalizeCompanyLeaveYearType(leaveYearType);
    const from = moment(effectiveFrom);

    if (normalizedLeaveYearType === CompanyLeaveYearType.CALENDAR) {
        return from.clone().endOf("year").toDate();
    }

    const resolveAnniversaryPeriodEnd = (anchorDate: Date) => {
        const anchor = moment(anchorDate);
        const month = anchor.month();
        const date = anchor.date();

        let periodStart = from.clone().month(month).date(date).startOf("day");
        if (periodStart.isAfter(from)) {
            periodStart = periodStart.subtract(1, "year");
        }

        return periodStart.clone().add(1, "year").subtract(1, "day").endOf("day").toDate();
    };

    if (normalizedLeaveYearType === CompanyLeaveYearType.FINANCIAL) {
        if (!financialYearStart) {
            return from.clone().endOf("year").toDate();
        }
        console.log(`Computing financial year effectiveTo for effectiveFrom=${from.format()} financialYearStart=${moment(financialYearStart).format()}`);
        return resolveAnniversaryPeriodEnd(financialYearStart);
    }

    if (normalizedLeaveYearType === CompanyLeaveYearType.ANNIVERSARY) {
        if (!joinDate) {
            return from.clone().endOf("year").toDate();
        }
        return resolveAnniversaryPeriodEnd(joinDate);
    }

    return from.clone().endOf("year").toDate();
};

export const buildResetLeaveBalances = (
    currentBalances: GuardLeaveBalanceSnapshot[],
    companyLeaveTypes: Array<{
        _id: Types.ObjectId;
        leaveName: string;
        leaveCode: string;
        leaveType: number;
        numberOfDaysPerYear: number;
        carryForwardDays: number;
        eligibleAfterDays: number;
        medicalDocumentRequired: boolean;
        advanceNoticeRequired: boolean;
        advanceNoticeDays: GuardLeaveBalanceSnapshot["advanceNoticeDays"];
    }>
): GuardLeaveBalanceSnapshot[] => {
    const typeByCode = new Map(
        companyLeaveTypes.map((leaveType) => [leaveType.leaveCode.toUpperCase(), leaveType])
    );

    return currentBalances.map((balance) => {
        const companyType = typeByCode.get(balance.leaveCode.toUpperCase());
        const remaining = Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
        const maxCarry = companyType?.carryForwardDays ?? balance.carryForwardDays ?? 0;
        const carryForward = Math.min(remaining, maxCarry);
        const baseDays = companyType?.numberOfDaysPerYear ?? balance.allocatedDays;

        return {
            companyLeaveTypeId: companyType?._id ?? balance.companyLeaveTypeId,
            leaveName: companyType?.leaveName ?? balance.leaveName,
            leaveCode: balance.leaveCode,
            leaveType: companyType?.leaveType ?? balance.leaveType,
            allocatedDays: baseDays + carryForward,
            takenDays: 0,
            carryForwardDays: maxCarry,
            eligibleAfterDays: companyType?.eligibleAfterDays ?? balance.eligibleAfterDays,
            medicalDocumentRequired:
                companyType?.medicalDocumentRequired ?? balance.medicalDocumentRequired,
            advanceNoticeRequired:
                companyType?.advanceNoticeRequired ?? balance.advanceNoticeRequired,
            advanceNoticeDays: companyType?.advanceNoticeDays ?? balance.advanceNoticeDays ?? [],
        };
    });
};

export const resetGuardLeaveYear = async (
    currentAssignment: GuardLeavePolicyAssignmentDoc,
    companyLeaveTypes: Parameters<typeof buildResetLeaveBalances>[1],
    yearPeriodKey: string,
    session?: ClientSession
): Promise<GuardLeavePolicyAssignmentDoc | null> => {
    const guardObjectId = toObjectId(currentAssignment.assigneeId);

    const alreadyReset = await GuardLeavePolicyAssignment.findOne({
        assigneeId: guardObjectId,
        yearPeriodKey,
    })
        .session(session ?? null)
        .lean();

    if (alreadyReset) {
        return null;
    }

    const now = new Date();
    const newBalances = buildResetLeaveBalances(
        currentAssignment.leaveBalances,
        companyLeaveTypes
    );

    let joinDate: Date | undefined;
    if (normalizeCompanyLeaveYearType(currentAssignment.leaveYearType) === CompanyLeaveYearType.ANNIVERSARY) {
        const guardProfile = await Guard.findOne({ user: guardObjectId })
            .select("joinDate")
            .session(session ?? null)
            .lean();
        joinDate = guardProfile?.joinDate;
    }

    const assignmentLeaveYearType =
        normalizeCompanyLeaveYearType(currentAssignment.leaveYearType) ?? CompanyLeaveYearType.CALENDAR;

    const effectiveTo = computeAssignmentEffectiveTo({
        leaveYearType: assignmentLeaveYearType,
        effectiveFrom: now,
        financialYearStart: currentAssignment.financialYearStart,
        joinDate,
    });

    await GuardLeavePolicyAssignment.updateMany(
        { assigneeId: guardObjectId, isActive: true },
        { $set: { isActive: false, effectiveTo: now } },
        { session }
    );

    const [newAssignment] = await GuardLeavePolicyAssignment.create(
        [
            {
                assigneeId: guardObjectId,
                companyId: currentAssignment.companyId,
                policyId: currentAssignment.policyId,
                policyName: currentAssignment.policyName,
                leaveYearType: assignmentLeaveYearType,
                financialYearStart: currentAssignment.financialYearStart,
                financialYearEnd: currentAssignment.financialYearEnd,
                effectiveFrom: now,
                effectiveTo,
                isActive: true,
                leaveBalances: newBalances,
                previousAssignmentId: currentAssignment._id,
                yearPeriodKey,
            },
        ],
        { session }
    );

    await Guard.findOneAndUpdate(
        { user: guardObjectId },
        { $set: { activeLeaveAssignmentId: newAssignment._id } },
        { session }
    );

    return newAssignment.toObject() as unknown as GuardLeavePolicyAssignmentDoc;
};

export const buildCalendarPeriodKey = (year: number) => `calendar:${year}`;

export const buildFinancialPeriodKey = (year: number, monthDay: string) =>
    `financial:${year}-${monthDay}`;

export const buildAnniversaryPeriodKey = (guardId: string, year: number) =>
    `anniversary:${guardId}:${year}`;

export const isCalendarResetDay = (localNow: moment.Moment) =>
    localNow.month() === 0 && localNow.date() === 1;

export const isFinancialResetDay = (
    localNow: moment.Moment,
    financialYearStart?: Date | null
) => {
    if (!financialYearStart) return false;
    console.log(`Checking financial reset day for ${moment(financialYearStart).format()}`);
    const start = moment(financialYearStart);
    return localNow.month() === start.month() && localNow.date() === start.date();
};

export const isAnniversaryResetDay = (localNow: moment.Moment, joinDate?: Date | null) => {
    if (!joinDate) return false;
    console.log(`Checking anniversary reset day for ${moment(joinDate).format()}`);
    const join = moment(joinDate);
    return localNow.month() === join.month() && localNow.date() === join.date();
};

export const shouldResetAssignmentToday = (
    assignment: GuardLeavePolicyAssignmentDoc,
    localNow: moment.Moment,
    joinDate?: Date | null
): { shouldReset: boolean; periodKey: string | null } => {
    const year = localNow.year();
    const leaveYearType = normalizeCompanyLeaveYearType(assignment.leaveYearType);

    if (leaveYearType === CompanyLeaveYearType.CALENDAR) {
        if (!isCalendarResetDay(localNow)) return { shouldReset: false, periodKey: null };
        return { shouldReset: true, periodKey: buildCalendarPeriodKey(year) };
    }

    if (leaveYearType === CompanyLeaveYearType.FINANCIAL) {
        if (!isFinancialResetDay(localNow, assignment.financialYearStart)) {
            return { shouldReset: false, periodKey: null };
        }
        const monthDay = moment(assignment.financialYearStart).format("MM-DD");
        return { shouldReset: true, periodKey: buildFinancialPeriodKey(year, monthDay) };
    }

    if (leaveYearType === CompanyLeaveYearType.ANNIVERSARY) {
        if (!isAnniversaryResetDay(localNow, joinDate)) {
            return { shouldReset: false, periodKey: null };
        }
        return {
            shouldReset: true,
            periodKey: buildAnniversaryPeriodKey(String(assignment.assigneeId), year),
        };
    }

    return { shouldReset: false, periodKey: null };
};
