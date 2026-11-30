import mongoose, { ClientSession, Types } from "mongoose";
import moment from "moment-timezone";
import { StatusCodes } from "http-status-codes";
import { Leave, leaveModelDoc } from "../models/leaveModel";
import { Scheduling } from "../models/schedulingModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    LeaveApprovalStatus,
    LeaveDurationType,
    LeaveStatus,
    LeaveType,
    UserType,
} from "../utils/enum";
import {
    isLeaveCompanyPending,
    isLeaveFinalApproved,
    isLeaveSitePending,
    resolveSnapshotLeaveFields,
    syncLegacyLeaveStatus,
} from "./leaveApprovalService";
import { isLeaveEditable, revertAttendanceForLeave } from "./leaveCancelService";
import {
    isSalaryReleasedForLeaveDates,
    markSalaryLeaveUpdateForLeave,
    resolveGuardAttendanceZone,
} from "./leaveSalaryGuardService";
import { decrementTakenDays, getActiveAssignment, incrementTakenDays } from "./guardLeavePolicyService";
import { Guard } from "../models/guardModel";
import { SiteSupervisor } from "../models/siteSupervisorModel";
import { getEarliestLeaveDate } from "./leavePolicyRulesService";
import { User } from "../models/userModel";
import { calendarDateKeyInZone } from "../utils/helper/attendanceDateHelper";
import { getSiteSupervisorAssignedSiteIds } from "../utils/helper/siteSupervisorHelper";
import { updateDailyAttendanceForLeave } from "../utils/helper/dailyAttendanceHelper";
import { recordLeaveEditHistory } from "../utils/helper/leaveEditHistoryHelper";

export type EditLeavePayload = {
    companyLeaveTypeId?: string;
    leaveDate: Array<{ date: string | Date; durationType: number }>;
    reason?: string;
};

export type EditLeaveActor = {
    _id: string | Types.ObjectId;
    userType: UserType;
};

const computeTotalDaysFromLeaveDates = (
    leaveDate: Array<{ durationType: number }>
): number => {
    let totalDays = 0;
    for (const entry of leaveDate) {
        switch (entry.durationType) {
            case LeaveDurationType.FIRST_HALF:
            case LeaveDurationType.SECOND_HALF:
                totalDays += 0.5;
                break;
            case LeaveDurationType.FULL_DAY:
                totalDays += 1;
                break;
        }
    }
    return totalDays;
};

const toObjectId = (id: string | Types.ObjectId) =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

const resolveSubjectJoinDate = async (
    subjectUserId: Types.ObjectId | string,
    session?: ClientSession
): Promise<Date | undefined> => {
    const userOid = toObjectId(subjectUserId);
    const user = await User.findById(userOid).select("userType").session(session ?? null).lean();
    if (user?.userType === UserType.SITE_SUPERVISOR) {
        const ss = await SiteSupervisor.findOne({ user: userOid })
            .select("joinDate")
            .session(session ?? null)
            .lean();
        return ss?.joinDate;
    }
    const guardProfile = await Guard.findOne({ user: userOid })
        .select("joinDate")
        .session(session ?? null)
        .lean();
    if (guardProfile?.joinDate) return guardProfile.joinDate;
    const ss = await SiteSupervisor.findOne({ user: userOid })
        .select("joinDate")
        .session(session ?? null)
        .lean();
    return ss?.joinDate;
};

const serializeLeaveDates = (
    leaveDate: Array<{ date: Date; durationType: number }>,
    zone: string
): string =>
    [...leaveDate]
        .map((entry) => `${calendarDateKeyInZone(entry.date, zone)}:${entry.durationType}`)
        .sort()
        .join("|");

const isSameLeaveRequestData = (
    leave: leaveModelDoc,
    payload: EditLeavePayload,
    normalizedLeaveDate: Array<{ date: Date; durationType: number }>,
    zone: string
): boolean => {
    const nextTypeId = payload.companyLeaveTypeId ?? leave.companyLeaveTypeId?.toString();
    const existingTypeId = leave.companyLeaveTypeId?.toString();

    if (nextTypeId && existingTypeId && nextTypeId !== existingTypeId) {
        return false;
    }
    if (Boolean(nextTypeId) !== Boolean(existingTypeId)) {
        return false;
    }

    if (serializeLeaveDates(leave.leaveDate, zone) !== serializeLeaveDates(normalizedLeaveDate, zone)) {
        return false;
    }

    const existingReason = (leave.reason ?? "").trim();
    const nextReason = (payload.reason ?? leave.reason ?? "").trim();
    return existingReason === nextReason;
};

const findConflictingLeaveForEdit = async (
    guardId: string | Types.ObjectId,
    leaveDates: Date[],
    excludeLeaveId: Types.ObjectId,
    session?: ClientSession
) =>
    Leave.findOne({
        _id: { $ne: excludeLeaveId },
        userId: toObjectId(guardId),
        isDeleted: 0,
        isCancelled: { $ne: true },
        "leaveDate.date": { $in: leaveDates },
        $or: [
            { companyStatus: { $in: [LeaveApprovalStatus.PENDING, LeaveApprovalStatus.APPROVED] } },
            {
                companyStatus: { $exists: false },
                status: { $in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
            },
        ],
    }).session(session ?? null);

export const isLeaveBothPending = (leave: leaveModelDoc): boolean =>
    isLeaveCompanyPending(leave) && isLeaveSitePending(leave);

export const isLeaveAdminEditable = (leave: leaveModelDoc): boolean => {
    if (leave.isCancelled) return false;
    if (leave.isPolicyChanged) return false;
    // Site reject is not final — company can still act / edit while company is pending.
    if (leave.companyStatus === LeaveApprovalStatus.REJECTED) return false;
    if (leave.status === LeaveStatus.REJECTED) return false;
    return true;
};

const assertSalaryNotReleasedForEdit = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    existingLeave: leaveModelDoc,
    normalizedLeaveDate: Array<{ date: Date; durationType: number }>,
    zone: string
) => {
    const oldReleased = await isSalaryReleasedForLeaveDates(
        guardId,
        companyId,
        existingLeave,
        zone
    );
    if (oldReleased) {
        throwError("leave.Cannot_apply_leave_salary_already_released", StatusCodes.BAD_REQUEST);
    }

    const newReleased = await isSalaryReleasedForLeaveDates(
        guardId,
        companyId,
        { ...(existingLeave as leaveModelDoc), leaveDate: normalizedLeaveDate },
        zone
    );
    if (newReleased) {
        throwError("leave.Cannot_apply_leave_salary_already_released", StatusCodes.BAD_REQUEST);
    }
};

const applyAttendanceForApprovedLeave = async (leave: leaveModelDoc) => {
    for (const leaveDay of leave.leaveDate) {
        await updateDailyAttendanceForLeave(
            leave.userId,
            leave._id,
            leaveDay.date,
            leaveDay.date,
            true,
            leaveDay.durationType as LeaveDurationType,
            {
                hasLeaveApplied: true,
                leaveType: leave.leaveType as LeaveType,
            }
        );
    }
};

const performLeaveCoreUpdate = async (
    leave: leaveModelDoc,
    guardId: string | Types.ObjectId,
    payload: EditLeavePayload,
    zone: string,
    options?: {
        attachmentCount?: number;
        hasAttachmentChanges?: boolean;
        session?: ClientSession;
        /** Site/company edits skip medical document requirement. */
        enforceMedicalDocument?: boolean;
        /** Site/company apply/edit skip advance-notice. Eligible-after-join still applies. */
        enforceApplicantTimingRules?: boolean;
    }
) => {
    const session = options?.session;
    const normalizedLeaveDate = payload.leaveDate.map((entry) => ({
        date: new Date(entry.date),
        durationType: entry.durationType,
    }));
    const totalDays = computeTotalDaysFromLeaveDates(normalizedLeaveDate);

    if (totalDays <= 0) {
        throwError("leave.No_valid_leave_days", StatusCodes.BAD_REQUEST);
    }

    const sameLeaveData = isSameLeaveRequestData(leave, payload, normalizedLeaveDate, zone);
    if (sameLeaveData && !options?.hasAttachmentChanges) {
        throwError("leave.Leave_request_data_unchanged", StatusCodes.BAD_REQUEST);
    }

    if (sameLeaveData && options?.hasAttachmentChanges) {
        return { leave, unchanged: true as const };
    }

    const conflictingLeave = await findConflictingLeaveForEdit(
        guardId,
        normalizedLeaveDate.map((entry) => entry.date),
        leave._id,
        session
    );
    if (conflictingLeave) {
        throwError("leave.Leave_already_applied_for_date_range", StatusCodes.CONFLICT);
    }

    const guardUser = await User.findById(guardId).select("companyId").session(session ?? null);
    if (!guardUser?.companyId) {
        throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    await assertSalaryNotReleasedForEdit(
        guardId,
        String(guardUser.companyId),
        leave,
        normalizedLeaveDate,
        zone
    );

    const activeAssignment = await getActiveAssignment(guardId);
    let snapshotFields: Awaited<ReturnType<typeof resolveSnapshotLeaveFields>> | null = null;
    let resolvedLeaveType = leave.leaveType;
    const previousLeaveCode = leave.leaveCode;
    const previousTotalDays = leave.totalDays;

    if (activeAssignment) {
        const typeId = payload.companyLeaveTypeId ?? leave.companyLeaveTypeId;
        if (!typeId) {
            throwError("validation.companyLeaveTypeId_required", StatusCodes.BAD_REQUEST);
        }

        const subjectJoinDate = await resolveSubjectJoinDate(guardId, session);

        if (previousLeaveCode) {
            await decrementTakenDays(guardId, previousLeaveCode, previousTotalDays, session);
        }

        try {
            snapshotFields = await resolveSnapshotLeaveFields(
                guardId,
                typeId,
                totalDays,
                {
                    totalDays,
                    earliestLeaveDate: getEarliestLeaveDate(normalizedLeaveDate, zone),
                    attendanceZone: zone,
                    joinDate: subjectJoinDate,
                    attachmentCount: options?.attachmentCount ?? 0,
                    enforceMedicalDocument: options?.enforceMedicalDocument ?? true,
                    enforceApplicantTimingRules: options?.enforceApplicantTimingRules ?? true,
                },
                leave.leaveCode ?? null
            );
        } catch (error) {
            if (previousLeaveCode) {
                await incrementTakenDays(guardId, previousLeaveCode, previousTotalDays, session);
            }
            throw error;
        }
        resolvedLeaveType = snapshotFields.leaveType;
    }

    leave.leaveType = resolvedLeaveType;
    leave.leaveDate = normalizedLeaveDate;
    leave.totalDays = totalDays;
    if (payload.reason !== undefined) leave.reason = payload.reason;
    if (snapshotFields) {
        leave.leaveCode = snapshotFields.leaveCode;
        leave.companyLeaveTypeId = snapshotFields.companyLeaveTypeId;
        leave.guardLeaveAssignmentId = snapshotFields.guardLeaveAssignmentId;
    }
    leave.lastReminderSentAt = null;
    leave.reminderCount = 0;
    await (leave as any).save({ session });

    if (snapshotFields?.leaveCode) {
        await incrementTakenDays(guardId, snapshotFields.leaveCode, totalDays, session);
    }

    return { leave, unchanged: false as const };
};

export const assertSiteLeaveDatesWithinSchedule = async (
    siteIds: string | Types.ObjectId | Array<string | Types.ObjectId>,
    guardId: string | Types.ObjectId,
    leaveDates: Array<{ date: Date }>,
    zone: string
) => {
    const siteObjectIds = [...new Set((Array.isArray(siteIds) ? siteIds : [siteIds]).map((id) => String(id)))]
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => toObjectId(id));

    if (!siteObjectIds.length) {
        throwError("leave.No_scheduling_found", StatusCodes.NOT_FOUND);
    }

    const schedules = await Scheduling.find({
        siteManagementId: { $in: siteObjectIds },
        assigneeId: toObjectId(guardId),
        isDeleted: 0,
        isCancel: 1,
    })
        .select("fromDate toDate")
        .lean();

    if (!schedules.length) {
        throwError("leave.No_scheduling_found", StatusCodes.NOT_FOUND);
    }

    const invalidDates: string[] = [];
    for (const entry of leaveDates) {
        const leaveDayKey = calendarDateKeyInZone(entry.date, zone);
        const leaveDay = moment.tz(leaveDayKey, "YYYY-MM-DD", zone).startOf("day");

        const matched = schedules.some((schedule) => {
            const scheduleStartKey = calendarDateKeyInZone(schedule.fromDate, zone);
            const scheduleEndKey = calendarDateKeyInZone(schedule.toDate, zone);
            const scheduleStart = moment.tz(scheduleStartKey, "YYYY-MM-DD", zone).startOf("day");
            const scheduleEnd = moment.tz(scheduleEndKey, "YYYY-MM-DD", zone).startOf("day");
            return leaveDay.isSameOrAfter(scheduleStart, "day") && leaveDay.isSameOrBefore(scheduleEnd, "day");
        });

        if (!matched) {
            invalidDates.push(leaveDayKey);
        }
    }

    if (invalidDates.length) {
        throwError("leave.Leave_dates_outside_site_schedule", StatusCodes.BAD_REQUEST, {
            dates: [...new Set(invalidDates)].join(", "),
        });
    }
};

export const assertSiteCanAccessLeave = async (
    leave: leaveModelDoc,
    supervisorUserId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    zone: string
) => {
    const leaveDates = leave.leaveDate ?? [];
    if (!leaveDates.length) {
        throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(supervisorUserId, companyId);
    await assertSiteLeaveDatesWithinSchedule(assignedSiteIds, leave.userId, leaveDates, zone);
};

export const editGuardLeave = async (
    leaveId: string | Types.ObjectId,
    guardId: string | Types.ObjectId,
    payload: EditLeavePayload,
    session?: ClientSession,
    options?: {
        attachmentCount?: number;
        attendanceZone?: string;
        hasAttachmentChanges?: boolean;
    }
) => {
    const leave = await Leave.findOne({
        _id: toObjectId(leaveId),
        userId: toObjectId(guardId),
        isDeleted: 0,
        isCancelled: { $ne: true },
    }).session(session ?? null);

    if (!leave) {
        throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    if (leave!.isPolicyChanged) {
        throwError("leave.Cannot_edit_leave_policy_changed", StatusCodes.BAD_REQUEST);
    }

    if (!isLeaveBothPending(leave!)) {
        throwError("leave.Cannot_edit_leave_both_must_pending", StatusCodes.BAD_REQUEST);
    }

    const zone = options?.attendanceZone ?? (await resolveGuardAttendanceZone(guardId));
    if (!isLeaveEditable(leave!, zone)) {
        throwError("leave.Cannot_edit_after_start_date", StatusCodes.BAD_REQUEST);
    }

    const leaveBeforeEdit = leave!.toObject() as leaveModelDoc;

    const result = await performLeaveCoreUpdate(leave!, guardId, payload, zone, {
        attachmentCount: options?.attachmentCount,
        hasAttachmentChanges: options?.hasAttachmentChanges,
        session,
        enforceMedicalDocument: true,
    });

    if (!result.unchanged) {
        await recordLeaveEditHistory({
            leaveId: leave!._id,
            actionBy: { _id: guardId, userType: UserType.GUARD },
            before: leaveBeforeEdit,
            after: result.leave,
            zone,
            session,
        });
    }

    return { leave: result.leave, isReplacement: false };
};

export const editLeaveByActor = async (
    leaveId: string | Types.ObjectId,
    actor: EditLeaveActor,
    payload: EditLeavePayload,
    options?: {
        companyId?: string | Types.ObjectId;
        attachmentCount?: number;
        attendanceZone?: string;
        hasAttachmentChanges?: boolean;
        session?: ClientSession;
    }
) => {
    const leave = await Leave.findOne({
        _id: toObjectId(leaveId),
        isDeleted: 0,
        isCancelled: { $ne: true },
    }).session(options?.session ?? null);

    if (!leave) {
        throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
    }

    if (leave!.isPolicyChanged) {
        throwError("leave.Cannot_edit_leave_policy_changed", StatusCodes.BAD_REQUEST);
    }

    if (!isLeaveAdminEditable(leave!)) {
        throwError("leave.Cannot_edit_leave", StatusCodes.BAD_REQUEST);
    }

    const guardId = leave!.userId;
    const guardUser = await User.findById(guardId).select("companyId").session(options?.session ?? null);
    if (!guardUser?.companyId) {
        throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    const zone = options?.attendanceZone ?? (await resolveGuardAttendanceZone(guardId));

    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(actor.userType)) {
        if (options?.companyId && String(guardUser.companyId) !== String(options.companyId)) {
            throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
        }
    } else if (actor.userType === UserType.SITE_SUPERVISOR) {
        await assertSiteCanAccessLeave(leave!, actor._id, String(guardUser.companyId), zone);
    } else {
        throwError("leave.Cannot_edit_leave", StatusCodes.FORBIDDEN);
    }

    const wasCompanyApproved = isLeaveFinalApproved(leave!);
    const wasSiteApproved = leave!.siteStatus === LeaveApprovalStatus.APPROVED;
    const leaveBeforeEdit = leave!.toObject() as leaveModelDoc;
    const leaveBeforeAttendanceRevert = {
        leaveDate: leave!.leaveDate.map((entry) => ({
            date: new Date(entry.date),
            durationType: entry.durationType,
        })),
        leaveType: leave!.leaveType,
        _id: leave!._id,
        userId: leave!.userId,
    } as leaveModelDoc;

    const result = await performLeaveCoreUpdate(leave!, guardId, payload, zone, {
        attachmentCount: options?.attachmentCount,
        hasAttachmentChanges: options?.hasAttachmentChanges,
        session: options?.session,
        // Site/company/supervisor may apply/edit without medical documents even when leave type requires them.
        enforceMedicalDocument: false,
        // Advance notice applies only when the employee applies. Eligible-after-join still applies.
        enforceApplicantTimingRules: false,
    });

    if (result.unchanged) {
        return { leave: result.leave, isReplacement: false };
    }

    let resetCompanyApproval = false;

    if (actor.userType === UserType.SITE_SUPERVISOR && wasSiteApproved) {
        leave!.companyStatus = LeaveApprovalStatus.PENDING;
        leave!.companyActionBy = null;
        leave!.companyActionAt = null;
        leave!.companyRejectionReason = null;
        leave!.approvedBy = null;
        leave!.approvedAt = null;
        leave!.rejectionReason = null;
        syncLegacyLeaveStatus(leave!);
        resetCompanyApproval = true;

        if (wasCompanyApproved) {
            await revertAttendanceForLeave(leaveBeforeAttendanceRevert);
        }

        await (leave! as any).save({ session: options?.session ?? null });
    } else if (
        [UserType.COMPANY, UserType.COMPANY_ROLE].includes(actor.userType) &&
        wasCompanyApproved
    ) {
        await revertAttendanceForLeave(leaveBeforeAttendanceRevert);
        await applyAttendanceForApprovedLeave(leave!);
        await markSalaryLeaveUpdateForLeave(
            guardId,
            String(guardUser.companyId),
            leave!,
            zone,
            options?.session
        );
    }

    await recordLeaveEditHistory({
        leaveId: leave!._id,
        actionBy: actor,
        before: leaveBeforeEdit,
        after: leave!,
        zone,
        resetCompanyApproval,
        session: options?.session,
    });

    return { leave: leave!, isReplacement: false };
};

export { cancelLeave as cancelLeaveByActor } from "./leaveCancelService";
