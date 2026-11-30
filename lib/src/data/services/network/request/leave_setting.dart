import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'leave_setting.g.dart';

@JsonSerializable()
class LeaveSettingRequest extends Equatable {
  const LeaveSettingRequest({this.annualPaidLeave, this.annualCompOffsLeave, this.annualFloaterLeave});

  final double? annualPaidLeave;
  final double? annualCompOffsLeave;
  final double? annualFloaterLeave;

  @override
  List<Object?> get props => [annualPaidLeave, annualCompOffsLeave, annualFloaterLeave];

  factory LeaveSettingRequest.fromJson(Map<String, dynamic> json) => _$LeaveSettingRequestFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveSettingRequestToJson(this);
}

@JsonSerializable()
class UpdateAttendanceSettingRequest extends Equatable {
  const UpdateAttendanceSettingRequest({
    required this.type,
    required this.days,
    required this.applyTo,
    required this.lateCheckInTime,
    required this.earlyCheckInTime,
    required this.earlyCheckOutTime,
    required this.profileUpdateThreshold,
    required this.accountDeleteThreshold,
    required this.leaveEscalationThreshold,
    required this.attendanceApprovalEscalationThreshold,
    required this.supportTicketReminderInterval,
    required this.supportTicketEscalationInterval,
    required this.complaintReminderMinutes,
    required this.complaintEscalationMinutes,
    required this.leavePendingReminderIntervalMinutes,
    required this.incidentReminderMinutes,
    required this.incidentAutoUnassignMinutes,
    required this.guardOneTimeTaskReminderMinutes,
    required this.guardDailyTaskReminderMinutes,
    required this.guardWeeklyTaskReminderMinutes,
    required this.siteOneTimeTaskReminderMinutes,
    required this.siteDailyTaskReminderMinutes,
    required this.siteWeeklyTaskReminderMinutes,
    required this.guardAssetReturnEnabled,
    required this.guardLeavePolicyVisible,
  });

  factory UpdateAttendanceSettingRequest.fromJson(Map<String, dynamic> json) => _$UpdateAttendanceSettingRequestFromJson(json);

  final int type;
  final int days;
  final int applyTo;
  final int lateCheckInTime;
  final int earlyCheckInTime;
  final int earlyCheckOutTime;
  final int profileUpdateThreshold;
  final int accountDeleteThreshold;
  final int leaveEscalationThreshold;
  final int attendanceApprovalEscalationThreshold;
  final int supportTicketReminderInterval;
  final int supportTicketEscalationInterval;
  final int complaintReminderMinutes;
  final int complaintEscalationMinutes;
  final int leavePendingReminderIntervalMinutes;
  final int incidentReminderMinutes;
  final int incidentAutoUnassignMinutes;
  final int guardOneTimeTaskReminderMinutes;
  final int guardDailyTaskReminderMinutes;
  final int guardWeeklyTaskReminderMinutes;
  final int siteOneTimeTaskReminderMinutes;
  final int siteDailyTaskReminderMinutes;
  final int siteWeeklyTaskReminderMinutes;
  final bool guardAssetReturnEnabled;
  final bool guardLeavePolicyVisible;

  @override
  List<Object?> get props => [
    type,
    days,
    applyTo,
    lateCheckInTime,
    earlyCheckInTime,
    earlyCheckOutTime,
    profileUpdateThreshold,
    accountDeleteThreshold,
    leaveEscalationThreshold,
    attendanceApprovalEscalationThreshold,
    supportTicketReminderInterval,
    supportTicketEscalationInterval,
    complaintReminderMinutes,
    complaintEscalationMinutes,
    leavePendingReminderIntervalMinutes,
    incidentReminderMinutes,
    incidentAutoUnassignMinutes,
    guardOneTimeTaskReminderMinutes,
    guardDailyTaskReminderMinutes,
    guardWeeklyTaskReminderMinutes,
    siteOneTimeTaskReminderMinutes,
    siteDailyTaskReminderMinutes,
    siteWeeklyTaskReminderMinutes,
    guardAssetReturnEnabled,
    guardLeavePolicyVisible,
  ];

  Map<String, dynamic> toJson() => _$UpdateAttendanceSettingRequestToJson(this);
}
