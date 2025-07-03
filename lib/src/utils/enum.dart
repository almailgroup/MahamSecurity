import 'dart:ui';

import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/presentation/resources/colors.dart';

enum LeaveOptions {
  firstHalf(1, 'First Half'),
  secondHalf(2, 'Second Half'),
  fullDay(3, 'Full Day');

  final int value;
  final String title;

  const LeaveOptions(this.value, this.title);
}

enum LeaveType {
  fullDay(0),
  custom(1);

  final int value;

  const LeaveType(this.value);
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
}

enum NotificationType {
  sosNotification(1, 'SOS Notification'),
  taskSchedule(2, 'Task Scheduled'),
  taskStatusUpdate(3, 'Task Status Update'),
  leaveApplied(4, 'Leave Applied'),
  approveLeave(5, 'Approve Leave'),
  rejectLeave(6, 'Reject Leave'),
  schedulingCreated(7, 'Scheduling Created');

  final int value;
  final String title;

  const NotificationType(this.value, this.title);
}

enum ActiveStatus {
  active(1, 'Active'),
  inactive(2, 'Inactive');

  final int value;
  final String title;

  const ActiveStatus(this.value, this.title);
}

enum CancelStatus {
  active(1, 'Active'),
  cancel(2, 'Cancelled');

  final int value;
  final String title;

  const CancelStatus(this.value, this.title);
}

enum FormActionType {
  add('Add'),
  edit('Edit');

  final String? value;

  const FormActionType(this.value);
}

enum LeavePolicy {
  paid(1, 'Paid Leave'),
  unpaid(2, 'Unpaid Leave'),
  compOff(3, 'Comp Off'),
  floater(4, 'Floater Leave');

  final int value;
  final String name;

  const LeavePolicy(this.value, this.name);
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
}

@JsonEnum(valueField: 'value')
enum LeaveRequestStatus {
  pending(1, 'PENDING', Color(0xFF008EFB)),
  approved(2, 'APPROVED', Color(0xFF00AA73)),
  rejected(3, 'REJECTED', Color(0xFFF1023B)),
  cancelled(4, 'CANCELED', Color(0xFFF5AF19));

  final int value;
  final String name;
  final Color color;

  const LeaveRequestStatus(this.value, this.name, this.color);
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
  daily(1, 'DAILY'),
  weekly(2, 'WEEKLY');

  final int value;
  final String name;

  const TaskType(this.value, this.name);
}

@JsonEnum(valueField: 'value')
enum TasksStatus {
  pending('Pending', AppColors.yellowColor, 1),
  inProgress('In-progress', AppColors.blueColor, 2),
  completed('Complete', AppColors.greenColor, 3),
  cancel('Cancel', AppColors.redColor, 4);

  final String? name;
  final Color? color;
  final int? value;

  const TasksStatus(this.name, this.color, this.value);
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
  responded(2); //Admin Response

  final int value;

  const SupportTicketType(this.value);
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
}

enum LoginType {
  mobile(1),
  email(2);

  final int value;

  const LoginType(this.value);
}

@JsonEnum(valueField: 'value')
enum ComplaintStatus {
  pending('Pending', AppColors.redColor, 1),
  inProgress('In Progress', AppColors.yellowColor, 2),
  resolved('Resolved', AppColors.greenColor, 3),
  closed('Closed', AppColors.blueColor, 4);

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
  supervisorSupportTicketClose('supervisor_support_ticket_close');

  final String key;
  const RolePermissionEnum(this.key);
}
