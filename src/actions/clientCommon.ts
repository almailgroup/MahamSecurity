"use client";

export enum UserType {
    ADMIN = 1,
    SUB_ADMIN = 2,
    COMPANY = 3,
    COMPANY_ROLE = 4,
    GUARD = 5,
    SITE_MANAGEMENT = 6,
    SITE_SUPERVISOR = 8,
}

export enum NotificationType {
    SOS_NOTIFICATION = 1,
    TASK_SCHEDULED = 2,
    TASK_STATUS_UPDATE = 3,
    LEAVE_APPLIED = 4,
    APPROVE_LEAVE = 5,
    REJECT_LEAVE = 6,
    SCHEDULING_CREATED = 7,
    COMPLAIN = 8,
    COMPLAIN_STATUS_UPDATE = 9,
    SUPPORT_TICKET_CREATED = 10,
    SUPPORT_TICKET_REPLY = 11,
    SUPPORT_TICKET_CLOSED = 12,
    LEAVE_APPLIED_ON_BEHALF = 13,
    COMPLAIN_ESCALATED = 14,
    SELFIE_REMINDER = 15,
    COMPLAIN_REPLY = 16,
    COMPLAIN_REPLY_AND_STATUS_UPDATE = 17,
    SOS_RESPONSE = 18,
    PROFILE_UPDATE_REQUESTED = 19,
    PROFILE_UPDATE_APPROVED = 20,
    PROFILE_UPDATE_REJECTED = 21,
    PROFILE_UPDATE_ESCALATED = 22,
    SUPPORT_TICKET_ASSIGNED = 27,
    SUPPORT_TICKET_ESCALATED = 28,
    SUPPORT_TICKET_REMINDER = 29,
    TASK_REMINDER = 26,
    INCIDENT_REPORT_CREATED = 33,
    INCIDENT_REPORT_SITE_RESPONSE = 25,
    INCIDENT_REPORT_COMPANY_RESPONSE = 34,
    ATTENDANCE_APPROVAL_REQUEST = 23,
    ATTENDANCE_APPROVAL_GRANTED = 24,
    ATTENDANCE_APPROVAL_REJECTED = 42,
    MANUAL_ENTRY_REQUEST = 30,
    MANUAL_ENTRY_APPROVED = 31,
    MANUAL_ENTRY_REJECTED = 32,
    LEAVE_PENDING_REMINDER = 35,
    COMPLAIN_REMINDER = 41,
    COMPLAIN_ASSIGNED = 40,
    PENALTY_ISSUED = 36,
    PENALTY_APPROVED = 43,
    PENALTY_REJECTED = 44,
    TASK_APPROVED = 45,
    TASK_RESCHEDULED = 46,
    /** Keep in sync with backend; 47 is legacy occupied in DB. */
    SEND_NOTIFICATION = 48,
    ACCOUNT_DELETE_REQUEST = 37,
    ACCOUNT_DELETE_APPROVED = 38,
    ACCOUNT_DELETE_REJECTED = 39,
    ACCOUNT_DELETE_ESCALATED = 69,
    LEAVE_ESCALATED = 70,
    ATTENDANCE_APPROVAL_ESCALATED = 71,
    PEER_VERIFICATION_ASSIGNED = 55,
    PEER_VERIFICATION_VERIFIED = 56,
    PEER_VERIFICATION_FAILED = 57,
    SELFIE_REMINDER_WARNING = 58,
    SELFIE_REMINDER_NEEDS_REVIEW = 72,
    SELFIE_REMINDER_ESCALATED = 73,
    /** Company cancelled an employee / site supervisor leave. */
    CANCEL_LEAVE = 74,
    PENALTY_REVOKED = 60,
    DELIVERY_SUBMITTED = 61,
    DELIVERY_EXPECTED = 62,
    DELIVERY_ACCEPTED = 63,
    DELIVERY_REMINDER = 64,
    DELIVERY_RECEIVED = 65,
    DELIVERY_APPROVED = 66,
    DELIVERY_COMPLETED = 67,
    DELIVERY_ASSIGNED = 68,
}

export enum AttendanceApprovalType {
    LATE_CHECK_IN = 1,
    EARLY_CHECK_OUT = 2,
    /** Display-only for unified shift history (not stored on approvals). */
    MISSED_SELFIE = 3,
}

export enum AttendanceApprovalStatus {
    PENDING = 1,
    APPROVED = 2,
    REJECTED = 3,
    ESCALATED = 4,
}

export enum DailyAttendanceStatus {
    PRESENT = 1,
    ABSENT = 2,
    LEAVE = 3,
    HOLIDAY = 4,
    CMP_NOT_AVAILABLE = 5,
    SCHEDULED = 6,
}

export enum LeaveStatus {
    PENDING = 1,
    APPROVED = 2,
    REJECTED = 3,
    CANCELLED = 4,
}

export enum AttendanceRejectionActionType {
    FULL_DAY_ABSENT = 1,
    HALF_DAY_LEAVE = 2,
    PENALTY_DEDUCTION = 3,
}

export enum ManualEntryActionType {
    PENALTY_DEDUCTION = 1,
    HALF_DAY = 2,
    ABSENT = 3,
    DELETE_ATTENDANCE = 4,
    EDIT_ATTENDANCE = 5,
}

export enum ManualEntryRequestStatus {
    PENDING = 1,
    APPLIED = 2,
    REJECTED = 3,
    CANCELLED = 4,
    SUPERSEDED = 5,
    REVOKED = 6,
}

export enum ManualEntrySource {
    SITE_REQUEST = 1,
    COMPANY_DIRECT = 2,
}

export const resolveNotificationType = (value: unknown): number | undefined => {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    const asNumber = Number(value);
    return Number.isNaN(asNumber) ? undefined : asNumber;
};

export enum WebUserType {
    ADMIN_USER = "admin",
    COMPANY_USER = "company",
    SITE_USER = "site",
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const storageKeyName = (key: string) => {
    switch (key) {
        case WebUserType.ADMIN_USER:
            return "security-admin-saas-storage";
            break;
        case WebUserType.COMPANY_USER:
            return "security-cmp-saas-storage";
            break;
        case WebUserType.SITE_USER:
            return "security-site-saas-storage";
            break;
        default:
            return "storage";
            break;
    }
};

export const cookieKeyName = (key: string) => {
    switch (key) {
        case WebUserType.ADMIN_USER:
            return "security-admin";
            break;
        case WebUserType.COMPANY_USER:
            return "security-cmp";
            break;
        case WebUserType.SITE_USER:
            return "security-site";
            break;
        default:
            return "security";
            break;
    }
};

export const forgetPawdCookieKeyName = (key: string) => {
    switch (key) {
        case WebUserType.ADMIN_USER:
            return "forgot-data-admin";
            break;
        case WebUserType.COMPANY_USER:
            return "forgot-data-cmp";
            break;
        case WebUserType.SITE_USER:
            return "forgot-data-site";
            break;
    default:
            return "forgot-data";
            break;
    }
};

export enum ProfileUpdateStatus {
    PENDING = 0,
    APPROVED = 1,
    REJECTED = 2,
    ESCALATED = 3,
}

export enum TaskType {
  DAILY = 1,
  WEEKLY = 2,
  ONE_TIME = 3
}

export enum TaskStatus {
  PENDING = 1,
  IN_PROGRESS = 2,
  COMPLETED = 3,
  CANCELED = 4,
  RESCHEDULED = 5
}

/** Why a scheduled guard-task day was stored without expecting work. Empty = working day. */
export enum TaskSkipReason {
  LEAVE = 1,
  HOLIDAY = 2,
  WEEK_OFF = 3,
}

export enum TaskActiveStatus {
  ACTIVE = 1,
  INACTIVE = 2,
}

export enum TaskPriority {
  LOW = 1,
  MEDIUM = 2,
  HIGH = 3,
  URGENT = 4,
}

export enum TaskApprovedStatus {
  PENDING = 0,
  APPROVED = 1,
}

/** Incomplete-task penalty decision stored on ScheduledTask (not Penalty module). */
export enum IncompleteTaskPenaltyDecision {
  APPLIED = 1,
  WAIVED = 2,
  REVOKED = 3,
}

/** The `type` field for the guard task update API.
 *  STATUS_UPDATE  → only change the task status
 *  NOTE_UPDATE    → add a note and/or attach documents
 *  STATUS_AND_NOTE_UPDATE → update both atomically
 */
export enum GuardTaskUpdateType {
  STATUS_UPDATE = 1,
  NOTE_UPDATE = 2,
  STATUS_AND_NOTE_UPDATE = 3,
}

export enum PenaltyStatus {
    PENDING = 1,
    APPROVED = 2,
    REJECTED = 3,
    REVOKED = 4,
}

export enum ExportFormat {
  EXCEL = 1,
  PDF = 2,
}

export enum AssetCategory {
  UNIFORM = 1,
  EQUIPMENT = 2,
  DEVICE = 3,
  VEHICLE = 4,
  OTHER = 5,
}

export enum AssetCondition {
  GOOD = 1,
  FAIR = 2,
  DAMAGED = 3,
  LOST = 4,
}

export enum AssetStatus {
  AVAILABLE = 1,
  WITH_SITE = 3,
  WITH_GUARD = 4,
}

export enum AssetAssignmentLevel {
  COMPANY_TO_SITE = 1,
  SITE_TO_GUARD = 2,
}

export enum AssetAssignmentBatchStatus {
  PENDING_HANDOVER = 1,
  ACTIVE = 2,
  PARTIALLY_RETURNED = 3,
  RETURNED = 4,
  CANCELLED = 5,
}

export enum AssetAssignmentLineStatus {
  PENDING_HANDOVER = 1,
  ACTIVE = 2,
  RETURNED = 3,
  CANCELLED = 4,
}

export enum AssetAssignmentAction {
  CREATED = "CREATED",
  UPDATED = "UPDATED",
  DEACTIVATED = "DEACTIVATED",
  ACTIVATED = "ACTIVATED",
  DELETED = "DELETED",
  ASSIGN = "ASSIGN",
  HANDOVER = "HANDOVER",
  RETURN = "RETURN",
  CANCEL = "CANCEL",
  REASSIGN = "REASSIGN",
}
