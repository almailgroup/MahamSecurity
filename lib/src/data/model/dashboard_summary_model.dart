import 'package:json_annotation/json_annotation.dart';

part 'dashboard_summary_model.g.dart';

@JsonSerializable(explicitToJson: true)
class DashboardSummaryModel {
  @JsonKey(name: 'onTime')
  final int? onTime;
  
  @JsonKey(name: 'notIn')
  final int? notIn;
  
  @JsonKey(name: 'late')
  final int? late;
  
  @JsonKey(name: 'onLeave')
  final int? onLeave;
  
  @JsonKey(name: 'onDuty')
  final int? onDuty;
  
  @JsonKey(name: 'pendingApprovals')
  final int? pendingApprovals;

  @JsonKey(name: 'pendingApprovalsSiteSupervisors')
  final int? pendingApprovalsSiteSupervisors;
  
  @JsonKey(name: 'pendingLeaveRequests')
  final int? pendingLeaveRequests;

  @JsonKey(name: 'pendingLeaveRequestsSiteSupervisors')
  final int? pendingLeaveRequestsSiteSupervisors;
  
  @JsonKey(name: 'pendingManualEntries')
  final int? pendingManualEntries;

  @JsonKey(name: 'pendingManualEntriesSiteSupervisors')
  final int? pendingManualEntriesSiteSupervisors;
  
  @JsonKey(name: 'pendingProfileRequests')
  final int? pendingProfileRequests;
  
  @JsonKey(name: 'pendingEmployeeComplaints')
  final int? pendingEmployeeComplaints;
  
  @JsonKey(name: 'pendingSiteComplaints')
  final int? pendingSiteComplaints;

  @JsonKey(name: 'pendingSiteManagementComplaints')
  final int? pendingSiteManagementComplaints;

  @JsonKey(name: 'pendingSiteSupervisorComplaints')
  final int? pendingSiteSupervisorComplaints;
  
  @JsonKey(name: 'pendingEmployeeSupportTickets')
  final int? pendingEmployeeSupportTickets;
  
  @JsonKey(name: 'pendingSiteSupportTickets')
  final int? pendingSiteSupportTickets;

  @JsonKey(name: 'pendingSiteManagementSupportTickets')
  final int? pendingSiteManagementSupportTickets;

  @JsonKey(name: 'pendingSiteSupervisorSupportTickets')
  final int? pendingSiteSupervisorSupportTickets;
  
  @JsonKey(name: 'pendingAdminSupportTickets')
  final int? pendingAdminSupportTickets;
  
  @JsonKey(name: 'pendingPenalties')
  final int? pendingPenalties;

  @JsonKey(name: 'pendingPenaltiesSiteSupervisors')
  final int? pendingPenaltiesSiteSupervisors;
  
  @JsonKey(name: 'pendingPenaltyAttendanceApprovals')
  final int? pendingPenaltyAttendanceApprovals;
  
  @JsonKey(name: 'pendingPenaltyManualEntries')
  final int? pendingPenaltyManualEntries;
  
  @JsonKey(name: 'pendingMissedSelfieActions')
  final int? pendingMissedSelfieActions;
  
  @JsonKey(name: 'pendingAccountDeleteRequests')
  final int? pendingAccountDeleteRequests;

  @JsonKey(name: 'pendingAccountDeleteRequestsEmployee')
  final int? pendingAccountDeleteRequestsEmployee;

  @JsonKey(name: 'pendingAccountDeleteRequestsSiteManagement')
  final int? pendingAccountDeleteRequestsSiteManagement;

  @JsonKey(name: 'pendingAccountDeleteRequestsSiteSupervisor')
  final int? pendingAccountDeleteRequestsSiteSupervisor;

  @JsonKey(name: 'pendingAccountDeleteRequestsCompanyRole')
  final int? pendingAccountDeleteRequestsCompanyRole;
  
  @JsonKey(name: 'pendingSiteManagementIncidentReports')
  final int? pendingSiteManagementIncidentReports;

  @JsonKey(name: 'pendingSiteSupervisorIncidentReports')
  final int? pendingSiteSupervisorIncidentReports;
  
  @JsonKey(name: 'pendingGuardIncidentReports')
  final int? pendingGuardIncidentReports;
  
  @JsonKey(name: 'pendingSiteTasks')
  final int? pendingSiteTasks;
  
  @JsonKey(name: 'pendingEmployeeTasks')
  final int? pendingEmployeeTasks;

  const DashboardSummaryModel({
    this.onTime,
    this.notIn,
    this.late,
    this.onLeave,
    this.onDuty,
    this.pendingApprovals,
    this.pendingApprovalsSiteSupervisors,
    this.pendingLeaveRequests,
    this.pendingLeaveRequestsSiteSupervisors,
    this.pendingManualEntries,
    this.pendingManualEntriesSiteSupervisors,
    this.pendingProfileRequests,
    this.pendingEmployeeComplaints,
    this.pendingSiteComplaints,
    this.pendingSiteManagementComplaints,
    this.pendingSiteSupervisorComplaints,
    this.pendingEmployeeSupportTickets,
    this.pendingSiteSupportTickets,
    this.pendingSiteManagementSupportTickets,
    this.pendingSiteSupervisorSupportTickets,
    this.pendingAdminSupportTickets,
    this.pendingPenalties,
    this.pendingPenaltiesSiteSupervisors,
    this.pendingPenaltyAttendanceApprovals,
    this.pendingPenaltyManualEntries,
    this.pendingMissedSelfieActions,
    this.pendingAccountDeleteRequests,
    this.pendingAccountDeleteRequestsEmployee,
    this.pendingAccountDeleteRequestsSiteManagement,
    this.pendingAccountDeleteRequestsSiteSupervisor,
    this.pendingAccountDeleteRequestsCompanyRole,
    this.pendingSiteManagementIncidentReports,
    this.pendingSiteSupervisorIncidentReports,
    this.pendingGuardIncidentReports,
    this.pendingSiteTasks,
    this.pendingEmployeeTasks,
  });

  factory DashboardSummaryModel.fromJson(Map<String, dynamic> json) =>
      _$DashboardSummaryModelFromJson(json);

  Map<String, dynamic> toJson() => _$DashboardSummaryModelToJson(this);

  /// Employee + site supervisor, matching the web sidebar badge.
  int get pendingApprovalsCount => (pendingApprovals ?? 0) + (pendingApprovalsSiteSupervisors ?? 0);

  int get pendingLeaveRequestsCount => (pendingLeaveRequests ?? 0) + (pendingLeaveRequestsSiteSupervisors ?? 0);

  int get pendingManualEntriesCount => (pendingManualEntries ?? 0) + (pendingManualEntriesSiteSupervisors ?? 0);

  int get pendingPenaltiesCount => (pendingPenalties ?? 0) + (pendingPenaltiesSiteSupervisors ?? 0);

  int get pendingAttendanceMenuCount => pendingApprovalsCount + pendingManualEntriesCount;
  int get pendingSiteManagementComplaintsCount => pendingSiteManagementComplaints ?? pendingSiteComplaints ?? 0;

  int get pendingSiteSupervisorComplaintsCount => pendingSiteSupervisorComplaints ?? 0;

  int get pendingComplaintsMenuCount =>
      (pendingEmployeeComplaints ?? 0) +
      ((pendingSiteManagementComplaints != null || pendingSiteSupervisorComplaints != null)
          ? pendingSiteManagementComplaintsCount + pendingSiteSupervisorComplaintsCount
          : (pendingSiteComplaints ?? 0));
  int get pendingIncidentReportsMenuCount =>
      (pendingSiteManagementIncidentReports ?? 0) +
      (pendingSiteSupervisorIncidentReports ?? 0) +
      (pendingGuardIncidentReports ?? 0);
  int get pendingTasksMenuCount => (pendingSiteTasks ?? 0) + (pendingEmployeeTasks ?? 0);
  int get pendingSiteManagementSupportTicketsCount =>
      pendingSiteManagementSupportTickets ?? pendingSiteSupportTickets ?? 0;

  int get pendingSiteSupervisorSupportTicketsCount => pendingSiteSupervisorSupportTickets ?? 0;

  int get pendingSiteTicketsBadgeCount =>
      (pendingSiteManagementSupportTickets != null || pendingSiteSupervisorSupportTickets != null)
      ? pendingSiteManagementSupportTicketsCount + pendingSiteSupervisorSupportTicketsCount
      : (pendingSiteSupportTickets ?? 0);

  int get pendingSupportTicketsMenuCount => (pendingEmployeeSupportTickets ?? 0) + pendingSiteTicketsBadgeCount;
  int get pendingEmployeeRequestsMenuCount => (pendingProfileRequests ?? 0) + (pendingAccountDeleteRequests ?? 0);
  int get pendingPenaltiesMenuCount =>
      pendingPenaltiesCount + (pendingPenaltyAttendanceApprovals ?? 0) + (pendingPenaltyManualEntries ?? 0);
}
