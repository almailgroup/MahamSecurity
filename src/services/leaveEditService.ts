import mongoose, { ClientSession, Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Leave, leaveModelDoc } from "../models/leaveModel";
import { throwError } from "../utils/handler/errorHandler";
import {
    LeaveApprovalStatus,
    LeaveDurationType,
    LeaveStatus,
} from "../utils/enum";
import { isLeaveCompanyPending, resolveSnapshotLeaveFields } from "./leaveApprovalService";
import { isLeaveEditable } from "./leaveCancelService";
import {
    isSalaryReleasedForLeaveDates,
    resolveGuardAttendanceZone,
} from "./leaveSalaryGuardService";
import { decrementTakenDays, getActiveAssignment, incrementTakenDays } from "./guardLeavePolicyService";
import { Guard } from "../models/guardModel";
import { getEarliestLeaveDate } from "./leavePolicyRulesService";
import { User } from "../models/userModel";
import { calendarDateKeyInZone } from "../utils/helper/attendanceDateHelper";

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

    if (!isLeaveCompanyPending(leave!)) {
        throwError("leave.Cannot_edit_leave", StatusCodes.BAD_REQUEST);
    }

    const zone = options?.attendanceZone ?? (await resolveGuardAttendanceZone(guardId));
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

    const sameLeaveData = isSameLeaveRequestData(leave!, payload, normalizedLeaveDate, zone);
    if (sameLeaveData && !options?.hasAttachmentChanges) {
        throwError("leave.Leave_request_data_unchanged", StatusCodes.BAD_REQUEST);
    }

    if (sameLeaveData && options?.hasAttachmentChanges) {
        return { leave: leave!, isReplacement: false };
    }

    const conflictingLeave = await findConflictingLeaveForEdit(
        guardId,
        normalizedLeaveDate.map((entry) => entry.date),
        leave!._id,
        session
    );
    if (conflictingLeave) {
        throwError("leave.Leave_already_applied_for_date_range", StatusCodes.CONFLICT);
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
    const previousLeaveCode = leave!.leaveCode;
    const previousTotalDays = leave!.totalDays;

    if (activeAssignment) {
        const typeId = payload.companyLeaveTypeId ?? leave!.companyLeaveTypeId;
        if (!typeId) {
            throwError("validation.companyLeaveTypeId_required", StatusCodes.BAD_REQUEST);
        }

        const guardProfile = await Guard.findOne({ user: toObjectId(guardId) })
            .select("joinDate")
            .session(session ?? null)
            .lean();

        if (previousLeaveCode) {
            await decrementTakenDays(guardId, previousLeaveCode, previousTotalDays, session);
        }

        try {
            snapshotFields = await resolveSnapshotLeaveFields(guardId, typeId, totalDays, {
                totalDays,
                earliestLeaveDate: getEarliestLeaveDate(normalizedLeaveDate, zone),
                attendanceZone: zone,
                joinDate: guardProfile?.joinDate,
                attachmentCount: options?.attachmentCount ?? 0,
            });
        } catch (error) {
            if (previousLeaveCode) {
                await incrementTakenDays(guardId, previousLeaveCode, previousTotalDays, session);
            }
            throw error;
        }
        resolvedLeaveType = snapshotFields.leaveType;
    }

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

    if (snapshotFields?.leaveCode) {
        await incrementTakenDays(guardId, snapshotFields.leaveCode, totalDays, session);
    }

    return { leave: leave!, isReplacement: false };
};

export { cancelLeave as cancelLeaveByActor } from "./leaveCancelService";