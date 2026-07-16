import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { AttendanceApproval } from "../models/attendanceApprovalModel";
import { ManualEntryRequest } from "../models/manualEntryRequestModel";
import { Penalty } from "../models/penaltyModel";
import { throwError } from "../utils/handler/errorHandler";
import { AttendanceApprovalStatus, ManualEntryRequestStatus, PenaltyStatus } from "../utils/enum";
import { hasPendingLeaves } from "./guardLeavePolicyService";

export type GuardPendingCheckAction = "delete" | "deactivate";

const toObjectId = (id: string | Types.ObjectId): Types.ObjectId =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

const pendingRequestErrorKeys = {
    delete: {
        leave: "guard.Cannot_delete_guard_pending_leave",
        manualEntry: "guard.Cannot_delete_guard_pending_manual_entry",
        attendanceApproval: "guard.Cannot_delete_guard_pending_attendance_approval",
        penalty: "guard.Cannot_delete_guard_pending_penalty",
    },
    deactivate: {
        leave: "guard.Cannot_deactivate_guard_pending_leave",
        manualEntry: "guard.Cannot_deactivate_guard_pending_manual_entry",
        attendanceApproval: "guard.Cannot_deactivate_guard_pending_attendance_approval",
        penalty: "guard.Cannot_deactivate_guard_pending_penalty",
    },
} as const;

export const assertGuardHasNoPendingRequests = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId | { toString(): string },
    action: GuardPendingCheckAction = "delete"
): Promise<void> => {
    const guardObjectId = toObjectId(guardId);
    const companyObjectId = toObjectId(String(companyId));
    const errorKeys = pendingRequestErrorKeys[action];

    if (await hasPendingLeaves(guardObjectId)) {
        throwError(errorKeys.leave, StatusCodes.BAD_REQUEST);
    }

    const pendingManualEntry = await ManualEntryRequest.exists({
        guardId: guardObjectId,
        companyId: companyObjectId,
        status: ManualEntryRequestStatus.PENDING,
        isDeleted: 0,
    });
    if (pendingManualEntry) {
        throwError(errorKeys.manualEntry, StatusCodes.BAD_REQUEST);
    }

    const pendingAttendanceApproval = await AttendanceApproval.exists({
        guardId: guardObjectId,
        companyId: companyObjectId,
        isDeleted: 0,
        companyStatus: AttendanceApprovalStatus.PENDING,
    });
    if (pendingAttendanceApproval) {
        throwError(errorKeys.attendanceApproval, StatusCodes.BAD_REQUEST);
    }

    const pendingPenalty = await Penalty.exists({
        guardId: guardObjectId,
        companyId: companyObjectId,
        status: PenaltyStatus.PENDING,
    });
    if (pendingPenalty) {
        throwError(errorKeys.penalty, StatusCodes.BAD_REQUEST);
    }
};
