import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { AttendanceApproval } from "../models/attendanceApprovalModel";
import { ManualEntryRequest } from "../models/manualEntryRequestModel";
import { throwError } from "../utils/handler/errorHandler";
import { AttendanceApprovalStatus, ManualEntryRequestStatus } from "../utils/enum";
import { hasPendingLeaves } from "./guardLeavePolicyService";

const toObjectId = (id: string | Types.ObjectId): Types.ObjectId =>
    id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));

export const assertGuardHasNoPendingRequests = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId | { toString(): string }
): Promise<void> => {
    const guardObjectId = toObjectId(guardId);
    const companyObjectId = toObjectId(String(companyId));

    if (await hasPendingLeaves(guardObjectId)) {
        throwError("guard.Cannot_delete_guard_pending_leave", StatusCodes.BAD_REQUEST);
    }

    const pendingManualEntry = await ManualEntryRequest.exists({
        guardId: guardObjectId,
        companyId: companyObjectId,
        status: ManualEntryRequestStatus.PENDING,
        isDeleted: 0,
    });
    if (pendingManualEntry) {
        throwError("guard.Cannot_delete_guard_pending_manual_entry", StatusCodes.BAD_REQUEST);
    }

    const pendingAttendanceApproval = await AttendanceApproval.exists({
        guardId: guardObjectId,
        companyId: companyObjectId,
        isDeleted: 0,
        companyStatus: AttendanceApprovalStatus.PENDING,
    });
    if (pendingAttendanceApproval) {
        throwError("guard.Cannot_delete_guard_pending_attendance_approval", StatusCodes.BAD_REQUEST);
    }
};
