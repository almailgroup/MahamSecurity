sealed class CommonSettingEvent {}

final class AttendanceSettingEvent extends CommonSettingEvent {
  AttendanceSettingEvent({this.applyTo});

  final int? applyTo;
}


final class ApplyToOnChangeEvent extends CommonSettingEvent {
  final int value;
  ApplyToOnChangeEvent(this.value);
}

final class LateCheckInOnChangeEvent extends CommonSettingEvent {
  final String value;
  LateCheckInOnChangeEvent(this.value);
}

final class EarlyCheckInAllowanceOnChangeEvent extends CommonSettingEvent {
  final String value;
  EarlyCheckInAllowanceOnChangeEvent(this.value);
}

final class EarlyCheckOutOnChangeEvent extends CommonSettingEvent {
  final String value;
  EarlyCheckOutOnChangeEvent(this.value);
}

final class ProfileUpdateThresholdOnChangeEvent extends CommonSettingEvent {
  final String value;
  ProfileUpdateThresholdOnChangeEvent(this.value);
}

final class AccountDeleteThresholdOnChangeEvent extends CommonSettingEvent {
  final String value;
  AccountDeleteThresholdOnChangeEvent(this.value);
}

final class LeaveEscalationThresholdOnChangeEvent extends CommonSettingEvent {
  final String value;
  LeaveEscalationThresholdOnChangeEvent(this.value);
}

final class AttendanceApprovalEscalationThresholdOnChangeEvent extends CommonSettingEvent {
  final String value;
  AttendanceApprovalEscalationThresholdOnChangeEvent(this.value);
}

final class SupportTicketReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  SupportTicketReminderOnChangeEvent(this.value);
}

final class SupportTicketEscalationOnChangeEvent extends CommonSettingEvent {
  final String value;
  SupportTicketEscalationOnChangeEvent(this.value);
}

final class ComplaintReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  ComplaintReminderOnChangeEvent(this.value);
}

final class ComplaintEscalationOnChangeEvent extends CommonSettingEvent {
  final String value;
  ComplaintEscalationOnChangeEvent(this.value);
}

final class PendingLeaveReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  PendingLeaveReminderOnChangeEvent(this.value);
}

final class IncidentReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  IncidentReminderOnChangeEvent(this.value);
}

final class IncidentEscalationOnChangeEvent extends CommonSettingEvent {
  final String value;
  IncidentEscalationOnChangeEvent(this.value);
}

final class GuardOneTimeTaskReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  GuardOneTimeTaskReminderOnChangeEvent(this.value);
}

final class GuardDailyTaskReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  GuardDailyTaskReminderOnChangeEvent(this.value);
}

final class GuardWeeklyTaskReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  GuardWeeklyTaskReminderOnChangeEvent(this.value);
}

final class SiteOneTimeTaskReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  SiteOneTimeTaskReminderOnChangeEvent(this.value);
}

final class SiteDailyTaskReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  SiteDailyTaskReminderOnChangeEvent(this.value);
}

final class SiteWeeklyTaskReminderOnChangeEvent extends CommonSettingEvent {
  final String value;
  SiteWeeklyTaskReminderOnChangeEvent(this.value);
}

final class GuardAssetReturnEnabledOnChangeEvent extends CommonSettingEvent {
  final bool value;
  GuardAssetReturnEnabledOnChangeEvent(this.value);
}

final class GuardLeavePolicyVisibleOnChangeEvent extends CommonSettingEvent {
  final bool value;
  GuardLeavePolicyVisibleOnChangeEvent(this.value);
}

final class GetAttendanceSettingEvent extends CommonSettingEvent {
  GetAttendanceSettingEvent();
}
