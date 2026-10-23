import mongoose, { ClientSession, Types } from "mongoose";
import moment from "moment-timezone";
import { StatusCodes } from "http-status-codes";
import { Leave, leaveModelDoc } from "../models/leaveModel";
import { User } from "../models/userModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    CompanyLeavePaidType,
    LeaveApprovalStatus,
    LeaveDurationType,
    LeaveStatus,
    LeaveType,
    UserType,
} from "../utils/enum";
import {
    getActiveAssignment,
    decrementTakenDays,
    validateLeaveBalanceByTypeId,
} from "./guardLeavePolicyService";
import {
    LeavePolicyRulesContext,
    validateLeavePolicyRules,
} from "./leavePolicyRulesService";
import { updateDailyAttendanceForLeave } from "../utils/helper/dailyAttendanceHelper";
import { sendLeaveDecisionNotifications } from "../utils/helper/notificationHelper";
import { calendarDateKeyInZone, resolveAttendanceZone } from "../utils/helper/attendanceDateHelper";
import { getCompanyAttendanceTimezone } from "../utils/helper/userHelper";
import {
    markSalaryLeaveUpdateForLeave,
    resolveGuardAttendanceZone,
} from "./leaveSalaryGuardService";
import { syncPendingScheduledTasksForGuardDates } from "../utils/helper/taskSkipReasonHelper";

export const mapPaidTypeToLeaveType = (paidType: CompanyLeavePaidType): LeaveType =>
    paidType === CompanyLeavePaidType.PAID ? LeaveType.PAID : LeaveType.UNPAID;

export const syncLegacyLeaveStatus = (leave: leaveModelDoc) => {
    if (leave.isCancelled) return;
    if (leave.companyStatus === LeaveApprovalStatus.APPROVED) {
        leave.status = LeaveStatus.APPROVED;
        return;
    }
    if (leave.companyStatus === LeaveApprovalStatus.REJECTED) {
        leave.status = LeaveStatus.REJECTED;
        return;
    }
    leave.status = LeaveStatus.PENDING;
};

export const isLeaveCompanyPending = (leave: leaveModelDoc): boolean =>
    !leave.isCancelled &&
    (leave.companyStatus === LeaveApprovalStatus.PENDING ||
        (leave.companyStatus === undefined && leave.status === LeaveStatus.PENDING));

export const isLeaveSitePending = (leave: leaveModelDoc): boolean =>
    !leave.isCancelled &&
    (leave.siteStatus === LeaveApprovalStatus.PENDING ||
        (leave.siteStatus === undefined && leave.status === LeaveStatus.PENDING));

export const isLeaveFinalApproved = (leave: leaveModelDoc): boolean =>
    !leave.isCancelled && leave.companyStatus === LeaveApprovalStatus.APPROVED;

const toObjectId = (id: string | Types.ObjectId) =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

const updateAttendanceForLeave = async (
    leave: leaveModelDoc,
    isApproved: boolean,
    leaveType?: LeaveType | null
) => {
    const guardId = leave.userId;
    for (const leaveDay of leave.leaveDate) {
        await updateDailyAttendanceForLeave(
            guardId,
            leave._id,
            leaveDay.date,
            leaveDay.date,
            isApproved,
            leaveDay.durationType as LeaveDurationType,
            {
                hasLeaveApplied: isApproved,
                leaveType: isApproved ? leaveType ?? (leave.leaveType as LeaveType) : null,
            }
        );
    }
};

export const applySiteAction = async (
    leaveId: string | Types.ObjectId,
    action: LeaveApprovalStatus.APPROVED | LeaveApprovalStatus.REJECTED,
    actorId: string | Types.ObjectId,
    rejectionReason?: string
) => {
    const leave = await Leave.findOne({
        _id: toObjectId(leaveId),
        isDeleted: 0,
        isCancelled: { $ne: true },
    });

    if (!leave) {
        throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    // Site supervisor may approve/reject only once (cannot flip after first action).
    if (!isLeaveSitePending(leave!)) {
        throwError("leave.Site_approval_already_acted", StatusCodes.CONFLICT);
    }

    if (!isLeaveCompanyPending(leave!)) {
        throwError("leave.Leave_already_processed", StatusCodes.CONFLICT);
    }

    leave!.siteStatus = action;
    leave!.siteActionBy = toObjectId(actorId);
    leave!.siteActionAt = moment().utc().toDate();
    leave!.siteRejectionReason =
        action === LeaveApprovalStatus.REJECTED ? rejectionReason ?? null : null;

    syncLegacyLeaveStatus(leave!);
    await leave!.save();
    return leave!;
};

export const applyCompanyAction = async (
    leaveId: string | Types.ObjectId,
    action: LeaveApprovalStatus.APPROVED | LeaveApprovalStatus.REJECTED,
    actor: { _id: string | Types.ObjectId; userType?: number; name?: string },
    rejectionReason?: string,
    session?: ClientSession
) => {
    const leave = await Leave.findOne({
        _id: toObjectId(leaveId),
        isDeleted: 0,
        isCancelled: { $ne: true },
    }).session(session ?? null);

    if (!leave) {
        throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    if (leave!.companyStatus === action) {
        return { leave: leave!, alreadyProcessed: true };
    }

    const wasApproved = isLeaveFinalApproved(leave!);
    const guard = await User.findById(leave!.userId).session(session ?? null);

    if (!guard) {
        throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    // Site Supervisor leave skips site approval — heal legacy pending site rows.
    if (
        guard?.userType === UserType.SITE_SUPERVISOR &&
        leave!.siteStatus === LeaveApprovalStatus.PENDING
    ) {
        leave!.siteStatus = LeaveApprovalStatus.APPROVED;
    }

    leave!.companyStatus = action;
    leave!.companyActionBy = toObjectId(actor._id);
    leave!.companyActionAt = moment().utc().toDate();
    leave!.companyRejectionReason =
        action === LeaveApprovalStatus.REJECTED ? rejectionReason ?? null : null;

    leave!.approvedBy = toObjectId(actor._id);
    leave!.approvedAt = moment().utc().toDate();
    leave!.rejectionReason =
        action === LeaveApprovalStatus.REJECTED ? rejectionReason ?? null : null;

    syncLegacyLeaveStatus(leave!);
    await leave!.save({ session });

    if (action === LeaveApprovalStatus.APPROVED) {
        await updateAttendanceForLeave(leave!, true, leave!.leaveType as LeaveType);

        if (guard?.companyId) {
            const zone = await resolveGuardAttendanceZone(leave!.userId);
            await markSalaryLeaveUpdateForLeave(
                leave!.userId,
                String(guard.companyId),
                leave!,
                zone,
                session
            );
        }

        await sendLeaveDecisionNotifications({
            guard,
            leave,
            decisionBy: actor,
            isApproved: true,
        });
    } else {
        if (leave!.leaveCode) {
            await decrementTakenDays(leave!.userId, leave!.leaveCode, leave!.totalDays, session);
        }

        await updateAttendanceForLeave(leave!, false, leave!.leaveType as LeaveType);

        if (wasApproved && guard?.companyId) {
            const zone = await resolveGuardAttendanceZone(leave!.userId);
            await markSalaryLeaveUpdateForLeave(
                leave!.userId,
                String(guard.companyId),
                leave!,
                zone,
                session
            );
        }

        await sendLeaveDecisionNotifications({
            guard,
            leave,
            decisionBy: actor,
            isApproved: false,
        });
    }

    return { leave: leave!, alreadyProcessed: false };
};

export const resolveSnapshotLeaveFields = async (
    guardId: string | Types.ObjectId,
    companyLeaveTypeId: string | Types.ObjectId,
    totalDays: number,
    policyRulesContext?: LeavePolicyRulesContext,
    fallbackLeaveCode?: string | null
) => {
    const { assignment, balance } = await validateLeaveBalanceByTypeId(
        guardId,
        companyLeaveTypeId,
        totalDays,
        fallbackLeaveCode
    );

    if (policyRulesContext) {
        validateLeavePolicyRules(balance, policyRulesContext);
    }

    return {
        companyLeaveTypeId: balance.companyLeaveTypeId,
        leaveCode: balance.leaveCode,
        guardLeaveAssignmentId: assignment._id,
        leaveType: mapPaidTypeToLeaveType(balance.leaveType as CompanyLeavePaidType),
    };
};

export const buildInitialApprovalState = (
    userType: UserType,
    isNewLeave: boolean,
    loginUserId: Types.ObjectId,
    /**
     * isSelfLeave — SS applying for themselves.
     * subjectUserType — leave subject (GUARD vs SITE_SUPERVISOR).
     * Site Supervisor subjects never need site-supervisor approval (company only).
     */
    options?: { isSelfLeave?: boolean; subjectUserType?: number }
) => {
    const now = moment().utc().toDate();

    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) && isNewLeave) {
        return {
            status: LeaveStatus.APPROVED,
            siteStatus: LeaveApprovalStatus.APPROVED,
            companyStatus: LeaveApprovalStatus.APPROVED,
            siteActionBy: loginUserId,
            siteActionAt: now,
            companyActionBy: loginUserId,
            companyActionAt: now,
            approvedBy: loginUserId,
            approvedAt: now,
        };
    }

    const subjectIsSiteSupervisor =
        options?.subjectUserType === UserType.SITE_SUPERVISOR || options?.isSelfLeave === true;

    // SS on-behalf of guard, or any leave where subject is Site Supervisor → skip site step.
    if (
        isNewLeave &&
        (subjectIsSiteSupervisor ||
            (userType === UserType.SITE_SUPERVISOR && !options?.isSelfLeave))
    ) {
        return {
            status: LeaveStatus.PENDING,
            siteStatus: LeaveApprovalStatus.APPROVED,
            companyStatus: LeaveApprovalStatus.PENDING,
            ...(userType === UserType.SITE_SUPERVISOR && !options?.isSelfLeave
                ? { siteActionBy: loginUserId, siteActionAt: now }
                : {}),
        };
    }

    return {
        status: LeaveStatus.PENDING,
        siteStatus: LeaveApprovalStatus.PENDING,
        companyStatus: LeaveApprovalStatus.PENDING,
    };
};

/** Site Supervisor leave never requires another site supervisor's approval. */
export const isLeaveSiteApprovalRequired = (subjectUserType?: number | null): boolean =>
    subjectUserType !== UserType.SITE_SUPERVISOR;

export const applyCompanyApprovedLeaveSideEffects = async (
    leave: leaveModelDoc,
    guardId: string | Types.ObjectId
) => {
    const guardUser = await User.findById(guardId).select("companyId").lean();
    const tz = guardUser?.companyId
        ? await getCompanyAttendanceTimezone(String(guardUser.companyId))
        : "UTC";
    const zone = resolveAttendanceZone(tz);
    const todayKey = calendarDateKeyInZone(new Date(), zone);

    if (guardUser?.companyId) {
        await markSalaryLeaveUpdateForLeave(guardId, String(guardUser.companyId), leave, zone);
    }

    const pastLeaveDates = leave.leaveDate.filter(
        (entry) => calendarDateKeyInZone(entry.date, zone) <= todayKey
    );

    for (const leaveEntry of pastLeaveDates) {
        await updateDailyAttendanceForLeave(
            guardId,
            leave._id,
            leaveEntry.date,
            leaveEntry.date,
            true,
            leaveEntry.durationType as LeaveDurationType,
            {
                hasLeaveApplied: true,
                leaveType: leave.leaveType as LeaveType,
            }
        );
    }

    if (guardUser?.companyId) {
        await syncPendingScheduledTasksForGuardDates({
            guardUserId: guardId,
            companyUserId: String(guardUser.companyId),
            dates: (leave.leaveDate || []).map((entry) => entry.date),
            timezone: tz,
        });
    }
};
