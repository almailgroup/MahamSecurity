import moment from "moment-timezone";
import mongoose, { ClientSession, Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Leave, leaveModelDoc } from "../models/leaveModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    LeaveApprovalStatus,
    LeaveDurationType,
    LeaveStatus,
    NotificationType,
    UserType,
} from "../utils/enum";
import {
    buildInitialApprovalState,
    isLeaveFinalApproved,
    resolveSnapshotLeaveFields,
} from "./leaveApprovalService";
import {
    isLeaveDirectEditable,
    isLeaveEditable,
} from "./leaveCancelService";
import {
    isSalaryReleasedForLeaveDates,
    resolveGuardAttendanceZone,
} from "./leaveSalaryGuardService";
import { decrementTakenDays, getActiveAssignment } from "./guardLeavePolicyService";
import { Guard } from "../models/guardModel";
import { getEarliestLeaveDate } from "./leavePolicyRulesService";
import { User } from "../models/userModel";
import { sendLeaveNotifications } from "../utils/helper/notificationHelper";
import { sendNotification } from "../controllers/notification/notificationController";
import { updateDailyAttendanceForLeave } from "../utils/helper/dailyAttendanceHelper";

export type EditLeavePayload = {
    companyLeaveTypeId?: string;
    leaveDate: Array<{ date: string | Date; durationType: number }>;
    reason?: string;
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

const notifyLeaveEditedReplacement = async (
    newLeave: leaveModelDoc,
    guardId: Types.ObjectId,
    senderId: Types.ObjectId
) => {
    const guard = await User.findById(guardId).select("companyId").lean();
    if (!guard?.companyId) return;

    await sendNotification({
        senderId,
        recipientId: guardId,
        leaveId: newLeave._id,
        notificationType: NotificationType.LEAVE_EDITED_REPLACEMENT,
    });

    await sendNotification({
        senderId,
        recipientId: guard.companyId,
        leaveId: newLeave._id,
        notificationType: NotificationType.LEAVE_EDITED_REPLACEMENT,
    });

    const guardUser = await User.findById(guardId);
    await sendLeaveNotifications({
        guard: guardUser,
        companyId: String(guard.companyId),
        leave: newLeave,
        createdByType: UserType.GUARD,
        senderId: String(senderId),
    });
};

export const editGuardLeave = async (
    leaveId: string | Types.ObjectId,
    guardId: string | Types.ObjectId,
    payload: EditLeavePayload,
    session?: ClientSession,
    options?: { attachmentCount?: number; attendanceZone?: string }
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

    const zone = await resolveGuardAttendanceZone(guardId);
    if (!isLeaveEditable(leave!, zone)) {
        throwError("leave.Cannot_edit_after_start_date", StatusCodes.BAD_REQUEST);
    }

    const guardUser = await User.findById(guardId).select("companyId").session(session ?? null);
    if (!guardUser?.companyId) {
        throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    const normalizedLeaveDate = payload.leaveDate.map((entry) => ({
        date: new Date(entry.date),
        durationType: entry.durationType,
    }));
    const totalDays = computeTotalDaysFromLeaveDates(normalizedLeaveDate);

    if (totalDays <= 0) {
        throwError("leave.No_valid_leave_days", StatusCodes.BAD_REQUEST);
    }

    const salaryReleased = await isSalaryReleasedForLeaveDates(
        guardId,
        String(guardUser.companyId),
        { ...leave!.toObject(), leaveDate: normalizedLeaveDate } as leaveModelDoc,
        zone
    );
    if (salaryReleased) {
        throwError("leave.Cannot_apply_leave_salary_already_released", StatusCodes.BAD_REQUEST);
    }

    const activeAssignment = await getActiveAssignment(guardId);
    let snapshotFields: Awaited<ReturnType<typeof resolveSnapshotLeaveFields>> | null = null;
    let resolvedLeaveType = leave!.leaveType;

    if (activeAssignment) {
        const typeId = payload.companyLeaveTypeId ?? leave!.companyLeaveTypeId;
        if (!typeId) {
            throwError("validation.companyLeaveTypeId_required", StatusCodes.BAD_REQUEST);
        }

        const guardProfile = await Guard.findOne({ user: toObjectId(guardId) })
            .select("joinDate")
            .session(session ?? null)
            .lean();

        snapshotFields = await resolveSnapshotLeaveFields(guardId, typeId, totalDays, {
            totalDays,
            earliestLeaveDate: getEarliestLeaveDate(normalizedLeaveDate, zone),
            attendanceZone: options?.attendanceZone ?? zone,
            joinDate: guardProfile?.joinDate,
            attachmentCount: options?.attachmentCount ?? 0,
        });
        resolvedLeaveType = snapshotFields.leaveType;
    }

    if (isLeaveDirectEditable(leave!)) {
        leave!.leaveType = resolvedLeaveType;
        leave!.leaveDate = normalizedLeaveDate;
        leave!.totalDays = totalDays;
        if (payload.reason !== undefined) leave!.reason = payload.reason;
        if (snapshotFields) {
            leave!.leaveCode = snapshotFields.leaveCode;
            leave!.companyLeaveTypeId = snapshotFields.companyLeaveTypeId;
            leave!.guardLeaveAssignmentId = snapshotFields.guardLeaveAssignmentId;
        }
        leave!.lastReminderSentAt = null;
        leave!.reminderCount = 0;
        await leave!.save({ session });

        const guard = await User.findById(guardId);
        await sendLeaveNotifications({
            guard,
            companyId: String(guardUser.companyId),
            leave: leave!,
            createdByType: UserType.GUARD,
            senderId: String(guardId),
        });

        return { leave: leave!, isReplacement: false };
    }

    if (isLeaveFinalApproved(leave!)) {
        const oldLeaveId = leave!._id;

        if (leave!.leaveCode) {
            await decrementTakenDays(guardId, leave!.leaveCode, leave!.totalDays, session);
        }

        for (const leaveDay of leave!.leaveDate) {
            await updateDailyAttendanceForLeave(
                guardId,
                oldLeaveId,
                leaveDay.date,
                leaveDay.date,
                false,
                leaveDay.durationType as LeaveDurationType,
                { hasLeaveApplied: false, leaveType: null }
            );
        }

        const approvalState = buildInitialApprovalState(UserType.GUARD, true, toObjectId(guardId));
        const [newLeave] = await Leave.create(
            [
                {
                    userId: toObjectId(guardId),
                    leaveType: resolvedLeaveType,
                    leaveDate: normalizedLeaveDate,
                    totalDays,
                    reason: payload.reason ?? leave!.reason,
                    status: approvalState.status,
                    siteStatus: approvalState.siteStatus,
                    companyStatus: approvalState.companyStatus,
                    appliedBy: toObjectId(guardId),
                    appliedByType: UserType.GUARD,
                    replacedLeaveId: oldLeaveId,
                    ...(snapshotFields ?? {}),
                },
            ],
            { session }
        );

        leave!.isCancelled = true;
        leave!.cancelledBy = toObjectId(guardId);
        leave!.cancelledAt = moment().utc().toDate();
        leave!.cancelReason = "Replaced by edited leave request";
        leave!.status = LeaveStatus.CANCELED;
        leave!.companyStatus = LeaveApprovalStatus.REJECTED;
        leave!.replacedByLeaveId = newLeave._id;
        await leave!.save({ session });

        await notifyLeaveEditedReplacement(newLeave, toObjectId(guardId), toObjectId(guardId));

        return { leave: newLeave, isReplacement: true, oldLeaveId };
    }

    throwError("leave.Cannot_edit_leave", StatusCodes.BAD_REQUEST);
};

export { cancelLeave as cancelLeaveByActor } from "./leaveCancelService";