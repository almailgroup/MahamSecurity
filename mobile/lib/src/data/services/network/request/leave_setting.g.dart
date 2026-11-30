// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_setting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveSettingRequest _$LeaveSettingRequestFromJson(Map<String, dynamic> json) =>
    LeaveSettingRequest(
      annualPaidLeave: (json['annualPaidLeave'] as num?)?.toDouble(),
      annualCompOffsLeave: (json['annualCompOffsLeave'] as num?)?.toDouble(),
      annualFloaterLeave: (json['annualFloaterLeave'] as num?)?.toDouble(),
    );

Map<String, dynamic> _$LeaveSettingRequestToJson(
  LeaveSettingRequest instance,
) => <String, dynamic>{
  'annualPaidLeave': instance.annualPaidLeave,
  'annualCompOffsLeave': instance.annualCompOffsLeave,
  'annualFloaterLeave': instance.annualFloaterLeave,
};

UpdateAttendanceSettingRequest _$UpdateAttendanceSettingRequestFromJson(
  Map<String, dynamic> json,
) => UpdateAttendanceSettingRequest(
  type: (json['type'] as num).toInt(),
  days: (json['days'] as num).toInt(),
  applyTo: (json['applyTo'] as num).toInt(),
  lateCheckInTime: (json['lateCheckInTime'] as num).toInt(),
  earlyCheckInTime: (json['earlyCheckInTime'] as num).toInt(),
  earlyCheckOutTime: (json['earlyCheckOutTime'] as num).toInt(),
  profileUpdateThreshold: (json['profileUpdateThreshold'] as num).toInt(),
  accountDeleteThreshold: (json['accountDeleteThreshold'] as num).toInt(),
  leaveEscalationThreshold: (json['leaveEscalationThreshold'] as num).toInt(),
  attendanceApprovalEscalationThreshold:
      (json['attendanceApprovalEscalationThreshold'] as num).toInt(),
  supportTicketReminderInterval: (json['supportTicketReminderInterval'] as num)
      .toInt(),
  supportTicketEscalationInterval:
      (json['supportTicketEscalationInterval'] as num).toInt(),
  complaintReminderMinutes: (json['complaintReminderMinutes'] as num).toInt(),
  complaintEscalationMinutes: (json['complaintEscalationMinutes'] as num)
      .toInt(),
  leavePendingReminderIntervalMinutes:
      (json['leavePendingReminderIntervalMinutes'] as num).toInt(),
  incidentReminderMinutes: (json['incidentReminderMinutes'] as num).toInt(),
  incidentAutoUnassignMinutes: (json['incidentAutoUnassignMinutes'] as num)
      .toInt(),
  guardOneTimeTaskReminderMinutes:
      (json['guardOneTimeTaskReminderMinutes'] as num).toInt(),
  guardDailyTaskReminderMinutes: (json['guardDailyTaskReminderMinutes'] as num)
      .toInt(),
  guardWeeklyTaskReminderMinutes:
      (json['guardWeeklyTaskReminderMinutes'] as num).toInt(),
  siteOneTimeTaskReminderMinutes:
      (json['siteOneTimeTaskReminderMinutes'] as num).toInt(),
  siteDailyTaskReminderMinutes: (json['siteDailyTaskReminderMinutes'] as num)
      .toInt(),
  siteWeeklyTaskReminderMinutes: (json['siteWeeklyTaskReminderMinutes'] as num)
      .toInt(),
  guardAssetReturnEnabled: json['guardAssetReturnEnabled'] as bool,
  guardLeavePolicyVisible: json['guardLeavePolicyVisible'] as bool,
);

Map<String, dynamic> _$UpdateAttendanceSettingRequestToJson(
  UpdateAttendanceSettingRequest instance,
) => <String, dynamic>{
  'type': instance.type,
  'days': instance.days,
  'applyTo': instance.applyTo,
  'lateCheckInTime': instance.lateCheckInTime,
  'earlyCheckInTime': instance.earlyCheckInTime,
  'earlyCheckOutTime': instance.earlyCheckOutTime,
  'profileUpdateThreshold': instance.profileUpdateThreshold,
  'accountDeleteThreshold': instance.accountDeleteThreshold,
  'leaveEscalationThreshold': instance.leaveEscalationThreshold,
  'attendanceApprovalEscalationThreshold':
      instance.attendanceApprovalEscalationThreshold,
  'supportTicketReminderInterval': instance.supportTicketReminderInterval,
  'supportTicketEscalationInterval': instance.supportTicketEscalationInterval,
  'complaintReminderMinutes': instance.complaintReminderMinutes,
  'complaintEscalationMinutes': instance.complaintEscalationMinutes,
  'leavePendingReminderIntervalMinutes':
      instance.leavePendingReminderIntervalMinutes,
  'incidentReminderMinutes': instance.incidentReminderMinutes,
  'incidentAutoUnassignMinutes': instance.incidentAutoUnassignMinutes,
  'guardOneTimeTaskReminderMinutes': instance.guardOneTimeTaskReminderMinutes,
  'guardDailyTaskReminderMinutes': instance.guardDailyTaskReminderMinutes,
  'guardWeeklyTaskReminderMinutes': instance.guardWeeklyTaskReminderMinutes,
  'siteOneTimeTaskReminderMinutes': instance.siteOneTimeTaskReminderMinutes,
  'siteDailyTaskReminderMinutes': instance.siteDailyTaskReminderMinutes,
  'siteWeeklyTaskReminderMinutes': instance.siteWeeklyTaskReminderMinutes,
  'guardAssetReturnEnabled': instance.guardAssetReturnEnabled,
  'guardLeavePolicyVisible': instance.guardLeavePolicyVisible,
};
