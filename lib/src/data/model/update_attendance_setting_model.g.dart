// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_attendance_setting_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateAttendanceSettingModel _$UpdateAttendanceSettingModelFromJson(
  Map<String, dynamic> json,
) => UpdateAttendanceSettingModel(
  id: json['id'] as String?,
  companyId: json['companyId'] as String?,
  type: (json['type'] as num?)?.toInt(),
  days: (json['days'] as num?)?.toInt(),
  applyTo: (json['applyTo'] as num?)?.toInt(),
  lateCheckInTime: (json['lateCheckInTime'] as num?)?.toInt(),
  earlyCheckInTime: (json['earlyCheckInTime'] as num?)?.toInt(),
  earlyCheckOutTime: (json['earlyCheckOutTime'] as num?)?.toInt(),
  profileUpdateThreshold: (json['profileUpdateThreshold'] as num?)?.toInt(),
  accountDeleteThreshold: (json['accountDeleteThreshold'] as num?)?.toInt(),
  leaveEscalationThreshold: (json['leaveEscalationThreshold'] as num?)?.toInt(),
  attendanceApprovalEscalationThreshold:
      (json['attendanceApprovalEscalationThreshold'] as num?)?.toInt(),
  supportTicketReminderInterval: (json['supportTicketReminderInterval'] as num?)
      ?.toInt(),
  supportTicketEscalationInterval:
      (json['supportTicketEscalationInterval'] as num?)?.toInt(),
  complaintReminderMinutes: (json['complaintReminderMinutes'] as num?)?.toInt(),
  complaintEscalationMinutes: (json['complaintEscalationMinutes'] as num?)
      ?.toInt(),
  leavePendingReminderIntervalMinutes:
      (json['leavePendingReminderIntervalMinutes'] as num?)?.toInt(),
  incidentReminderMinutes: (json['incidentReminderMinutes'] as num?)?.toInt(),
  incidentAutoUnassignMinutes: (json['incidentAutoUnassignMinutes'] as num?)
      ?.toInt(),
  guardOneTimeTaskReminderMinutes:
      (json['guardOneTimeTaskReminderMinutes'] as num?)?.toInt(),
  guardDailyTaskReminderMinutes: (json['guardDailyTaskReminderMinutes'] as num?)
      ?.toInt(),
  guardWeeklyTaskReminderMinutes:
      (json['guardWeeklyTaskReminderMinutes'] as num?)?.toInt(),
  siteOneTimeTaskReminderMinutes:
      (json['siteOneTimeTaskReminderMinutes'] as num?)?.toInt(),
  siteDailyTaskReminderMinutes: (json['siteDailyTaskReminderMinutes'] as num?)
      ?.toInt(),
  siteWeeklyTaskReminderMinutes: (json['siteWeeklyTaskReminderMinutes'] as num?)
      ?.toInt(),
  guardAssetReturnEnabled: json['guardAssetReturnEnabled'] as bool?,
  guardLeavePolicyVisible: json['guardLeavePolicyVisible'] as bool?,
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  companyDetails: json['companyDetails'] == null
      ? null
      : CompanyDetailsModel.fromJson(
          json['companyDetails'] as Map<String, dynamic>,
        ),
);

Map<String, dynamic> _$UpdateAttendanceSettingModelToJson(
  UpdateAttendanceSettingModel instance,
) => <String, dynamic>{
  'id': instance.id,
  'companyId': instance.companyId,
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
  'isDeleted': instance.isDeleted,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'companyDetails': instance.companyDetails,
};

CompanyDetailsModel _$CompanyDetailsModelFromJson(Map<String, dynamic> json) =>
    CompanyDetailsModel(
      name: json['name'] as String?,
      email: json['email'] as String?,
    );

Map<String, dynamic> _$CompanyDetailsModelToJson(
  CompanyDetailsModel instance,
) => <String, dynamic>{'name': instance.name, 'email': instance.email};
