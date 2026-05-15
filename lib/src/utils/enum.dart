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
  supervisor(4, 'Supervisor'),
  guard(5, 'Security Guard'),
  patrolling(6, 'Patrolling'),
  maintenance(7, 'Cleaning & Maintenance'),
  sites(8, 'Sites Management');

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
      case UserType.supervisor:
        return AppLocalizations.current.supervisor;
      case UserType.guard:
        return AppLocalizations.current.securityGuard;
      case UserType.patrolling:
        return AppLocalizations.current.patrolling;
      case UserType.maintenance:
        return AppLocalizations.current.cleaningMaintenance;
      case UserType.sites:
        return AppLocalizations.current.sitesManagement;
    }
  }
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
  complainReplyAndStatusUpdate(17, 'Complaint Reply And Status Update');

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
    }
  }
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
  weekly(2, 'WEEKLY');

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
    }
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
  cancel('Cancel', AppColors.redColor, 4);

  final String? name;
  final Color? color;
  final int? value;

  const TasksStatus(this.name, this.color, this.value);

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
    }
  }
}

enum ShiftingTypeEnum {
  morning('Morning'),
  afternoon('Afternoon'),
  evening('Evening'),
  night('Night');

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
      case ShiftingTypeEnum.night:
        return AppLocalizations.current.night;
    }
  }
}

enum ScheduleTaskUpdateType {
  status(1),
  notesDocuments(2);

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

enum SupportMsgType {
  text(1),
  image(2),
  video(3),
  pdf(4);

  final int value;

  const SupportMsgType(this.value);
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
enum ComplaintStatus {
  pending('Pending', Color(0xFFF5AF19), 1),
  inProgress('In Progress', AppColors.blue, 2),
  resolved('Resolved', Color(0xFF00AA73), 3),
  closed('Closed', Color(0xFFF1023B), 4);

  final String name;
  final Color color;
  final int value;

  const ComplaintStatus(this.name, this.color, this.value);
}

enum RolePermissionEnum {
  companyDashboard('company_dashboard'),
  companyProfileView('company_profile_view'),
  companyProfileUpdate('company_profile_update'),
  companyChangesPassword('company_changes_password'),
  companySettingView('company_setting_view'),
  companySettingUpdate('company_setting_update'),
  guardTypeList('guard_type_list'),
  guardTypeAdd('guard_type_add'),
  guardTypeUpdate('guard_type_update'),
  guardTypeDelete('guard_type_delete'),
  guardList('guard_list'),
  guardView('guard_view'),
  guardAdd('guard_add'),
  guardUpdate('guard_update'),
  guardDelete('guard_delete'),
  siteList('site_list'),
  siteView('site_view'),
  siteAdd('site_add'),
  siteUpdate('site_update'),
  siteDelete('site_delete'),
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
  leaveList('leave_list'),
  leaveView('leave_view'),
  leaveAdd('leave_add'),
  leaveUpdate('leave_update'),
  leaveStatusUpdate('leave_status_update'),
  payrollSettingList('payroll_setting_list'),
  payrollSettingAdd('payroll_setting_add'),
  payrollSettingUpdate('payroll_setting_update'),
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
  leaveSettingView('leave_setting_view'),
  leaveSettingUpdate('leave_setting_update'),
  visitorList('visitor_list'),
  visitorDelete('visitor_delete'),
  attendanceList('attendance_list'),
  attendanceUpsertManual('attendance_upsert_manual'),
  attendanceDelete('attendance_delete'),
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
  companyCmsPageView('company_cms_page_view'),
  companyCmsUpdate('company_cms_update');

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

enum ComplainType {
  guard(1),
  site(2);

  final int type;

  const ComplainType(this.type);
}
