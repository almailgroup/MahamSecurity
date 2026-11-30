import 'package:json_annotation/json_annotation.dart';

part 'update_attendance_setting_model.g.dart';

@JsonSerializable()
class UpdateAttendanceSettingModel {
  final String? id;
  final String? companyId;
  final int? type;
  final int? days;
  final int? applyTo;
  final int? lateCheckInTime;
  final int? earlyCheckInTime;
  final int? earlyCheckOutTime;
  final int? profileUpdateThreshold;
  final int? accountDeleteThreshold;
  final int? leaveEscalationThreshold;
  final int? attendanceApprovalEscalationThreshold;
  final int? supportTicketReminderInterval;
  final int? supportTicketEscalationInterval;
  final int? complaintReminderMinutes;
  final int? complaintEscalationMinutes;
  final int? leavePendingReminderIntervalMinutes;
  final int? incidentReminderMinutes;
  final int? incidentAutoUnassignMinutes;
  final int? guardOneTimeTaskReminderMinutes;
  final int? guardDailyTaskReminderMinutes;
  final int? guardWeeklyTaskReminderMinutes;
  final int? siteOneTimeTaskReminderMinutes;
  final int? siteDailyTaskReminderMinutes;
  final int? siteWeeklyTaskReminderMinutes;
  final bool? guardAssetReturnEnabled;
  final bool? guardLeavePolicyVisible;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final CompanyDetailsModel? companyDetails;

  UpdateAttendanceSettingModel({
    this.id,
    this.companyId,
    this.type,
    this.days,
    this.applyTo,
    this.lateCheckInTime,
    this.earlyCheckInTime,
    this.earlyCheckOutTime,
    this.profileUpdateThreshold,
    this.accountDeleteThreshold,
    this.leaveEscalationThreshold,
    this.attendanceApprovalEscalationThreshold,
    this.supportTicketReminderInterval,
    this.supportTicketEscalationInterval,
    this.complaintReminderMinutes,
    this.complaintEscalationMinutes,
    this.leavePendingReminderIntervalMinutes,
    this.incidentReminderMinutes,
    this.incidentAutoUnassignMinutes,
    this.guardOneTimeTaskReminderMinutes,
    this.guardDailyTaskReminderMinutes,
    this.guardWeeklyTaskReminderMinutes,
    this.siteOneTimeTaskReminderMinutes,
    this.siteDailyTaskReminderMinutes,
    this.siteWeeklyTaskReminderMinutes,
    this.guardAssetReturnEnabled,
    this.guardLeavePolicyVisible,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.companyDetails,
  });

  factory UpdateAttendanceSettingModel.fromJson(Map<String, dynamic> json) =>
      _$UpdateAttendanceSettingModelFromJson(json);

  Map<String, dynamic> toJson() => _$UpdateAttendanceSettingModelToJson(this);
}

@JsonSerializable()
class CompanyDetailsModel {
  final String? name;
  final String? email;

  CompanyDetailsModel({this.name, this.email});

  factory CompanyDetailsModel.fromJson(Map<String, dynamic> json) => _$CompanyDetailsModelFromJson(json);

  Map<String, dynamic> toJson() => _$CompanyDetailsModelToJson(this);
}
