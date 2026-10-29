import { ClientSession, Types } from "mongoose";
import moment from "moment-timezone";
import { StatusCodes } from "http-status-codes";
import { Leave, leaveModelDoc } from "../models/leaveModel";
import { User } from "../models/userModel";
import { Scheduling } from "../models/schedulingModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    CompanyLeavePaidType,
    LeaveApprovalStatus,
    LeaveDurationType,
    LeaveStatus,
    LeaveType,
    NotificationType,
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
import {
    sendLeaveDecisionNotifications,
    sendNotificationToCompanyAndSupervisors,
} from "../utils/helper/notificationHelper";
import { calendarDateKeyInZone, resolveAttendanceZone } from "../utils/helper/attendanceDateHelper";
import { getCompanyAttendanceTimezone } from "../utils/helper/userHelper";
import { getSiteSupervisorUserIdsForSite } from "../utils/helper/siteSupervisorHelper";
import {
    markSalaryLeaveUpdateForLeave,
    resolveGuardAttendanceZone,
} from "./leaveSalaryGuardService";
import { syncPendingScheduledTasksForGuardDates } from "../utils/helper/taskSkipReasonHelper";

const toObjectId = (id: string | Types.ObjectId) =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

export const isLeaveCompanyVisibleSiteStatus = (
    siteStatus?: number | null
): boolean =>
    siteStatus === LeaveApprovalStatus.APPROVED ||
    siteStatus === LeaveApprovalStatus.ESCALATED;

/** Resolve site management ids covering the leave dates via overlapping schedules. */
export const resolveLeaveCoveringSiteIds = async (
    guardId: string | Types.ObjectId,
    leaveDates: Array<{ date: Date | string }>
): Promise<Types.ObjectId[]> => {
    const schedules = await Scheduling.find({
        assigneeId: toObjectId(guardId),
        isDeleted: 0,
        isCancel: 1,
    })
        .select("siteManagementId fromDate toDate")
        .lean();

    const leaveDateStrings = (leaveDates || []).map((ld) => ld.date);
    const siteIds = new Set<string>();

    for (const schedule of schedules) {
        if (!schedule.siteManagementId) continue;
        const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
        const scheduleTo = moment(schedule.toDate).endOf("day").utc();

        for (const leaveDateStr of leaveDateStrings) {
            const leaveDay = moment(leaveDateStr).startOf("day").utc();
            if (leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) {
                siteIds.add(String(schedule.siteManagementId));
                break;
            }
        }
    }

    return [...siteIds].map((id) => new Types.ObjectId(id));
};

/** True when at least one covering site has an active site supervisor. */
export const hasActiveSiteSupervisorForLeave = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId | null | undefined,
    leaveDates: Array<{ date: Date | string }>
): Promise<{ hasSupervisor: boolean; coveringSiteIds: Types.ObjectId[] }> => {
    const coveringSiteIds = await resolveLeaveCoveringSiteIds(guardId, leaveDates);
    if (!coveringSiteIds.length) {
        return { hasSupervisor: false, coveringSiteIds };
    }

    for (const siteId of coveringSiteIds) {
        const supervisors = await getSiteSupervisorUserIdsForSite(siteId, companyId);
        if (supervisors.length > 0) {
            return { hasSupervisor: true, coveringSiteIds };
        }
    }

    return { hasSupervisor: false, coveringSiteIds };
};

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

    if (leave!.siteStatus === LeaveApprovalStatus.ESCALATED) {
        throwError("leave.Leave_escalated_to_company", StatusCodes.BAD_REQUEST);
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

    // Site reject finalizes the leave (profile / account-delete parity).
    if (action === LeaveApprovalStatus.REJECTED) {
        leave!.companyStatus = LeaveApprovalStatus.REJECTED;
        leave!.companyRejectionReason = rejectionReason ?? null;
        leave!.rejectionReason = rejectionReason ?? null;
        leave!.approvedBy = toObjectId(actorId);
        leave!.approvedAt = moment().utc().toDate();
    }

    syncLegacyLeaveStatus(leave!);
    await leave!.save();

    const guard = await User.findById(leave!.userId);
    if (guard) {
        if (action === LeaveApprovalStatus.REJECTED) {
            if (leave!.leaveCode) {
                await decrementTakenDays(leave!.userId, leave!.leaveCode, leave!.totalDays);
            }
            await updateAttendanceForLeave(leave!, false, leave!.leaveType as LeaveType);
            await sendLeaveDecisionNotifications({
                guard,
                leave,
                decisionBy: { _id: actorId },
                isApproved: false,
            });
        } else if (guard.companyId) {
            // Site approved → notify company for the next approval step.
            // Use the leave subject (guard) as sender so company sees whose leave it is,
            // not the site supervisor who only approved at site level.
            await sendNotificationToCompanyAndSupervisors(
                String(guard.companyId),
                {
                    senderId: String(guard._id),
                    leaveId: leave!._id,
                    notificationType: NotificationType.LEAVE_APPLIED,
                    message: `${guard.name || "An employee"} leave request was approved by site supervisor and needs company review.`,
                },
                "leave"
            );
        }
    }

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

    // Company may act only after site approved or escalated (profile / account-delete parity).
    if (!isLeaveCompanyVisibleSiteStatus(leave!.siteStatus)) {
        throwError("leave.Site_approval_required", StatusCodes.BAD_REQUEST);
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
     * escalateToCompany — no active SS for covering sites → escalate immediately.
     */
    options?: {
        isSelfLeave?: boolean;
        subjectUserType?: number;
        escalateToCompany?: boolean;
    }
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

    // No active site supervisor → escalate immediately so company can act.
    if (isNewLeave && options?.escalateToCompany) {
        return {
            status: LeaveStatus.PENDING,
            siteStatus: LeaveApprovalStatus.ESCALATED,
            companyStatus: LeaveApprovalStatus.PENDING,
            escalatedAt: now,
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
