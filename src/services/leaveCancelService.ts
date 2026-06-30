import moment from "moment-timezone";
import mongoose, { ClientSession, Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Leave, leaveModelDoc } from "../models/leaveModel";
import { User } from "../models/userModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    LeaveApprovalStatus,
    LeaveCancelledByType,
    LeaveStatus,
    NotificationType,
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
import { LeaveDurationType, LeaveType } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { sendNotificationToCompanyAndSupervisors } from "../utils/helper/notificationHelper";
import { Scheduling } from "../models/schedulingModel";

const toObjectId = (id: string | Types.ObjectId) =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

const revertAttendanceForLeave = async (leave: leaveModelDoc) => {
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

const notifyLeaveCancelled = async (
    leave: leaveModelDoc,
    cancelledBy: Types.ObjectId,
    guardId: Types.ObjectId
) => {
    const guard = await User.findById(guardId).select("_id companyId").lean();
    if (!guard?.companyId) return;

    await sendNotification({
        senderId: cancelledBy,
        recipientId: guardId,
        leaveId: leave._id,
        notificationType: NotificationType.LEAVE_CANCELLED,
    });

    const schedules = await Scheduling.find({
        guardId,
        isDeleted: 0,
        isCancel: 1,
    }).select("siteId fromDate toDate");

    const notifiedSiteIds = new Set<string>();
    for (const schedule of schedules) {
        const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
        const scheduleTo = moment(schedule.toDate).endOf("day").utc();
        for (const entry of leave.leaveDate ?? []) {
            const leaveDay = moment(entry.date).startOf("day").utc();
            if (leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) {
                const siteIdStr = String(schedule.siteId);
                if (!notifiedSiteIds.has(siteIdStr)) {
                    await sendNotification({
                        senderId: cancelledBy,
                        recipientId: schedule.siteId,
                        leaveId: leave._id,
                        notificationType: NotificationType.LEAVE_CANCELLED,
                    });
                    notifiedSiteIds.add(siteIdStr);
                }
            }
        }
    }

    await sendNotificationToCompanyAndSupervisors(
        String(guard.companyId),
        {
            senderId: cancelledBy,
            leaveId: leave._id,
            notificationType: NotificationType.LEAVE_CANCELLED,
        },
        "leave"
    );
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

    const guardId = leave!.userId;
    const zone = await resolveGuardAttendanceZone(guardId);
    const wasApproved = isLeaveFinalApproved(leave!);

    if (!isLeaveWithinCancellationWindow(leave!, zone)) {
        throwError("leave.Cannot_cancel_leave_outside_window", StatusCodes.BAD_REQUEST);
    }

    if (actor.userType === UserType.GUARD) {
        if (String(guardId) !== String(actor._id)) {
            throwError("leave.Leave_not_found", StatusCodes.NOT_FOUND);
        }
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(actor.userType)) {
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
            : LeaveCancelledByType.COMPANY;
    leave!.status = LeaveStatus.CANCELED;
    leave!.companyStatus = LeaveApprovalStatus.REJECTED;
    leave!.siteStatus = LeaveApprovalStatus.REJECTED;

    syncLegacyLeaveStatus(leave!);
    await leave!.save({ session });

    if (wasApproved && leave!.leaveCode) {
        await decrementTakenDays(guardId, leave!.leaveCode, leave!.totalDays, session);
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
        }
    }

    await notifyLeaveCancelled(leave!, toObjectId(actor._id), toObjectId(guardId));

    return leave!;
};

export const isLeaveEditable = (leave: leaveModelDoc, zone: string): boolean => {
    if (leave.isCancelled) return false;
    if (leave.companyStatus === LeaveApprovalStatus.REJECTED) return false;
    if (leave.status === LeaveStatus.REJECTED) return false;
    return isBeforeLeaveStartDate(leave, zone);
};

export const isLeaveDirectEditable = (leave: leaveModelDoc): boolean =>
    isLeaveCompanyPending(leave);

export { cancelLeave as cancelLeaveByActor };
