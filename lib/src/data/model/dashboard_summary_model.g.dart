// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dashboard_summary_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DashboardSummaryModel _$DashboardSummaryModelFromJson(
  Map<String, dynamic> json,
) => DashboardSummaryModel(
  onTime: (json['onTime'] as num?)?.toInt(),
  notIn: (json['notIn'] as num?)?.toInt(),
  late: (json['late'] as num?)?.toInt(),
  onLeave: (json['onLeave'] as num?)?.toInt(),
  onDuty: (json['onDuty'] as num?)?.toInt(),
  pendingApprovals: (json['pendingApprovals'] as num?)?.toInt(),
  pendingApprovalsSiteSupervisors:
      (json['pendingApprovalsSiteSupervisors'] as num?)?.toInt(),
  pendingLeaveRequests: (json['pendingLeaveRequests'] as num?)?.toInt(),
  pendingLeaveRequestsSiteSupervisors:
      (json['pendingLeaveRequestsSiteSupervisors'] as num?)?.toInt(),
  pendingManualEntries: (json['pendingManualEntries'] as num?)?.toInt(),
  pendingManualEntriesSiteSupervisors:
      (json['pendingManualEntriesSiteSupervisors'] as num?)?.toInt(),
  pendingProfileRequests: (json['pendingProfileRequests'] as num?)?.toInt(),
  pendingEmployeeComplaints: (json['pendingEmployeeComplaints'] as num?)
      ?.toInt(),
  pendingSiteComplaints: (json['pendingSiteComplaints'] as num?)?.toInt(),
  pendingSiteManagementComplaints:
      (json['pendingSiteManagementComplaints'] as num?)?.toInt(),
  pendingSiteSupervisorComplaints:
      (json['pendingSiteSupervisorComplaints'] as num?)?.toInt(),
  pendingEmployeeSupportTickets: (json['pendingEmployeeSupportTickets'] as num?)
      ?.toInt(),
  pendingSiteSupportTickets: (json['pendingSiteSupportTickets'] as num?)
      ?.toInt(),
  pendingSiteManagementSupportTickets:
      (json['pendingSiteManagementSupportTickets'] as num?)?.toInt(),
  pendingSiteSupervisorSupportTickets:
      (json['pendingSiteSupervisorSupportTickets'] as num?)?.toInt(),
  pendingAdminSupportTickets: (json['pendingAdminSupportTickets'] as num?)
      ?.toInt(),
  pendingPenalties: (json['pendingPenalties'] as num?)?.toInt(),
  pendingPenaltiesSiteSupervisors:
      (json['pendingPenaltiesSiteSupervisors'] as num?)?.toInt(),
  pendingPenaltyAttendanceApprovals:
      (json['pendingPenaltyAttendanceApprovals'] as num?)?.toInt(),
  pendingPenaltyManualEntries: (json['pendingPenaltyManualEntries'] as num?)
      ?.toInt(),
  pendingMissedSelfieActions: (json['pendingMissedSelfieActions'] as num?)
      ?.toInt(),
  pendingAccountDeleteRequests: (json['pendingAccountDeleteRequests'] as num?)
      ?.toInt(),
  pendingAccountDeleteRequestsEmployee:
      (json['pendingAccountDeleteRequestsEmployee'] as num?)?.toInt(),
  pendingAccountDeleteRequestsSiteManagement:
      (json['pendingAccountDeleteRequestsSiteManagement'] as num?)?.toInt(),
  pendingAccountDeleteRequestsSiteSupervisor:
      (json['pendingAccountDeleteRequestsSiteSupervisor'] as num?)?.toInt(),
  pendingAccountDeleteRequestsCompanyRole:
      (json['pendingAccountDeleteRequestsCompanyRole'] as num?)?.toInt(),
  pendingSiteManagementIncidentReports:
      (json['pendingSiteManagementIncidentReports'] as num?)?.toInt(),
  pendingSiteSupervisorIncidentReports:
      (json['pendingSiteSupervisorIncidentReports'] as num?)?.toInt(),
  pendingGuardIncidentReports: (json['pendingGuardIncidentReports'] as num?)
      ?.toInt(),
  pendingSiteTasks: (json['pendingSiteTasks'] as num?)?.toInt(),
  pendingEmployeeTasks: (json['pendingEmployeeTasks'] as num?)?.toInt(),
);

Map<String, dynamic> _$DashboardSummaryModelToJson(
  DashboardSummaryModel instance,
) => <String, dynamic>{
  'onTime': instance.onTime,
  'notIn': instance.notIn,
  'late': instance.late,
  'onLeave': instance.onLeave,
  'onDuty': instance.onDuty,
  'pendingApprovals': instance.pendingApprovals,
  'pendingApprovalsSiteSupervisors': instance.pendingApprovalsSiteSupervisors,
  'pendingLeaveRequests': instance.pendingLeaveRequests,
  'pendingLeaveRequestsSiteSupervisors':
      instance.pendingLeaveRequestsSiteSupervisors,
  'pendingManualEntries': instance.pendingManualEntries,
  'pendingManualEntriesSiteSupervisors':
      instance.pendingManualEntriesSiteSupervisors,
  'pendingProfileRequests': instance.pendingProfileRequests,
  'pendingEmployeeComplaints': instance.pendingEmployeeComplaints,
  'pendingSiteComplaints': instance.pendingSiteComplaints,
  'pendingSiteManagementComplaints': instance.pendingSiteManagementComplaints,
  'pendingSiteSupervisorComplaints': instance.pendingSiteSupervisorComplaints,
  'pendingEmployeeSupportTickets': instance.pendingEmployeeSupportTickets,
  'pendingSiteSupportTickets': instance.pendingSiteSupportTickets,
  'pendingSiteManagementSupportTickets':
      instance.pendingSiteManagementSupportTickets,
  'pendingSiteSupervisorSupportTickets':
      instance.pendingSiteSupervisorSupportTickets,
  'pendingAdminSupportTickets': instance.pendingAdminSupportTickets,
  'pendingPenalties': instance.pendingPenalties,
  'pendingPenaltiesSiteSupervisors': instance.pendingPenaltiesSiteSupervisors,
  'pendingPenaltyAttendanceApprovals':
      instance.pendingPenaltyAttendanceApprovals,
  'pendingPenaltyManualEntries': instance.pendingPenaltyManualEntries,
  'pendingMissedSelfieActions': instance.pendingMissedSelfieActions,
  'pendingAccountDeleteRequests': instance.pendingAccountDeleteRequests,
  'pendingAccountDeleteRequestsEmployee':
      instance.pendingAccountDeleteRequestsEmployee,
  'pendingAccountDeleteRequestsSiteManagement':
      instance.pendingAccountDeleteRequestsSiteManagement,
  'pendingAccountDeleteRequestsSiteSupervisor':
      instance.pendingAccountDeleteRequestsSiteSupervisor,
  'pendingAccountDeleteRequestsCompanyRole':
      instance.pendingAccountDeleteRequestsCompanyRole,
  'pendingSiteManagementIncidentReports':
      instance.pendingSiteManagementIncidentReports,
  'pendingSiteSupervisorIncidentReports':
      instance.pendingSiteSupervisorIncidentReports,
  'pendingGuardIncidentReports': instance.pendingGuardIncidentReports,
  'pendingSiteTasks': instance.pendingSiteTasks,
  'pendingEmployeeTasks': instance.pendingEmployeeTasks,
};
