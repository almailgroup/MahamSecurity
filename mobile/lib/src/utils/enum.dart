import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/resources/colors.dart';

enum LeaveOptions {
  firstHalf(1, 'First Half'),
  secondHalf(2, 'Second Half'),
  fullDay(3, 'Full Day');

  final int value;
  final String title;

  const LeaveOptions(this.value, this.title);

  String getLocalizedValue() {
    switch (this) {
      case LeaveOptions.firstHalf:
        return AppLocalizations.current.firstHalf;
      case LeaveOptions.secondHalf:
        return AppLocalizations.current.secondHalf;
      case LeaveOptions.fullDay:
        return AppLocalizations.current.fullDay;
    }
  }
}

enum LeaveType {
  fullDay(0),
  custom(1);

  final int value;

  const LeaveType(this.value);

  String getLocalizedValue() {
    switch (this) {
      case LeaveType.fullDay:
        return AppLocalizations.current.fullDay;
      case LeaveType.custom:
        return AppLocalizations.current.custom;
    }
  }
}

enum UserType {
  admin(1, 'Admin'),
  subAdmin(2, 'Sub Admin'),
  company(3, 'Company Management'),
  companyRole(4, 'Company Role'),
  guard(5, 'Security Guard'),
  siteManagement(6, 'Site Management'),
  siteSupervisor(8, 'Site Supervisor');

  final int value;
  final String name;

  const UserType(this.value, this.name);

  String getLocalizedValue() {
    switch (this) {
      case UserType.admin:
        return AppLocalizations.current.admin;
      case UserType.subAdmin:
        return AppLocalizations.current.subAdmin;
      case UserType.company:
        return AppLocalizations.current.companyManagement;
      case UserType.companyRole:
        return AppLocalizations.current.companyRole;
      case UserType.guard:
        return AppLocalizations.current.securityEmployee;
      case UserType.siteManagement:
        return AppLocalizations.current.sitesManagement;
      case UserType.siteSupervisor:
        return AppLocalizations.current.siteSupervisor;
    }
  }

  static bool allowsMobileAppLogin(dynamic userType) {
    final parsed = switch (userType) {
      int value => value,
      num value => value.toInt(),
      String value => int.tryParse(value),
      _ => null,
    };
    if (parsed == null) return false;
    return {
      UserType.company.value,
      UserType.companyRole.value,
      UserType.guard.value,
      UserType.siteSupervisor.value,
    }.contains(parsed);
  }

  static int? parseUserType(dynamic userType) {
    return switch (userType) {
      int value => value,
      num value => value.toInt(),
      String value => int.tryParse(value),
      _ => null,
    };
  }

  static UserType? fromValue(int? value) {
    if (value == null) return null;
    return UserType.values.firstWhereOrNull((element) => element.value == value);
  }

  /// Company and supervisor can filter lists by site; site role sees employee filters only.
  bool get showsSiteFilterInLists => this == UserType.company || this == UserType.companyRole;

  /// Company, supervisor, and site can filter tasks by site vs employee assignee.
  bool get showsTaskAssigneeTypeFilter =>
      this == UserType.company || this == UserType.companyRole || this == UserType.siteSupervisor;

  /// Company and company role see site management, site supervisor, and employee incident tabs.
  /// Site supervisor sees site supervisor and employee tabs only.
  bool get showsIncidentReportTypeTabs =>
      this == UserType.company || this == UserType.companyRole || this == UserType.siteSupervisor;

  /// Company, supervisor, and site see site, site supervisor, and employee tabs in complaints.
  bool get showsComplaintTypeTabs =>
      this == UserType.company || this == UserType.companyRole || this == UserType.siteSupervisor;

  /// Site role cannot access company selfie-reminder settings APIs.
  bool get showsSelfieReminderSettings => this != UserType.siteSupervisor;

  /// Applies leave for an employee or site supervisor. The request sends assigneeId.
  bool get appliesLeaveOnBehalfOfEmployee =>
      this == UserType.company || this == UserType.companyRole || this == UserType.siteSupervisor;
}

enum NotificationType {
  sosNotification(1, 'SOS Notification'),
  taskSchedule(2, 'Task Scheduled'),
  taskStatusUpdate(3, 'Task Status Update'),
  leaveApplied(4, 'Leave Applied'),
  approveLeave(5, 'Approve Leave'),
  rejectLeave(6, 'Reject Leave'),
  schedulingCreated(7, 'Scheduling Created'),
  complain(8, 'Complaint Added'),
  complainStatusUpdate(9, 'Complaint Status Update'),
  createSupportTicket(10, 'Support Ticket'),
  supportTicketChat(11, 'Support Ticket Chat'),
  supportTicketClose(12, 'Support Ticket Close'),
  leaveAppliedOnBehalf(13, 'Leave Applied On Behalf'),
  complainEscalated(14, 'Complaint Escalated'),
  attendanceAlert(15, 'Attendance Alert'),
  complainReply(16, 'Complaint Reply'),
  complainReplyAndStatusUpdate(17, 'Complaint Reply And Status Update'),
  sosRespond(18, 'SOS Respond'),
  profileUpdateRequested(19, 'Profile Update Requested'),
  profileUpdateApproved(20, 'Profile Update Approved'),
  profileUpdateRejected(21, 'Profile Update Rejected'),
  profileUpdateEscalated(22, 'Profile Update Escalated'),
  attendanceApprovalRequest(23, 'Attendance Approval Request'),
  attendanceApprovalGranted(24, 'Attendance Approval Granted'),
  incidentReportSiteResponse(25, 'Incident Report Site Response'),
  taskReminder(26, 'Task Reminder'),
  supportTicketAssigned(27, 'Support Ticket Assigned'),
  supportTicketEscalated(28, 'Support Ticket Escalated'),
  supportTicketReminder(29, 'Support Ticket Reminder'),
  manualEntryRequest(30, 'Manual Entry Request'),
  manualEntryApproved(31, 'Manual Entry Approved'),
  manualEntryRejected(32, 'Manual Entry Rejected'),
  incidentReportCreated(33, 'Incident Report Created'),
  incidentReportCompanyResponse(34, 'Incident Report Company Response'),
  leavePendingReminder(35, 'Leave Pending Reminder'),
  leaveEscalated(70, 'Leave Request Escalated'),
  penaltyIssued(36, 'Penalty Issued'),
  penaltyRevoked(60, 'Penalty Request Revoked'),
  accountDeleteRequest(37, 'Account Delete Request'),
  accountDeleteApproved(38, 'Account Delete Approved'),
  accountDeleteRejected(39, 'Account Delete Rejected'),
  accountDeleteEscalated(69, 'Account Deletion Request Escalated'),
  complainAssigned(40, 'Complain Assigned'),
  complainReminder(41, 'Complain Reminder'),
  attendanceApprovalRejected(42, 'Attendance Approval Rejected'),
  attendanceApprovalEscalated(71, 'Attendance Approval Escalated'),
  penaltyApproved(43, 'Penalty Approved'),
  penaltyRejected(44, 'Penalty Rejected'),
  taskApproved(45, 'Task Approved'),
  taskRescheduled(46, 'Task Rescheduled'),
  announcementCreated(47, 'Announcement Created'),
  sendNotification(48, 'Send Notification'),
  policyPosted(49, 'Policy Posted'),
  documentExpiryReminder(50, 'Document Expiry Reminder'),
  documentExpiredReminder(51, 'Document Expired Reminder'),
  incidentReportAssigned(52, 'Incident Report Assigned'),
  incidentReminder(53, 'Incident Reminder'),
  incidentAutoUnassigned(54, 'Incident Auto Unassigned'),
  peerVerificationAssigned(55, 'Peer Verification Assigned'),
  peerVerificationVerified(56, 'Peer Verification Completed'),
  peerVerificationFailed(57, 'Peer Verification Failed'),
  selfieReminder(15, 'Selfie Reminder'),
  selfieReminderWarning(58, 'Selfie Reminder Warning'),
  selfieReminderNeedsReview(72, 'Selfie Reminder Needs Review'),
  selfieReminderEscalated(73, 'Selfie Reminder Escalated'),
  cancelLeave(74, 'Leave Cancelled'),
  chatMessage(59, 'Chat Message'),
  deliverySubmitted(61, 'Delivery received'),
  deliveryExpected(62, 'Expected delivery'),
  deliveryAccepted(63, 'Delivery accepted'),
  deliveryReminder(64, 'Delivery reminder'),
  deliveryReceived(65, 'Delivery received'),
  deliveryApproved(66, 'Delivery approved'),
  deliveryCompleted(67, 'Delivery completed'),
  deliveryAssigned(68, 'Delivery assigned'),
  localDownload(100, 'Local Download');

  final int value;
  final String title;

  const NotificationType(this.value, this.title);

  String getLocalizedValue() {
    switch (this) {
      case NotificationType.sosNotification:
        return AppLocalizations.current.sosNotification;
      case NotificationType.taskSchedule:
        return AppLocalizations.current.taskScheduled;
      case NotificationType.taskStatusUpdate:
        return AppLocalizations.current.taskStatusUpdate;
      case NotificationType.leaveApplied:
        return AppLocalizations.current.leaveApplied;
      case NotificationType.approveLeave:
        return AppLocalizations.current.approveLeave;
      case NotificationType.rejectLeave:
        return AppLocalizations.current.rejectLeave;
      case NotificationType.schedulingCreated:
        return AppLocalizations.current.schedulingCreated;
      case NotificationType.complain:
        return AppLocalizations.current.complaintAdded;
      case NotificationType.createSupportTicket:
        return AppLocalizations.current.supportTicket;
      case NotificationType.supportTicketChat:
        return AppLocalizations.current.supportTicketChat;
      case NotificationType.supportTicketClose:
        return AppLocalizations.current.supportTicketClose;
      case NotificationType.leaveAppliedOnBehalf:
        return AppLocalizations.current.leaveAppliedOnBehalf;
      case NotificationType.complainStatusUpdate:
        return AppLocalizations.current.complainStatusUpdate;
      case NotificationType.attendanceAlert:
        return AppLocalizations.current.attendanceAlert;
      case NotificationType.complainReply:
        return AppLocalizations.current.complainReply;
      case NotificationType.complainReplyAndStatusUpdate:
        return AppLocalizations.current.complaintReplyAndStatusUpdate;
      case NotificationType.complainEscalated:
        return AppLocalizations.current.complainEscalated;
      case NotificationType.sosRespond:
        return AppLocalizations.current.sosRespondTitle;
      case NotificationType.profileUpdateRequested:
        return AppLocalizations.current.profileUpdateRequested;
      case NotificationType.profileUpdateApproved:
        return AppLocalizations.current.profileUpdateApproved;
      case NotificationType.profileUpdateRejected:
        return AppLocalizations.current.profileUpdateRejected;
      case NotificationType.profileUpdateEscalated:
        return AppLocalizations.current.profileUpdateEscalated;
      case NotificationType.attendanceApprovalRequest:
        return AppLocalizations.current.attendanceApprovalRequest;
      case NotificationType.attendanceApprovalGranted:
        return AppLocalizations.current.attendanceApprovalGranted;
      case NotificationType.incidentReportSiteResponse:
        return AppLocalizations.current.incidentReportSiteResponse;
      case NotificationType.taskReminder:
        return AppLocalizations.current.taskReminder;
      case NotificationType.supportTicketAssigned:
        return AppLocalizations.current.supportTicketAssigned;
      case NotificationType.supportTicketEscalated:
        return AppLocalizations.current.supportTicketEscalated;
      case NotificationType.supportTicketReminder:
        return AppLocalizations.current.supportTicketReminderLabel;
      case NotificationType.manualEntryRequest:
        return AppLocalizations.current.manualEntryRequest;
      case NotificationType.manualEntryApproved:
        return AppLocalizations.current.manualEntryApproved;
      case NotificationType.manualEntryRejected:
        return AppLocalizations.current.manualEntryRejected;
      case NotificationType.incidentReportCreated:
        return AppLocalizations.current.incidentReportCreated;
      case NotificationType.incidentReportCompanyResponse:
        return AppLocalizations.current.incidentReportCompanyResponse;
      case NotificationType.leavePendingReminder:
        return AppLocalizations.current.leavePendingReminder;
      case NotificationType.leaveEscalated:
        return AppLocalizations.current.leaveRequestEscalated;
      case NotificationType.penaltyIssued:
        return AppLocalizations.current.penaltyIssued;
      case NotificationType.penaltyRevoked:
        return AppLocalizations.current.penaltyRequestRevoked;

      case NotificationType.accountDeleteRequest:
        return AppLocalizations.current.accountDeleteRequest;
      case NotificationType.accountDeleteApproved:
        return AppLocalizations.current.accountDeleteApproved;
      case NotificationType.accountDeleteRejected:
        return AppLocalizations.current.accountDeleteRejected;
      case NotificationType.accountDeleteEscalated:
        return AppLocalizations.current.accountDeleteRequestEscalated;
      case NotificationType.complainAssigned:
        return AppLocalizations.current.complainAssigned;
      case NotificationType.complainReminder:
        return AppLocalizations.current.complainReminder;
      case NotificationType.attendanceApprovalRejected:
        return AppLocalizations.current.attendanceApprovalRejected;
      case NotificationType.attendanceApprovalEscalated:
        return AppLocalizations.current.attendanceApprovalEscalated;
      case NotificationType.penaltyApproved:
      case NotificationType.penaltyRejected:
        return AppLocalizations.current.penalties;
      case NotificationType.taskApproved:
        return AppLocalizations.current.taskDetails;
      case NotificationType.taskRescheduled:
        return AppLocalizations.current.taskDetails;
      case NotificationType.announcementCreated:
        return AppLocalizations.current.newAnnouncement;
      case NotificationType.sendNotification:
        return AppLocalizations.current.sendNotification;
      case NotificationType.policyPosted:
        return AppLocalizations.current.policy;
      case NotificationType.documentExpiryReminder:
        return AppLocalizations.current.documentExpiryReminder;
      case NotificationType.documentExpiredReminder:
        return AppLocalizations.current.documentExpiredReminder;
      case NotificationType.incidentReportAssigned:
        return AppLocalizations.current.incidentReportAssigned;
      case NotificationType.incidentReminder:
        return AppLocalizations.current.incidentReminder;
      case NotificationType.incidentAutoUnassigned:
        return AppLocalizations.current.incidentAutoUnassigned;
      case NotificationType.peerVerificationAssigned:
        return AppLocalizations.current.peerVerificationAssigned;
      case NotificationType.peerVerificationVerified:
        return AppLocalizations.current.peerVerificationVerified;
      case NotificationType.peerVerificationFailed:
        return AppLocalizations.current.peerVerificationFailed;
      case NotificationType.selfieReminder:
        return AppLocalizations.current.selfieReminderNotification;
      case NotificationType.selfieReminderWarning:
        return AppLocalizations.current.selfieReminderWarningNotification;
      case NotificationType.selfieReminderNeedsReview:
        return AppLocalizations.current.selfieReminderNeedsReviewNotification;
      case NotificationType.selfieReminderEscalated:
        return AppLocalizations.current.selfieReminderEscalatedNotification;
      case NotificationType.cancelLeave:
        return AppLocalizations.current.leaveCancelled;
      case NotificationType.deliverySubmitted:
        return AppLocalizations.current.deliveryNotificationSubmitted;
      case NotificationType.deliveryExpected:
        return AppLocalizations.current.deliveryNotificationExpected;
      case NotificationType.deliveryAccepted:
        return AppLocalizations.current.deliveryNotificationAccepted;
      case NotificationType.deliveryReminder:
        return AppLocalizations.current.deliveryNotificationReminder;
      case NotificationType.deliveryReceived:
        return AppLocalizations.current.deliveryNotificationReceived;
      case NotificationType.deliveryApproved:
        return AppLocalizations.current.deliveryNotificationApproved;
      case NotificationType.deliveryCompleted:
        return AppLocalizations.current.deliveryNotificationClosed;
      case NotificationType.deliveryAssigned:
        return AppLocalizations.current.deliveryNotificationAssigned;
      case NotificationType.chatMessage:
        return AppLocalizations.current.chat;
      case NotificationType.localDownload:
        return AppLocalizations.current.localDownload;
    }
  }
}

extension NotificationTypeExtension on NotificationType {
  static NotificationType? fromValue(int? value) {
    try {
      return NotificationType.values.firstWhere((e) => e.value == value);
    } catch (_) {
      return null;
    }
  }
}

/// Drawer pending badges use the same notification types the web sidebar refreshes.
bool notificationRefreshesPendingCounts(int? value) {
  switch (NotificationTypeExtension.fromValue(value)) {
    case NotificationType.taskSchedule:
    case NotificationType.taskStatusUpdate:
    case NotificationType.leaveApplied:
    case NotificationType.approveLeave:
    case NotificationType.rejectLeave:
    case NotificationType.cancelLeave:
    case NotificationType.complain:
    case NotificationType.complainStatusUpdate:
    case NotificationType.createSupportTicket:
    case NotificationType.supportTicketChat:
    case NotificationType.supportTicketClose:
    case NotificationType.leaveAppliedOnBehalf:
    case NotificationType.complainEscalated:
    case NotificationType.complainReply:
    case NotificationType.complainReplyAndStatusUpdate:
    case NotificationType.profileUpdateRequested:
    case NotificationType.profileUpdateApproved:
    case NotificationType.profileUpdateRejected:
    case NotificationType.profileUpdateEscalated:
    case NotificationType.attendanceApprovalRequest:
    case NotificationType.attendanceApprovalGranted:
    case NotificationType.incidentReportSiteResponse:
    case NotificationType.supportTicketAssigned:
    case NotificationType.supportTicketEscalated:
    case NotificationType.supportTicketReminder:
    case NotificationType.manualEntryRequest:
    case NotificationType.manualEntryApproved:
    case NotificationType.manualEntryRejected:
    case NotificationType.incidentReportCreated:
    case NotificationType.incidentReportCompanyResponse:
    case NotificationType.leavePendingReminder:
    case NotificationType.leaveEscalated:
    case NotificationType.penaltyIssued:
    case NotificationType.penaltyRevoked:
    case NotificationType.accountDeleteRequest:
    case NotificationType.accountDeleteApproved:
    case NotificationType.accountDeleteRejected:
    case NotificationType.accountDeleteEscalated:
    case NotificationType.complainAssigned:
    case NotificationType.complainReminder:
    case NotificationType.attendanceApprovalRejected:
    case NotificationType.attendanceApprovalEscalated:
    case NotificationType.penaltyApproved:
    case NotificationType.penaltyRejected:
    case NotificationType.taskApproved:
    case NotificationType.taskRescheduled:
    case NotificationType.attendanceAlert:
    case NotificationType.selfieReminderWarning:
    case NotificationType.selfieReminderNeedsReview:
    case NotificationType.selfieReminderEscalated:
      return true;
    case NotificationType.selfieReminder:
      return false;
    case NotificationType.sosNotification:
    case NotificationType.schedulingCreated:
    case NotificationType.sosRespond:
    case NotificationType.taskReminder:
    case NotificationType.announcementCreated:
    case NotificationType.sendNotification:
    case NotificationType.policyPosted:
    case NotificationType.documentExpiryReminder:
    case NotificationType.documentExpiredReminder:
    case NotificationType.incidentReportAssigned:
    case NotificationType.incidentReminder:
    case NotificationType.incidentAutoUnassigned:
      return false;
    case NotificationType.peerVerificationAssigned:
    case NotificationType.peerVerificationVerified:
    case NotificationType.peerVerificationFailed:
      return true;
    case NotificationType.chatMessage:
      return false;
    case NotificationType.deliverySubmitted:
    case NotificationType.deliveryExpected:
    case NotificationType.deliveryAccepted:
    case NotificationType.deliveryReminder:
    case NotificationType.deliveryReceived:
    case NotificationType.deliveryApproved:
    case NotificationType.deliveryCompleted:
    case NotificationType.deliveryAssigned:
    case NotificationType.localDownload:
    case null:
      return false;
  }
}

enum AssetAssignmentStatus {
  available(1),
  withSite(3),
  withEmployee(4);

  final int value;

  const AssetAssignmentStatus(this.value);

  static AssetAssignmentStatus? fromValue(int? value) {
    return AssetAssignmentStatus.values.firstWhereOrNull((element) => element.value == value);
  }

  String getLocalizedValue() {
    switch (this) {
      case AssetAssignmentStatus.available:
        return AppLocalizations.current.assetStatusAvailable;
      case AssetAssignmentStatus.withSite:
        return AppLocalizations.current.assetStatusWithSite;
      case AssetAssignmentStatus.withEmployee:
        return AppLocalizations.current.assetStatusWithEmployee;
    }
  }
}

enum AssetCondition {
  good(1),
  fair(2),
  damaged(3),
  lost(4);

  final int value;

  const AssetCondition(this.value);

  static AssetCondition? fromValue(int? value) {
    return AssetCondition.values.firstWhereOrNull((element) => element.value == value);
  }

  String getLocalizedValue() {
    switch (this) {
      case AssetCondition.good:
        return AppLocalizations.current.assetConditionGood;
      case AssetCondition.fair:
        return AppLocalizations.current.assetConditionFair;
      case AssetCondition.damaged:
        return AppLocalizations.current.assetConditionDamaged;
      case AssetCondition.lost:
        return AppLocalizations.current.assetConditionLost;
    }
  }
}

enum AssetAssignmentLevel {
  companyToSite(1),
  siteToGuard(2);

  final int value;

  const AssetAssignmentLevel(this.value);
}

enum AssetAssignmentBatchStatus {
  pendingHandover(1),
  active(2),
  partiallyReturned(3),
  returned(4),
  cancelled(5);

  final int value;

  const AssetAssignmentBatchStatus(this.value);

  static AssetAssignmentBatchStatus? fromValue(int? value) {
    return AssetAssignmentBatchStatus.values.firstWhereOrNull((element) => element.value == value);
  }

  bool get isReturnable => this == active || this == partiallyReturned;
}

enum ActiveStatus {
  all(null, 'All'),
  active(1, 'Active'),
  inactive(2, 'Inactive');

  final int? value;
  final String title;

  const ActiveStatus(this.value, this.title);

  String getLocalizedValue() {
    switch (this) {
      case ActiveStatus.all:
        return AppLocalizations.current.all;
      case ActiveStatus.active:
        return AppLocalizations.current.active;
      case ActiveStatus.inactive:
        return AppLocalizations.current.inactive;
    }
  }
}

enum CancelStatus {
  all(null, 'All'),
  active(1, 'Active'),
  cancel(2, 'Cancelled');

  final int? value;
  final String title;

  const CancelStatus(this.value, this.title);

  String getLocalizedValue() {
    switch (this) {
      case CancelStatus.all:
        return AppLocalizations.current.all;
      case CancelStatus.active:
        return AppLocalizations.current.active;
      case CancelStatus.cancel:
        return AppLocalizations.current.cancelled;
    }
  }
}

enum FormActionType {
  add('Add'),
  edit('Edit');

  final String value;

  const FormActionType(this.value);
}

enum LeavePolicy {
  all(null, 'All'),
  paid(1, 'Paid Leave'),
  unpaid(2, 'Unpaid Leave'),
  compOff(3, 'Comp Off'),
  floater(4, 'Floater Leave');

  final int? value;
  final String name;

  const LeavePolicy(this.value, this.name);

  String getLocalizedValue() {
    switch (this) {
      case LeavePolicy.all:
        return AppLocalizations.current.all;
      case LeavePolicy.paid:
        return AppLocalizations.current.paidLeave;
      case LeavePolicy.unpaid:
        return AppLocalizations.current.unpaidLeave;
      case LeavePolicy.compOff:
        return AppLocalizations.current.compOff;
      case LeavePolicy.floater:
        return AppLocalizations.current.floaterLeave;
    }
  }
}

enum LegalData {
  privacyPolicy(1, 'Privacy Policy'),
  termsAndConditions(2, 'Terms and Conditions'),
  endUserLicense(3, 'End User License');

  final int value;
  final String name;

  const LegalData(this.value, this.name);
}

@JsonEnum(valueField: 'value')
enum LeaveRequestType {
  paid(1, 'Paid Leave'),
  unpaid(2, 'Unpaid Leave'),
  compOff(3, 'Comp Off'),
  floater(4, 'Floater Leave');

  final int value;
  final String name;

  const LeaveRequestType(this.value, this.name);

  String getLocalizedValue() {
    switch (this) {
      case LeaveRequestType.paid:
        return AppLocalizations.current.paidLeave;
      case LeaveRequestType.unpaid:
        return AppLocalizations.current.unpaidLeave;
      case LeaveRequestType.compOff:
        return AppLocalizations.current.compOff;
      case LeaveRequestType.floater:
        return AppLocalizations.current.floaterLeave;
    }
  }
}

enum MainNavDestination {
  home('Home'),
  tasks('Tasks/Logs'),
  shift('Shift'),
  shifting('Shifting'),
  instruction('Instruction'),
  setting('Setting');

  final String? value;

  const MainNavDestination(this.value);

  String getLocalizedValue() {
    switch (this) {
      case MainNavDestination.home:
        return AppLocalizations.current.home;
      case MainNavDestination.tasks:
        return AppLocalizations.current.taskslogs;
      case MainNavDestination.shift:
        return AppLocalizations.current.shift;
      case MainNavDestination.shifting:
        return AppLocalizations.current.shifting;
      case MainNavDestination.instruction:
        return AppLocalizations.current.instruction;
      case MainNavDestination.setting:
        return AppLocalizations.current.setting;
    }
  }
}

@JsonEnum(valueField: 'value')
enum LeaveRequestStatus {
  all(null, 'ALL', Color(0xFF000000)),
  pending(1, 'PENDING', Color(0xFFF5AF19)),
  approved(2, 'APPROVED', Color(0xFF00AA73)),
  rejected(3, 'REJECTED', Color(0xFFF1023B)),
  cancelled(4, 'CANCELED', Color(0xFF9E9E9E));

  final int? value;
  final String name;
  final Color color;

  const LeaveRequestStatus(this.value, this.name, this.color);

  String getLocalizedValue() {
    switch (this) {
      case LeaveRequestStatus.all:
        return AppLocalizations.current.all;
      case LeaveRequestStatus.pending:
        return AppLocalizations.current.pending;
      case LeaveRequestStatus.approved:
        return AppLocalizations.current.approve;
      case LeaveRequestStatus.rejected:
        return AppLocalizations.current.rejected;
      case LeaveRequestStatus.cancelled:
        return AppLocalizations.current.canceled;
    }
  }
}

enum CompanyLeaveDecisionStatus {
  accept(2, 'accept'),
  reject(3, 'reject');

  final int value;
  final String name;

  const CompanyLeaveDecisionStatus(this.value, this.name);
}

@JsonEnum(valueField: 'value')
enum TaskType {
  all(null, 'All'),
  daily(1, 'DAILY'),
  weekly(2, 'WEEKLY'),
  oneTime(3, 'ONE_TIME');

  final int? value;
  final String name;

  const TaskType(this.value, this.name);

  String getLocalizedValue() {
    switch (this) {
      case TaskType.all:
        return AppLocalizations.current.all;
      case TaskType.daily:
        return AppLocalizations.current.daily;
      case TaskType.weekly:
        return AppLocalizations.current.weekly;
      case TaskType.oneTime:
        return 'One Time';
    }
  }

  static TaskType? fromLocalizedLabel(String label) {
    for (final type in TaskType.values) {
      if (type.value == null) continue;
      if (type.getLocalizedValue().toLowerCase() == label.toLowerCase()) {
        return type;
      }
    }
    return null;
  }
}

@JsonEnum(valueField: 'value')
enum TaskPriority {
  low(1, 'Low'),
  medium(2, 'Medium'),
  high(3, 'High'),
  urgent(4, 'Urgent');

  final int value;
  final String label;

  const TaskPriority(this.value, this.label);

  String getLocalizedValue() => label;

  Color get color {
    switch (this) {
      case TaskPriority.low:
        return const Color(0xFF4CAF50); // Green
      case TaskPriority.medium:
        return const Color(0xFF2196F3); // Blue
      case TaskPriority.high:
        return const Color(0xFFFF9800); // Orange
      case TaskPriority.urgent:
        return const Color(0xFFF44336); // Red
    }
  }

  static TaskPriority? fromLabel(String label) {
    for (final priority in TaskPriority.values) {
      if (priority.label.toLowerCase() == label.toLowerCase()) {
        return priority;
      }
    }
    return null;
  }
}

enum TaskAssigneeType {
  employee,
  site;

  String get label {
    switch (this) {
      case TaskAssigneeType.employee:
        return AppLocalizations.current.employee;
      case TaskAssigneeType.site:
        return AppLocalizations.current.siteSupervisor;
    }
  }

  int get userType {
    switch (this) {
      case TaskAssigneeType.employee:
        return UserType.guard.value;
      case TaskAssigneeType.site:
        return UserType.siteSupervisor.value;
    }
  }

  static TaskAssigneeType? fromLabel(String label) {
    for (final type in TaskAssigneeType.values) {
      if (type.label.toLowerCase() == label.toLowerCase()) {
        return type;
      }
    }
    return null;
  }
}

@JsonEnum(valueField: 'value')
enum GenderType {
  male(1, 'Male'),
  female(2, 'Female'),
  other(3, 'Other');

  final int? value;
  final String name;

  const GenderType(this.value, this.name);

  String getLocalizedValue() {
    switch (this) {
      case GenderType.male:
        return AppLocalizations.current.male;
      case GenderType.female:
        return AppLocalizations.current.female;
      case GenderType.other:
        return AppLocalizations.current.other;
    }
  }
}

@JsonEnum(valueField: 'value')
enum TasksStatus {
  all('All', AppColors.greyColor, null),
  pending('Pending', AppColors.yellowColor, 1),
  inProgress('In-progress', AppColors.blueColor, 2),
  completed('Complete', AppColors.greenColor, 3),
  cancel('Cancel', AppColors.redColor, 4),
  rescheduled('Rescheduled', AppColors.purple, 5);

  final String? name;
  final Color? color;
  final int? value;

  const TasksStatus(this.name, this.color, this.value);

  static TasksStatus? fromValue(dynamic val) {
    if (val == null) return null;
    final intVal = val is int ? val : int.tryParse(val.toString());
    if (intVal == null) return null;
    return TasksStatus.values.firstWhereOrNull((e) => e.value == intVal) ?? TasksStatus.pending;
  }

  String getLocalizedValue() {
    switch (this) {
      case TasksStatus.all:
        return AppLocalizations.current.all;
      case TasksStatus.pending:
        return AppLocalizations.current.pending;
      case TasksStatus.inProgress:
        return AppLocalizations.current.inprogress;
      case TasksStatus.completed:
        return AppLocalizations.current.complete;
      case TasksStatus.cancel:
        return AppLocalizations.current.cancel;
      case TasksStatus.rescheduled:
        return AppLocalizations.current.rescheduled;
    }
  }
}

enum ShiftingTypeEnum {
  morning('Morning'),
  afternoon('Afternoon'),
  evening('Evening');

  final String title;

  const ShiftingTypeEnum(this.title);

  String getLocalizedValue() {
    switch (this) {
      case ShiftingTypeEnum.morning:
        return AppLocalizations.current.morning;
      case ShiftingTypeEnum.afternoon:
        return AppLocalizations.current.afternoon;
      case ShiftingTypeEnum.evening:
        return AppLocalizations.current.evening;
    }
  }
}

enum ScheduleTaskUpdateType {
  status(1),
  notesDocuments(2),
  both(3);

  final int value;

  const ScheduleTaskUpdateType(this.value);
}

enum TasksReportTabType {
  tasks(0),
  logs(1);

  final int value;

  const TasksReportTabType(this.value);
}

enum SupportTicketType {
  closed(0),
  pending(1),
  responded(2);

  final int value;

  const SupportTicketType(this.value);

  String getLocalizedValue() {
    switch (this) {
      case SupportTicketType.closed:
        return AppLocalizations.current.closed;
      case SupportTicketType.pending:
        return AppLocalizations.current.pending;
      case SupportTicketType.responded:
        return AppLocalizations.current.responded;
    }
  }
}

enum SupportTicketReviewStatus {
  pendingReview(0, Color(0xFFF5AF19)),
  approved(1, Color(0xFF00AA73)),
  escalated(2, Color(0xFFF1023B));

  final int value;
  final Color color;

  const SupportTicketReviewStatus(this.value, this.color);

  String getLocalizedValue() {
    switch (this) {
      case SupportTicketReviewStatus.pendingReview:
        return AppLocalizations.current.pendingReview;
      case SupportTicketReviewStatus.approved:
        return AppLocalizations.current.approved;
      case SupportTicketReviewStatus.escalated:
        return AppLocalizations.current.escalated;
    }
  }
}

enum SupportMsgType {
  text(1),
  image(2),
  video(3),
  pdf(4);

  final int value;

  const SupportMsgType(this.value);
}

enum ChatMessageType {
  text(1),
  image(2),
  video(3),
  audio(4),
  multiple(5),
  location(6),
  system(7),
  pdf(8),
  document(9);

  final int value;

  const ChatMessageType(this.value);

  static ChatMessageType fromValue(int? value) {
    for (final type in ChatMessageType.values) {
      if (type.value == value) return type;
    }
    return ChatMessageType.text;
  }
}

@JsonEnum(valueField: 'mimeType')
enum DeviceMediaType {
  image(1, 'image/png'),
  video(2, 'video/mp4');

  final int type;
  final String mimeType;

  const DeviceMediaType(this.type, this.mimeType);
}

enum Month {
  january(1, 'January'),
  february(2, 'February'),
  march(3, 'March'),
  april(4, 'April'),
  may(5, 'May'),
  june(6, 'June'),
  july(7, 'July'),
  august(8, 'August'),
  september(9, 'September'),
  october(10, 'October'),
  november(11, 'November'),
  december(12, 'December');

  final int value;
  final String label;

  const Month(this.value, this.label);

  static Month? fromValue(int val) => Month.values.firstWhere((m) => m.value == val, orElse: () => Month.january);

  String getLocalizedValue() {
    switch (this) {
      case Month.january:
        return AppLocalizations.current.january;
      case Month.february:
        return AppLocalizations.current.february;
      case Month.march:
        return AppLocalizations.current.march;
      case Month.april:
        return AppLocalizations.current.april;
      case Month.may:
        return AppLocalizations.current.may;
      case Month.june:
        return AppLocalizations.current.june;
      case Month.july:
        return AppLocalizations.current.july;
      case Month.august:
        return AppLocalizations.current.august;
      case Month.september:
        return AppLocalizations.current.september;
      case Month.october:
        return AppLocalizations.current.october;
      case Month.november:
        return AppLocalizations.current.november;
      case Month.december:
        return AppLocalizations.current.december;
    }
  }
}

enum LoginType {
  mobile(1),
  email(2);

  final int value;

  const LoginType(this.value);
}

@JsonEnum(valueField: 'value')
enum ComplaintPriority {
  low(1, 'Low'),
  medium(2, 'Medium'),
  high(3, 'High'),
  urgent(4, 'Urgent');

  final int value;
  final String label;

  const ComplaintPriority(this.value, this.label);

  String getLocalizedValue() => label;

  Color get color {
    switch (this) {
      case ComplaintPriority.low:
        return const Color(0xFF4CAF50);
      case ComplaintPriority.medium:
        return const Color(0xFF2196F3);
      case ComplaintPriority.high:
        return const Color(0xFFFF9800);
      case ComplaintPriority.urgent:
        return const Color(0xFFF44336);
    }
  }

  static ComplaintPriority? fromLabel(String label) {
    for (final priority in ComplaintPriority.values) {
      if (priority.label.toLowerCase() == label.toLowerCase()) {
        return priority;
      }
    }
    return null;
  }

  static ComplaintPriority fromValue(int? value) {
    for (final priority in ComplaintPriority.values) {
      if (priority.value == value) {
        return priority;
      }
    }
    return ComplaintPriority.medium;
  }
}

enum ComplaintStatus {
  pending('Pending', Color(0xFFF5AF19), 0),
  inProgress('In Progress', AppColors.blue, 1),
  resolved('Resolved', Color(0xFF00AA73), 2),
  closed('Closed', Color(0xFF9E9E9E), 3);

  final String name;
  final Color color;
  final int value;

  const ComplaintStatus(this.name, this.color, this.value);

  String getLocalizedValue() {
    switch (this) {
      case ComplaintStatus.pending:
        return AppLocalizations.current.pending;
      case ComplaintStatus.inProgress:
        return AppLocalizations.current.inprogress;
      case ComplaintStatus.resolved:
        return AppLocalizations.current.resolved;
      case ComplaintStatus.closed:
        return AppLocalizations.current.closed;
    }
  }
}

@JsonEnum(valueField: 'value')
enum ComplainReviewStatus {
  pendingReview('Pending Review', Color(0xFFF5AF19), 0),
  approved('Approved', AppColors.blue, 1),
  escalated('Escalated', Color(0xFF00AA73), 2);

  final String name;
  final Color color;
  final int value;

  const ComplainReviewStatus(this.name, this.color, this.value);

  String getLocalizedValue() {
    switch (this) {
      case ComplainReviewStatus.pendingReview:
        return AppLocalizations.current.pendingReview;
      case ComplainReviewStatus.approved:
        return AppLocalizations.current.approved;
      case ComplainReviewStatus.escalated:
        return AppLocalizations.current.escalated;
    }
  }
}

enum RolePermissionEnum {
  companyDashboard('company_dashboard'),
  companyProfileView('company_profile_view'),
  companyProfileUpdate('company_profile_update'),
  companyChangesPassword('company_changes_password'),
  companySettingView('company_setting_view'),
  companySettingUpdate('company_setting_update'),
  employeeTypeList('employee_type_list'),
  employeeTypeAdd('employee_type_add'),
  employeeTypeUpdate('employee_type_update'),
  employeeTypeDelete('employee_type_delete'),
  employeeList('employee_list'),
  employeeView('employee_view'),
  employeeAdd('employee_add'),
  employeeUpdate('employee_update'),
  employeeChangePassword('employee_change_password'),
  employeeDelete('employee_delete'),
  siteList('site_list'),
  siteView('site_view'),
  siteAdd('site_add'),
  siteUpdate('site_update'),
  siteDelete('site_delete'),
  siteQr('site_qr'),
  shiftingList('shifting_list'),
  shiftingAdd('shifting_add'),
  shiftingUpdate('shifting_update'),
  shiftingDelete('shifting_delete'),
  instructionList('instruction_list'),
  instructionAdd('instruction_add'),
  instructionUpdate('instruction_update'),
  instructionDelete('instruction_delete'),
  schedulingList('scheduling_list'),
  schedulingAdd('scheduling_add'),
  schedulingUpdate('scheduling_update'),
  schedulingDelete('scheduling_delete'),
  leavePolicyList('leave_policy_list'),
  leavePolicyUpsert('leave_policy_upsert'),
  policyCreateList('policy_create_list'),
  policyList('policy_list'),
  policyListAlt('policy_List'),
  addPolicy('add_policy'),
  editPolicy('edit_policy'),
  deletePolicy('delete_policy'),
  policyStatus('policy_status'),
  policyStatusAlt('status_policy'),
  leaveList('leave_list'),
  leaveView('leave_view'),
  leaveAdd('leave_add'),
  leaveUpdate('leave_update'),
  leaveStatusUpdate('leave_status_update'),
  payrollSettingList('payroll_setting_list'),
  payrollSettingAdd('payroll_setting_add'),
  payrollSettingUpdate('payroll_setting_update'),
  payrollSettingHistoryList('payroll_setting_history_list'),
  payrollSummary('payroll_summary'),
  payrollRelease('payroll_release'),
  taskMainList('task_main_list'),
  taskMainAdd('task_main_add'),
  taskMainUpdate('task_main_update'),
  taskMainDelete('task_main_delete'),
  taskScheduledList('task_scheduled_list'),
  taskScheduledDelete('task_scheduled_delete'),
  availabilitySettingView('availability_setting_view'),
  availabilitySettingUpdate('availability_setting_update'),
  holidaySettingView('holiday_setting_view'),
  holidaySettingUpdate('holiday_setting_update'),
  commonSettingView('common_setting_view'),
  commonSettingUpdate('common_setting_update'),
  graceSettingView('grace_setting_view'),
  graceSettingUpdate('grace_setting_update'),
  selfieReminderSettingView('selfie_reminder_setting_view'),
  selfieReminderSettingUpdate('selfie_reminder_setting_update'),
  leaveSettingView('leave_setting_view'),
  leaveSettingUpdate('leave_setting_update'),
  visitorList('visitor_list'),
  visitorDelete('visitor_delete'),
  attendanceList('attendance_list'),
  attendanceDelete('attendance_delete'),
  attendanceUpsertManual('attendance_upsert_manual'),
  attendanceApprovalList('attendance_approval_list'),
  attendanceApprovalAdd('attendance_approval_add'),
  manualEntryList('manual_entry_list'),
  manualEntryAdd('manual_entry_add'),
  complaintList('complaint_list'),
  complaintViewDetails('complaint_view_details'),
  complaintReply('complaint_reply'),
  complaintDelete('complaint_delete'),
  supervisorRoleList('supervisor_role_list'),
  supervisorRoleAdd('supervisor_role_add'),
  supervisorRoleUpdate('supervisor_role_update'),
  supervisorRoleDelete('supervisor_role_delete'),
  supervisorList('supervisor_list'),
  supervisorAdd('supervisor_add'),
  supervisorUpdate('supervisor_update'),
  supervisorDelete('supervisor_delete'),
  supervisorSupportTicketList('supervisor_support_ticket_list'),
  supervisorSupportTicketSendMessage('supervisor_support_ticket_send_message'),
  supervisorSupportTicketViewChat('supervisor_support_ticket_view_chat'),
  supervisorSupportTicketClose('supervisor_support_ticket_close'),
  supervisorSupportTicketAdd('supervisor_support_ticket_add'),
  companyCmsPageView('company_cms_page_view'),
  companyCmsUpdate('company_cms_update'),
  sosList('sos_list'),
  supervisorEmployeeChangesPassword('supervisor_employee_changes_password'),
  supervisorSiteChangesPassword('supervisor_site_changes_password'),
  supervisorSupervisorChangesPassword('supervisor_supervisor_changes_password'),
  employeeAvailabilityList('employee_availability_list'),
  supervisorCompanyChangesPassword('supervisor_company_changes_password'),
  adminChangesPassword('admin_changes_password'),
  employeeListNotes('employee_list_notes'),
  addNotes('add_notes'),
  editNotes('edit_notes'),
  deleteNotes('delete_notes'),
  penaltyList('penalty_list'),
  penaltyView('penalty_view'),
  penaltyReview('penalty_review'),
  penaltyAdd('penalty_add'),
  penaltyOptionList('penalty_option_list'),
  penaltyOptionAdd('penalty_option_add'),
  penaltyOptionUpdate('penalty_option_update'),
  incidentReportList('incident_report_list'),
  incidentReportEdit('incident_report_edit'),
  incidentReportDelete('incident_report_delete'),
  incidentReportAssign('incident_report_assign'),
  incidentReportHistory('incident_report_history'),
  incidentReportAddEditResponse('incident_report_add_edit_responce'),
  accountDeleteRequestList('account_delete_req_list'),
  accountDeleteRequestApproveReject('account_delete_req_approve_reject'),
  profileUpdateRequestList('view_request_profile_list'),
  profileUpdateRequestManage('request_profile_status_action'),
  newsCreateList('news_create_list'),
  editNews('edit_news'),
  deleteNews('delete_news'),
  addNews('add_news'),
  newsStatus('status_news'),
  announcementCreateList('announcement_create_list'),
  addAnnouncement('add_announcement'),
  editAnnouncement('edit_announcement'),
  deleteAnnouncement('delete_announcement'),
  announcementStatus('status_announcement'),
  companySendEmailList('company_send_email_list'),
  companySendEmailAdd('company_send_email_add'),
  companySendNotificationList('company_send_notification_list'),
  companySendNotificationAdd('company_send_notification_add'),
  assetList('asset_list'),
  assetView('asset_view'),
  assetAdd('asset_add'),
  assetUpdate('asset_update'),
  assetDelete('asset_delete'),
  assetAssign('asset_assign'),
  assetCategoryList('asset_category_list'),
  assetCategoryAdd('asset_category_add'),
  assetCategoryUpdate('asset_category_update'),
  deliveryList('delivery_list'),
  deliveryView('delivery_view'),
  deliveryTypeList('delivery_type_list'),
  deliveryTypeAdd('delivery_type_add'),
  deliveryTypeUpdate('delivery_type_update'),
  siteSupervisorList('site_supervisor_list'),
  siteSupervisorView('site_supervisor_view'),
  siteSupervisorAdd('site_supervisor_add'),
  siteSupervisorUpdate('site_supervisor_update'),
  siteSupervisorDelete('site_supervisor_delete'),
  siteSupervisorChangesPassword('site_supervisor_changes_password'),
  peerVerificationList('peer_verification_list'),
  peerVerificationView('peer_verification_view'),
  peerVerificationAdd('peer_verification_add'),
  peerVerificationUpdate('peer_verification_update'),
  peerVerificationClose('peer_verification_close'),
  expireDocumentNotification('expire_document_notification'),
  missedSelfieList('missed_selfie_list'),
  missedSelfieSend('missed_selfie_send');

  final String key;

  const RolePermissionEnum(this.key);
}

enum DetailsType {
  bankDetails('Bank Details'),
  bonusOvertimeDetails('Bonus and Overtime');

  final String label;

  const DetailsType(this.label);
}

enum ComplaintHistoryStatus {
  complaintCreated('COMPLAINT_CREATED', Color(0xFF00AA73)),
  complaintUpdated('COMPLAINT_UPDATED', AppColors.blue),
  complaintDeleted('COMPLAINT_DELETED', Color(0xFFF1023B)),
  statusChanged('STATUS_CHANGED', Color(0xFFF5AF19)),
  replyAdded('REPLY_ADDED', AppColors.blue),
  replyAndStatusChanged('REPLY_AND_STATUS_CHANGED', Color(0xFFF5AF19)),
  autoEscalatedToCompany('AUTO_ESCALATED_TO_COMPANY', Color(0xFFF1023B));

  final String label;
  final Color color;

  const ComplaintHistoryStatus(this.label, this.color);

  String getLocalizedValue() {
    switch (this) {
      case ComplaintHistoryStatus.complaintCreated:
        return AppLocalizations.current.complaintCreated;
      case ComplaintHistoryStatus.complaintUpdated:
        return AppLocalizations.current.complaintUpdated;
      case ComplaintHistoryStatus.complaintDeleted:
        return AppLocalizations.current.complaintDeleted;
      case ComplaintHistoryStatus.statusChanged:
        return AppLocalizations.current.statusChanged;
      case ComplaintHistoryStatus.replyAdded:
        return AppLocalizations.current.replyAdded;
      case ComplaintHistoryStatus.replyAndStatusChanged:
        return AppLocalizations.current.replyAndStatusChanged;
      case ComplaintHistoryStatus.autoEscalatedToCompany:
        return AppLocalizations.current.autoEscalatedToCompany;
    }
  }
}

enum SupportTicketHistoryAction {
  ticketCreated('TICKET_CREATED', Color(0xFF00AA73)),
  approved('APPROVED', Color(0xFF00AA73)),
  assigned('ASSIGNED', Color(0xFF00AA73)),
  reassigned('REASSIGNED', Color(0xFF1A1A1A)),
  escalated('ESCALATED', Color(0xFFF5AF19)),
  closed('CLOSED', AppColors.blue);

  final String label;
  final Color color;

  const SupportTicketHistoryAction(this.label, this.color);

  static SupportTicketHistoryAction? fromAction(String? action) {
    if (action == null) return null;
    final normalized = action.trim().toUpperCase();
    return SupportTicketHistoryAction.values.firstWhereOrNull((item) => item.label == normalized);
  }

  String getLocalizedTitle() {
    switch (this) {
      case SupportTicketHistoryAction.ticketCreated:
        return AppLocalizations.current.ticketCreatedHistory;
      case SupportTicketHistoryAction.approved:
        return AppLocalizations.current.ticketApprovedHistory;
      case SupportTicketHistoryAction.escalated:
        return AppLocalizations.current.escalated;
      case SupportTicketHistoryAction.reassigned:
        return AppLocalizations.current.reassigned;
      case SupportTicketHistoryAction.closed:
        return AppLocalizations.current.closed;
      case SupportTicketHistoryAction.assigned:
        return AppLocalizations.current.assigned;
    }
  }
}

enum ComplainType {
  guard(1),

  /// Site management complaints. Backend previously stored this as `SITE = 2`.
  siteManagement(2),
  siteSupervisor(3);

  final int type;

  const ComplainType(this.type);
}

/// Which side of the news list is being fetched.
enum NewsListType {
  created('created'),
  assigned('assigned');

  final String value;

  const NewsListType(this.value);
}

enum IncidentActionStatus {
  pending('pending'),
  underInvestigation('underInvestigation'),
  close('close');

  final String value;

  const IncidentActionStatus(this.value);

  static IncidentActionStatus? fromValue(String? raw) {
    if (raw == null || raw.isEmpty) return null;
    final normalized = raw.replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
    return switch (normalized) {
      'pending' => IncidentActionStatus.pending,
      'underinvestigation' => IncidentActionStatus.underInvestigation,
      'close' || 'closed' => IncidentActionStatus.close,
      _ => null,
    };
  }
}

/// Status for account delete requests.
/// 1 = Pending, 2 = Approved, 3 = Rejected
enum AccountDeleteRequestStatus {
  pending(1, 'Pending', Color(0xFFF5AF19)),
  approved(2, 'Approved', Color(0xFF00AA73)),
  rejected(3, 'Rejected', Color(0xFFF1023B));

  final int value;
  final String label;
  final Color color;

  const AccountDeleteRequestStatus(this.value, this.label, this.color);

  static AccountDeleteRequestStatus? fromValue(int? val) {
    if (val == null) return null;
    return AccountDeleteRequestStatus.values.firstWhere(
      (e) => e.value == val,
      orElse: () => AccountDeleteRequestStatus.pending,
    );
  }

  String getLocalizedValue() {
    switch (this) {
      case AccountDeleteRequestStatus.pending:
        return AppLocalizations.current.pending;
      case AccountDeleteRequestStatus.approved:
        return AppLocalizations.current.approved;
      case AccountDeleteRequestStatus.rejected:
        return AppLocalizations.current.rejected;
    }
  }
}

/// Action status values for POST `/user/account-delete-request-approval-reject`.
/// 1 = accept/approve, 2 = reject (requires rejectReason).
abstract final class AccountDeleteRequestApiAction {
  static const int approve = 2;
  static const int reject = 3;
}

/// Status for a Company's profile-update request.
/// 0 = Pending, 1 = Approved, 2 = Rejected
enum CompanyProfileUpdateRequestStatus {
  pending(0, 'Pending', Color(0xFFF5AF19)),
  approved(1, 'Approved', Color(0xFF00AA73)),
  rejected(2, 'Rejected', Color(0xFFF1023B));

  final int value;
  final String label;
  final Color color;

  const CompanyProfileUpdateRequestStatus(this.value, this.label, this.color);

  static CompanyProfileUpdateRequestStatus? fromValue(int? val) {
    if (val == null) return null;
    return CompanyProfileUpdateRequestStatus.values.firstWhere(
      (e) => e.value == val,
      orElse: () => CompanyProfileUpdateRequestStatus.pending,
    );
  }

  String getLocalizedValue() {
    switch (this) {
      case CompanyProfileUpdateRequestStatus.pending:
        return AppLocalizations.current.pending;
      case CompanyProfileUpdateRequestStatus.approved:
        return AppLocalizations.current.approve;
      case CompanyProfileUpdateRequestStatus.rejected:
        return AppLocalizations.current.rejected;
    }
  }
}

/// Status for a Site's profile-update request.
/// 0 = Pending, 1 = Approved, 2 = Rejected, 3 = Escalated
enum SiteProfileUpdateRequestStatus {
  pending(0, 'Pending', Color(0xFFF5AF19)),
  approved(1, 'Approved', Color(0xFF00AA73)),
  rejected(2, 'Rejected', Color(0xFFF1023B)),
  escalated(3, 'Escalated', Color(0xFF3B82F6));

  final int value;
  final String label;
  final Color color;

  const SiteProfileUpdateRequestStatus(this.value, this.label, this.color);

  static SiteProfileUpdateRequestStatus? fromValue(int? val) {
    if (val == null) return null;
    return SiteProfileUpdateRequestStatus.values.firstWhere(
      (e) => e.value == val,
      orElse: () => SiteProfileUpdateRequestStatus.approved,
    );
  }

  String getLocalizedValue() {
    switch (this) {
      case SiteProfileUpdateRequestStatus.pending:
        return AppLocalizations.current.pending;
      case SiteProfileUpdateRequestStatus.approved:
        return AppLocalizations.current.approve;
      case SiteProfileUpdateRequestStatus.rejected:
        return AppLocalizations.current.rejected;
      case SiteProfileUpdateRequestStatus.escalated:
        return AppLocalizations.current.escalated;
    }
  }
}

@JsonEnum(valueField: 'value')
enum AttendanceApprovalStatus {
  pending(1, 'PENDING', Color(0xFFF5AF19)),
  approved(2, 'APPROVED', Color(0xFF00AA73)),
  rejected(3, 'REJECTED', Color(0xFFF1023B)),
  escalated(4, 'ESCALATED', Color(0xFF3B82F6));

  final int value;
  final String name;
  final Color color;

  const AttendanceApprovalStatus(this.value, this.name, this.color);

  static AttendanceApprovalStatus? fromValue(int? val) {
    if (val == null) return null;
    return AttendanceApprovalStatus.values.firstWhereOrNull((e) => e.value == val);
  }

  String getLocalizedValue() {
    switch (this) {
      case AttendanceApprovalStatus.pending:
        return AppLocalizations.current.pending;
      case AttendanceApprovalStatus.approved:
        return AppLocalizations.current.approve;
      case AttendanceApprovalStatus.rejected:
        return AppLocalizations.current.rejected;
      case AttendanceApprovalStatus.escalated:
        return AppLocalizations.current.escalated;
    }
  }
}

@JsonEnum(valueField: 'value')
enum TaskApprovalStatus {
  pending(0, 'PENDING', Color(0xFFF5AF19)),
  approved(1, 'APPROVED', Color(0xFF00AA73)),
  rejected(2, 'REJECTED', Color(0xFFF1023B));

  final int value;
  final String name;
  final Color color;

  const TaskApprovalStatus(this.value, this.name, this.color);

  static TaskApprovalStatus? fromValue(int? val) {
    if (val == null) return null;
    return TaskApprovalStatus.values.firstWhere((e) => e.value == val, orElse: () => TaskApprovalStatus.pending);
  }

  String getLocalizedValue() {
    switch (this) {
      case TaskApprovalStatus.pending:
        return AppLocalizations.current.pending;
      case TaskApprovalStatus.approved:
        return AppLocalizations.current.approve;
      case TaskApprovalStatus.rejected:
        return AppLocalizations.current.rejected;
    }
  }
}

@JsonEnum(valueField: 'value')
enum FeedbackRating {
  verySad(1, '😢'),
  sad(2, '😟'),
  neutral(3, '😐'),
  happy(4, '🙂'),
  veryHappy(5, '😊');

  final int value;
  final String emoji;

  const FeedbackRating(this.value, this.emoji);

  String getLocalizedValue() {
    switch (this) {
      case FeedbackRating.verySad:
        return AppLocalizations.current.verySad;
      case FeedbackRating.sad:
        return AppLocalizations.current.sad;
      case FeedbackRating.neutral:
        return AppLocalizations.current.neutral;
      case FeedbackRating.happy:
        return AppLocalizations.current.happy;
      case FeedbackRating.veryHappy:
        return AppLocalizations.current.veryHappy;
    }
  }
}

@JsonEnum(valueField: 'value')
enum FeedbackTopic {
  feature(1, 'Feature'),
  suggestion(2, 'Suggestion'),
  bug(3, 'Bug'),
  other(4, 'Other');

  final int value;
  final String label;

  const FeedbackTopic(this.value, this.label);

  String getLocalizedValue() {
    switch (this) {
      case FeedbackTopic.feature:
        return AppLocalizations.current.feature;
      case FeedbackTopic.suggestion:
        return AppLocalizations.current.suggestion;
      case FeedbackTopic.bug:
        return AppLocalizations.current.bug;
      case FeedbackTopic.other:
        return AppLocalizations.current.other;
    }
  }
}

enum ExportType {
  excel(1, 'Excel'),
  pdf(2, 'PDF');

  final int value;
  final String label;

  const ExportType(this.value, this.label);
}

@JsonEnum(valueField: 'value')
enum IncompleteTaskPenaltyDecision {
  applied(1),
  waived(2);

  final int value;

  const IncompleteTaskPenaltyDecision(this.value);
}
