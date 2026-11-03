import moment from "moment-timezone";
import { ClientSession, Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Leave, leaveModelDoc } from "../models/leaveModel";
import { User } from "../models/userModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    LeaveApprovalStatus,
    LeaveCancelledByType,
    LeaveStatus,
    UserType,
} from "../utils/enum";
import { decrementTakenDays } from "./guardLeavePolicyService";
import {
    isLeaveFinalApproved,
    isLeaveCompanyPending,
    syncLegacyLeaveStatus,
} from "./leaveApprovalService";
import {
    isBeforeLeaveStartDate,
    isSalaryReleasedForLeaveDates,
    markSalaryLeaveUpdateForLeave,
    resolveGuardAttendanceZone,
} from "./leaveSalaryGuardService";
import { isLeaveWithinCancellationWindow } from "../utils/helper/leaveCancellationWindowHelper";
import { updateDailyAttendanceForLeave } from "../utils/helper/dailyAttendanceHelper";
import { LeaveDurationType } from "../utils/enum";
import { syncPendingScheduledTasksForGuardDates } from "../utils/helper/taskSkipReasonHelper";

const toObjectId = (id: string | Types.ObjectId) =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

export const revertAttendanceForLeave = async (leave: leaveModelDoc) => {
    for (const leaveDay of leave.leaveDate) {
        await updateDailyAttendanceForLeave(
            leave.userId,
            leave._id,
            leaveDay.date,
            leaveDay.date,
            false,
            leaveDay.durationType as LeaveDurationType,
            { hasLeaveApplied: false, leaveType: null }
        );
    }
};

export const cancelLeave = async (
    leaveId: string | Types.ObjectId,
    actor: { _id: string | Types.ObjectId; userType: UserType },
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

    if (leave!.isPolicyChanged) {
        throwError("leave.Cannot_cancel_leave_policy_changed", StatusCodes.BAD_REQUEST);
    }

    const guardId = leave!.userId;
    const zone = await resolveGuardAttendanceZone(guardId);
    const wasApproved = isLeaveFinalApproved(leave!);
    const wasPending = isLeaveCompanyPending(leave!);
    const shouldRestoreBalance = Boolean(leave!.leaveCode) && (wasApproved || wasPending);

    if (!isLeaveWithinCancellationWindow(leave!, zone)) {
        throwError("leave.Cannot_cancel_leave_outside_window", StatusCodes.BAD_REQUEST);
    }

    // Employee / Site Supervisor may cancel only their own leave.
    if (
        actor.userType === UserType.GUARD ||
        actor.userType === UserType.SITE_SUPERVISOR
    ) {
        if (String(guardId) !== String(actor._id)) {
            throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
        }
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(actor.userType)) {
        const guard = await User.findById(guardId).select("companyId").session(session ?? null);
        const companyId = guard?.companyId;
        if (!companyId) {
            throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
        }
        const salaryReleased = await isSalaryReleasedForLeaveDates(
            guardId,
            String(companyId),
            leave!,
            zone
        );
        if (salaryReleased) {
            throwError("leave.Cannot_cancel_salary_released", StatusCodes.BAD_REQUEST);
        }
    } else {
        throwError("leave.Cannot_cancel_leave", StatusCodes.FORBIDDEN);
    }

    leave!.isCancelled = true;
    leave!.cancelledBy = toObjectId(actor._id);
    leave!.cancelledAt = moment().utc().toDate();
    leave!.cancelReason = null;
    leave!.cancelledByType =
        actor.userType === UserType.GUARD
            ? LeaveCancelledByType.GUARD
            : actor.userType === UserType.SITE_SUPERVISOR
              ? LeaveCancelledByType.SITE_SUPERVISOR
              : LeaveCancelledByType.COMPANY;
    leave!.status = LeaveStatus.CANCELED;
    leave!.companyStatus = LeaveApprovalStatus.REJECTED;
    leave!.siteStatus = LeaveApprovalStatus.REJECTED;

    syncLegacyLeaveStatus(leave!);
    await leave!.save({ session });

    if (shouldRestoreBalance) {
        await decrementTakenDays(guardId, leave!.leaveCode!, leave!.totalDays, session);
    }

    if (wasApproved) {
        await revertAttendanceForLeave(leave!);

        const guard = await User.findById(guardId).select("companyId").session(session ?? null);
        if (guard?.companyId) {
            await markSalaryLeaveUpdateForLeave(
                guardId,
                String(guard.companyId),
                leave!,
                zone,
                session
            );
            await syncPendingScheduledTasksForGuardDates({
                guardUserId: guardId,
                companyUserId: String(guard.companyId),
                dates: (leave!.leaveDate || []).map((entry) => entry.date),
                timezone: zone,
            });
        }
    }

    return leave!;
};

export const isLeaveEditable = (leave: leaveModelDoc, zone: string): boolean => {
    if (leave.isCancelled) return false;
    if (leave.isPolicyChanged) return false;
    if (leave.companyStatus === LeaveApprovalStatus.REJECTED) return false;
    if (leave.status === LeaveStatus.REJECTED) return false;
    return isBeforeLeaveStartDate(leave, zone);
};

export const isLeaveDirectEditable = (leave: leaveModelDoc): boolean =>
    isLeaveCompanyPending(leave);

export { cancelLeave as cancelLeaveByActor };
