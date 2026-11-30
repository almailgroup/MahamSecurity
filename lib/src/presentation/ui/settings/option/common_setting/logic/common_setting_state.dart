import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/update_attendance_setting_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class CommonSettingState extends Equatable with FormzMixin {
  final int applyTo;
  final ExtraInput lateCheckInTime;
  final ExtraInput earlyCheckInAllowance;
  final ExtraInput earlyCheckOutTime;
  final ExtraInput profileUpdateThreshold;
  final ExtraInput accountDeleteThreshold;
  final ExtraInput leaveEscalationThreshold;
  final ExtraInput attendanceApprovalEscalationThreshold;
  final ExtraInput supportTicketReminder;
  final ExtraInput supportTicketEscalation;
  final ExtraInput complaintReminderMinutes;
  final ExtraInput complaintEscalationMinutes;
  final ExtraInput pendingLeaveReminderMinutes;
  final ExtraInput incidentReminderMinutes;
  final ExtraInput incidentAutoUnassignMinutes;
  final ExtraInput guardOneTimeTaskReminderMinutes;
  final ExtraInput guardDailyTaskReminderMinutes;
  final ExtraInput guardWeeklyTaskReminderMinutes;
  final ExtraInput siteOneTimeTaskReminderMinutes;
  final ExtraInput siteDailyTaskReminderMinutes;
  final ExtraInput siteWeeklyTaskReminderMinutes;
  final bool guardAssetReturnEnabled;
  final bool guardLeavePolicyVisible;
  final ProgressStatus<bool>? status;
  final UpdateAttendanceSettingModel? data;

  @override
  List<Object?> get props => [
    applyTo,
    lateCheckInTime,
    earlyCheckInAllowance,
    earlyCheckOutTime,
    profileUpdateThreshold,
    accountDeleteThreshold,
    leaveEscalationThreshold,
    attendanceApprovalEscalationThreshold,
    supportTicketReminder,
    supportTicketEscalation,
    complaintReminderMinutes,
    complaintEscalationMinutes,
    pendingLeaveReminderMinutes,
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
    status,
    data,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    earlyCheckInAllowance,
    profileUpdateThreshold,
    accountDeleteThreshold,
    leaveEscalationThreshold,
    attendanceApprovalEscalationThreshold,
    supportTicketReminder,
    supportTicketEscalation,
    complaintReminderMinutes,
    complaintEscalationMinutes,
    pendingLeaveReminderMinutes,
    incidentReminderMinutes,
    incidentAutoUnassignMinutes,
    guardOneTimeTaskReminderMinutes,
    guardDailyTaskReminderMinutes,
    guardWeeklyTaskReminderMinutes,
    siteOneTimeTaskReminderMinutes,
    siteDailyTaskReminderMinutes,
    siteWeeklyTaskReminderMinutes,
  ];

  const CommonSettingState({
    this.applyTo = 0,
    this.lateCheckInTime = const ExtraInput.pure(),
    this.earlyCheckInAllowance = const ExtraInput.pure(),
    this.earlyCheckOutTime = const ExtraInput.pure(),
    this.profileUpdateThreshold = const ExtraInput.pure(),
    this.accountDeleteThreshold = const ExtraInput.pure(),
    this.leaveEscalationThreshold = const ExtraInput.pure(),
    this.attendanceApprovalEscalationThreshold = const ExtraInput.pure(),
    this.supportTicketReminder = const ExtraInput.pure(),
    this.supportTicketEscalation = const ExtraInput.pure(),
    this.complaintReminderMinutes = const ExtraInput.pure(),
    this.complaintEscalationMinutes = const ExtraInput.pure(),
    this.pendingLeaveReminderMinutes = const ExtraInput.pure(),
    this.incidentReminderMinutes = const ExtraInput.pure(),
    this.incidentAutoUnassignMinutes = const ExtraInput.pure(),
    this.guardOneTimeTaskReminderMinutes = const ExtraInput.pure(),
    this.guardDailyTaskReminderMinutes = const ExtraInput.pure(),
    this.guardWeeklyTaskReminderMinutes = const ExtraInput.pure(),
    this.siteOneTimeTaskReminderMinutes = const ExtraInput.pure(),
    this.siteDailyTaskReminderMinutes = const ExtraInput.pure(),
    this.siteWeeklyTaskReminderMinutes = const ExtraInput.pure(),
    this.guardAssetReturnEnabled = false,
    this.guardLeavePolicyVisible = false,
    this.status,
    this.data,
  });

  CommonSettingState copyWith({
    int? applyTo,
    ExtraInput? lateCheckInTime,
    ExtraInput? earlyCheckInAllowance,
    ExtraInput? earlyCheckOutTime,
    ExtraInput? profileUpdateThreshold,
    ExtraInput? accountDeleteThreshold,
    ExtraInput? leaveEscalationThreshold,
    ExtraInput? attendanceApprovalEscalationThreshold,
    ExtraInput? supportTicketReminder,
    ExtraInput? supportTicketEscalation,
    ExtraInput? complaintReminderMinutes,
    ExtraInput? complaintEscalationMinutes,
    ExtraInput? pendingLeaveReminderMinutes,
    ExtraInput? incidentReminderMinutes,
    ExtraInput? incidentAutoUnassignMinutes,
    ExtraInput? guardOneTimeTaskReminderMinutes,
    ExtraInput? guardDailyTaskReminderMinutes,
    ExtraInput? guardWeeklyTaskReminderMinutes,
    ExtraInput? siteOneTimeTaskReminderMinutes,
    ExtraInput? siteDailyTaskReminderMinutes,
    ExtraInput? siteWeeklyTaskReminderMinutes,
    bool? guardAssetReturnEnabled,
    bool? guardLeavePolicyVisible,
    ProgressStatus<bool>? status,
    UpdateAttendanceSettingModel? data,
  }) {
    return CommonSettingState(
      applyTo: applyTo ?? this.applyTo,
      lateCheckInTime: lateCheckInTime ?? this.lateCheckInTime,
      earlyCheckInAllowance: earlyCheckInAllowance ?? this.earlyCheckInAllowance,
      earlyCheckOutTime: earlyCheckOutTime ?? this.earlyCheckOutTime,
      profileUpdateThreshold: profileUpdateThreshold ?? this.profileUpdateThreshold,
      accountDeleteThreshold: accountDeleteThreshold ?? this.accountDeleteThreshold,
      leaveEscalationThreshold: leaveEscalationThreshold ?? this.leaveEscalationThreshold,
      attendanceApprovalEscalationThreshold:
          attendanceApprovalEscalationThreshold ?? this.attendanceApprovalEscalationThreshold,
      supportTicketReminder: supportTicketReminder ?? this.supportTicketReminder,
      supportTicketEscalation: supportTicketEscalation ?? this.supportTicketEscalation,
      complaintReminderMinutes: complaintReminderMinutes ?? this.complaintReminderMinutes,
      complaintEscalationMinutes: complaintEscalationMinutes ?? this.complaintEscalationMinutes,
      pendingLeaveReminderMinutes: pendingLeaveReminderMinutes ?? this.pendingLeaveReminderMinutes,
      incidentReminderMinutes: incidentReminderMinutes ?? this.incidentReminderMinutes,
      incidentAutoUnassignMinutes: incidentAutoUnassignMinutes ?? this.incidentAutoUnassignMinutes,
      guardOneTimeTaskReminderMinutes: guardOneTimeTaskReminderMinutes ?? this.guardOneTimeTaskReminderMinutes,
      guardDailyTaskReminderMinutes: guardDailyTaskReminderMinutes ?? this.guardDailyTaskReminderMinutes,
      guardWeeklyTaskReminderMinutes: guardWeeklyTaskReminderMinutes ?? this.guardWeeklyTaskReminderMinutes,
      siteOneTimeTaskReminderMinutes: siteOneTimeTaskReminderMinutes ?? this.siteOneTimeTaskReminderMinutes,
      siteDailyTaskReminderMinutes: siteDailyTaskReminderMinutes ?? this.siteDailyTaskReminderMinutes,
      siteWeeklyTaskReminderMinutes: siteWeeklyTaskReminderMinutes ?? this.siteWeeklyTaskReminderMinutes,
      guardAssetReturnEnabled: guardAssetReturnEnabled ?? this.guardAssetReturnEnabled,
      guardLeavePolicyVisible: guardLeavePolicyVisible ?? this.guardLeavePolicyVisible,
      status: status ?? this.status,
      data: data ?? this.data,
    );
  }
}
