export enum UserType {
  ADMIN = 1,
  SUB_ADMIN = 2,
  COMPANY = 3,
  COMPANY_ROLE = 4,
  GUARD = 5,
  SITE_MANAGEMENT = 6,
  SITE_SUPERVISOR = 8,
}

export enum Days {
  SUNDAY = 0,
  MONDAY = 1,
  TUESDAY = 2,
  WEDNESDAY = 3,
  THURSDAY = 4,
  FRIDAY = 5,
  SATURDAY = 6,
}

export enum LeaveType {
  PAID = 1,
  UNPAID = 2,
  COMP_OFFS = 3,
  FLOATER = 4,
}

export enum LeaveStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3,
  CANCELED = 4,
}

export enum LeaveDurationType {
  FIRST_HALF = 1,
  SECOND_HALF = 2,
  FULL_DAY = 3,
}

export enum tokenVerificationType {
  FORGOT_PASSWORD = 1,
  VERIFY_OLD_CREDS = 2,
  VERIFY_NEW_CREDS = 3,
}

export enum DailyAttendanceStatus {
  PRESENT = 1,
  ABSENT = 2,
  LEAVE = 3,
  HOLIDAY = 4,
  CMP_NOT_AVAILABLE = 5,
  SCHEDULED = 6,
}

export enum DailyAttendanceType {
  AUTO = 1,
  MANUAL = 2,
}

export enum MessageType {
  TEXT = 1,
  IMAGE = 2,
  VIDEO = 3,
  AUDIO = 4,
  /** Mixed / more than one attachment in a single message */
  MULTIPLE = 5,
  LOCATION = 6,
  /** Group membership events (added / removed / left). Not user-sendable. */
  SYSTEM = 7,
  /** Support ticket / chat PDF attachment */
  PDF = 8,
  /** Support ticket / chat Word document (.doc / .docx) */
  DOCUMENT = 9,
}

/** Peer chat vs group chat (Inbox / Chat). */
export enum ConversationType {
  DIRECT = "direct",
  GROUP = "group",
}

/** Why a peer chat conversation was stopped. */
export enum ChatStopReason {
  GUARD_SITE_CHANGED = "GUARD_SITE_CHANGED",
  /** Site Supervisor removed from a Site Management assignment. */
  SITE_SUPERVISOR_UNASSIGNED = "SITE_SUPERVISOR_UNASSIGNED",
  /** Participant account deactivated. */
  USER_DEACTIVATED = "USER_DEACTIVATED",
  /** Participant account deleted. */
  USER_DELETED = "USER_DELETED",
}

/** Default minutes a sender may edit their own chat message. */
export const DEFAULT_CHAT_MESSAGE_EDIT_WINDOW_MINUTES = 15;

export enum SupportTicketStatus {
  CLOSE = 0,
  OPEN = 1,
  RESPONSE = 2,
}

export enum SupportTicketReviewStatus {
  PENDING_REVIEW = 0,
  APPROVED = 1,
  ESCALATED = 2,
}

export enum SupportTicketAssignType {
  ROLE = UserType.COMPANY_ROLE,
  /** Assign to a Site Supervisor user id (stored in assignToSiteSupervisorId). */
  SITE = UserType.SITE_SUPERVISOR,
  /** Assign to a Site Management user id (stored in assignToSiteManagementId). */
  SITE_MANAGER = UserType.SITE_MANAGEMENT,
  SUB_ADMIN = UserType.SUB_ADMIN,
}

export enum SupportTicketHistoryAction {
  TICKET_CREATED = "TICKET_CREATED",
  APPROVED = "APPROVED",
  ASSIGNED = "ASSIGNED",
  REASSIGNED = "REASSIGNED",
  ESCALATED = "ESCALATED",
  CLOSED = "CLOSED",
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
  SUPPORT_TICKET_CLOSE = 12,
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
  COMPLAIN_REMINDER = 41,
  TASK_REMINDER = 26,
  INCIDENT_REPORT_SITE_RESPONSE = 25,
  INCIDENT_REPORT_CREATED = 33,
  INCIDENT_REPORT_COMPANY_RESPONSE = 34,
  ATTENDANCE_APPROVAL_REQUEST = 23,
  ATTENDANCE_APPROVAL_GRANTED = 24,
  ATTENDANCE_APPROVAL_REJECTED = 42,
  MANUAL_ENTRY_REQUEST = 30,
  MANUAL_ENTRY_APPROVED = 31,
  MANUAL_ENTRY_REJECTED = 32,
  ACCOUNT_DELETE_REQUEST = 37,
  ACCOUNT_DELETE_APPROVED = 38,
  ACCOUNT_DELETE_REJECTED = 39,
  ACCOUNT_DELETE_ESCALATED = 69,
  LEAVE_ESCALATED = 70,
  ATTENDANCE_APPROVAL_ESCALATED = 71,
  /** Site supervisor: selfie missed deadline — needs supervisor review. */
  SELFIE_REMINDER_NEEDS_REVIEW = 72,
  /** Company: selfie case escalated (no SS or SS timed out). */
  SELFIE_REMINDER_ESCALATED = 73,
  /** Company cancelled an employee / site supervisor leave. */
  CANCEL_LEAVE = 74,
  LEAVE_PENDING_REMINDER = 35,
  COMPLAIN_ASSIGNED = 40,
  PENALTY_ISSUED = 36,
  PENALTY_APPROVED = 43,
  PENALTY_REJECTED = 44,
  TASK_APPROVED = 45,
  TASK_RESCHEDULED = 46,
  ANNOUNCEMENT_CREATED = 47,
  SEND_NOTIFICATION = 48,
  POLICY_CREATED = 49,
  DOCUMENT_EXPIRY_REMINDER = 50,
  DOCUMENT_EXPIRED_REMINDER = 51,
  INCIDENT_REPORT_ASSIGNED = 52,
  INCIDENT_REMINDER = 53,
  INCIDENT_AUTO_UNASSIGNED = 54,
  PEER_VERIFICATION_ASSIGNED = 55,
  PEER_VERIFICATION_VERIFIED = 56,
  PEER_VERIFICATION_FAILED = 57,
  SELFIE_REMINDER_WARNING = 58,
  /** Push only. Chat messages are not written to the notification collection. */
  CHAT_MESSAGE = 59,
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
}

export enum AttendanceApprovalStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3,
  ESCALATED = 4,
}

/** Action taken when a late check-in or early check-out approval is rejected. */
export enum AttendanceRejectionActionType {
  FULL_DAY_ABSENT = 1,
  HALF_DAY_LEAVE = 2,
  PENALTY_DEDUCTION = 3,
}

/** Manual entry day-level action (separate from attendance approval). */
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

/** Audit event types for shift / approval action history. */
export enum AttendanceShiftHistoryEventType {
  APPROVED = 1,
  SHIFT_REJECTED = 2,
  SHIFT_ACTION_UPDATED = 3,
  /** Company revoked a day-final rejection (penalty / half-day / absent). */
  ACTION_REVOKED = 4,
}

/** Source of the day-level Final action (approval reject vs selfie review). */
export enum DayFinalActionSource {
  APPROVAL_REJECTION = 1,
  SELFIE_REVIEW = 2,
}

/** Audit event types for selfie reminder review action history. */
export enum SelfieReminderHistoryEventType {
  APPROVED = 1,
  REJECTED = 2,
  ACTION_UPDATED = 3,
  SUPERSEDED = 4,
  /** Site supervisor review timed out or no SS — escalated to company. */
  ESCALATED = 5,
  /** Company revoked a day-final selfie rejection (half day / absent / penalty). */
  REVOKED = 6,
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
  RESCHEDULED = 5,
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

export enum RolePermissionType {
  ADMIN = 1,
  COMPANY = 2,
}

export enum ComplainStatus {
  PENDING = 0,
  IN_PROGRESS = 1,
  RESOLVED = 2,
  CLOSED = 3,
}

export enum ComplainReviewStatus {
  PENDING_REVIEW = 0,
  APPROVED = 1,
  ESCALATED = 2,
}

export enum ComplainType {
  GUARD = 1,
  /** Site Management complaints (legacy value was `SITE = 2`). */
  SITE_MANAGEMENT = 2,
  SITE_SUPERVISOR = 3,
}

/** Site Management or Site Supervisor complain (excludes employee/guard). */
export const isSiteSideComplainType = (complainType?: number | null): boolean =>
  complainType === ComplainType.SITE_MANAGEMENT ||
  complainType === ComplainType.SITE_SUPERVISOR;

/** Who a complaint is assigned to after company approval (stored on complain.assignType). */
export enum ComplainAssignType {
  ROLE = UserType.COMPANY_ROLE,
  /** Assign to a Site Supervisor user id (stored in assignToSiteSupervisorId). */
  SITE_SUPERVISOR = UserType.SITE_SUPERVISOR,
  /** Assign to a Site Management user id (stored in assignToSiteManagementId). */
  SITE_MANAGER = UserType.SITE_MANAGEMENT,
}

export enum ComplainPriority {
  LOW = 1,
  MEDIUM = 2,
  HIGH = 3,
  URGENT = 4,
}

export enum ComplainHistoryAction {
  COMPLAINT_CREATED = "COMPLAINT_CREATED",
  COMPLAINT_UPDATED = "COMPLAINT_UPDATED",
  COMPLAINT_DELETED = "COMPLAINT_DELETED",
  STATUS_CHANGED = "STATUS_CHANGED",
  /** Reply text and/or new reply attachments without a status change */
  REPLY_ADDED = "REPLY_ADDED",
  /** Reply and status updated in the same request */
  REPLY_AND_STATUS_CHANGED = "REPLY_AND_STATUS_CHANGED",
  APPROVED = "APPROVED",
  ASSIGNED = "ASSIGNED",
  REASSIGNED = "REASSIGNED",
  ESCALATED = "ESCALATED",
  CLOSED = "CLOSED",
  GUARD_DEACTIVATED = "GUARD_DEACTIVATED",
  AUTO_ESCALATED_TO_COMPANY = "AUTO_ESCALATED_TO_COMPANY",
}

export enum LeaveEditHistoryAction {
  LEAVE_EDITED = "LEAVE_EDITED",
}

export enum SalaryStatus {
  PENDING = 0,
  RELEASED = 1,
}

export enum CmsType {
  PRIVACY_POLICY = 1,
  TERMS_AND_CONDITIONS = 2,
  EULA = 3,
}

export enum SettingType {
  ADTTENDANCEDAY = 1,
}

export enum ApplyToOption {
  NEW = 0,
  ALL = 1,
}

export enum ProfileUpdateStatus {
  PENDING = 0,
  APPROVED = 1,
  REJECTED = 2,
  ESCALATED = 3,
}

export enum IsSiteTransfer {
  NO = 0,
  YES = 1,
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

export enum IncidentActionStatus {
  PENDING = "pending",
  UNDER_INVESTIGATION = "underInvestigation",
  CLOSE = "close",
}

export enum IncidentAssignmentAction {
  ASSIGNED = "ASSIGNED",
  REASSIGNED = "REASSIGNED",
}

/** Who a company assigns an incident to. Role uses company-role users; site management uses the site user. */
export enum IncidentAssignType {
  ROLE = UserType.COMPANY_ROLE,
  SITE_MANAGEMENT = UserType.SITE_MANAGEMENT,
}

export enum DeliveryOrigin {
  WALK_IN = 1,
  EXPECTED = 2,
}

export enum DeliveryStatus {
  WAITING_FOR_GUARD = 1,
  EXPECTED = 2,
  RECEIVED = 3,
  APPROVED = 4,
  COMPLETED = 5,
}

export enum DeliveryActivityAction {
  CREATED = 1,
  ACCEPTED = 2,
  REMINDED = 3,
  RECEIVED = 4,
  APPROVED = 5,
  COMPLETED = 6,
  ASSIGNED = 7,
}

export enum CompanyLeaveTypeStatus {
  INACTIVE = 0,
  ACTIVE = 1,
}

export enum CompanyLeavePaidType {
  UNPAID = 0,
  PAID = 1,
}

export enum CompanyLeaveYearType {
  CALENDAR = 1,
  FINANCIAL = 2,
  ANNIVERSARY = 3,
}

export function isCompanyLeaveYearType(value: unknown): value is CompanyLeaveYearType {
  const asNumber = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(asNumber)) {
    return false;
  }
  return (
    asNumber === CompanyLeaveYearType.CALENDAR ||
    asNumber === CompanyLeaveYearType.FINANCIAL ||
    asNumber === CompanyLeaveYearType.ANNIVERSARY
  );
}

/** Normalize to numeric CompanyLeaveYearType (coerces numeric strings such as query params). */
export function normalizeCompanyLeaveYearType(value: unknown): CompanyLeaveYearType | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  const asNumber = typeof value === "number" ? value : Number(value);
  return isCompanyLeaveYearType(asNumber) ? (asNumber as CompanyLeaveYearType) : undefined;
}

export enum LeavePolicyApplicableFor {
  GUARD = 1,
  SITE = 2,
  BOTH = 3,
}

export function normalizeLeavePolicyApplicableFor(value: unknown): LeavePolicyApplicableFor | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const asNumber = typeof value === "number" ? value : Number(value);
  return asNumber === LeavePolicyApplicableFor.GUARD ||
    asNumber === LeavePolicyApplicableFor.SITE ||
    asNumber === LeavePolicyApplicableFor.BOTH
    ? (asNumber as LeavePolicyApplicableFor)
    : undefined;
}

export enum LeaveApprovalStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3,
  ESCALATED = 4,
}

export enum LeaveCancelledByType {
  GUARD = 1,
  COMPANY = 2,
  SITE_SUPERVISOR = 3,
}

export enum GuardLeavePolicyTransitionStatus {
  PENDING = 1,
  CONFIRMED = 2,
  CANCELLED = 3,
}

export enum AccountDeleteRequestStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3,
  ESCALATED = 4,
}

export enum FeedbackRating {
  VERY_SAD       = 1, // 😢
  SAD            = 2, // 😟
  NEUTRAL        = 3, // 😐
  HAPPY          = 4, // 🙂
  VERY_HAPPY     = 5, // 😊
}

export enum FeedbackTopic {
  FEATURE    = 1,
  SUGGESTION = 2,
  BUG        = 3,
  OTHER      = 4,
}

export enum PenaltyStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3,
  REVOKED = 4,
}

/** Origin of a Penalty document (standard list vs selfie tab). */
export enum PenaltySource {
  MANUAL = 1,
  SELFIE_REMINDER = 2,
  INSPECTION = 3,
}

/** Decision for incomplete guard task penalty (salary-release / incomplete actions). */
export enum IncompleteTaskPenaltyDecision {
  APPLIED = 1,
  WAIVED = 2,
  REVOKED = 3,
}

export enum ExportFormat {
  EXCEL = 1,
  PDF = 2,
}
/** Mid-shift selfie reminder request lifecycle */
export enum SelfieReminderStatus {
  PENDING = 1,
  SENT = 2,
  RESPONDED = 3,
  MISSED = 4,
  WARNING = 5,
  REASON_SUBMITTED = 6,
  RESOLVED = 7,
}

export enum SelfieReminderSource {
  SCHEDULED = 1,
  MANUAL = 2,
}

export enum SelfieReminderActionStatus {
  PENDING = 1,
  RESOLVED = 2,
}

export enum SelfieReminderTargetType {
  GUARD = 1,
  GUARD_GROUP = 2,
  SITE = 3,
  SITES = 4,
}

export enum SelfieReminderReviewDecision {
  ACCEPTED = 1,
  REJECTED = 2,
}

export enum SelfieReminderReviewAction {
  ABSENT = 1,
  HALF_DAY = 2,
  PENALTY = 3,
}

export enum PeerVerificationStatus {
  PENDING = 0,
  VERIFIED = 1,
  FAILED = 2,
  CLOSED = 3,
}

export enum PeerVerificationFailureReason {
  DEADLINE = 1,
  OUTSIDE_SITE = 2,
  CHECKED_OUT = 3,
}

export enum AnnouncementListType {
  CREATED = "created",
  ASSIGNED = "assigned",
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

export enum GraceScopeType {
  COMPANY = "COMPANY",
  SITE = "SITE",
  GROUP = "GROUP",
  GUARD = "GUARD",
}
