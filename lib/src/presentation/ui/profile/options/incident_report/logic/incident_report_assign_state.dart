import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/incident_assignment_history.dart';
import 'package:security_saas/src/utils/enum.dart';

class IncidentReportAssignState extends Equatable {
  const IncidentReportAssignState({
    this.assignType = 4,
    this.roles = const [],
    this.users = const [],
    this.sites = const [],
    this.selectedRole,
    this.selectedUserIds = const [],
    this.selectedSiteId = '',
    this.assignmentNotes = '',
    this.rolesLoading = false,
    this.usersLoading = false,
    this.sitesLoading = false,
    this.status = const ProgressStatus.initial(),
    this.history = const [],
    this.historyLoading = false,
  });

  final int assignType;
  final List<SupportRoleModel> roles;
  final List<SupportRoleUserModel> users;
  final List<SiteData> sites;
  final SupportRoleModel? selectedRole;
  final List<String> selectedUserIds;
  final String selectedSiteId;
  final String assignmentNotes;
  final bool rolesLoading;
  final bool usersLoading;
  final bool sitesLoading;
  final ProgressStatus<bool> status;
  final List<IncidentAssignmentHistory> history;
  final bool historyLoading;

  bool get submitting => status is ProgressStatusProcessing;

  bool get isSiteAssignment => assignType == UserType.siteManagement.value;

  bool canSubmit({required bool hasKnownSite}) {
    if (submitting) return false;
    if (isSiteAssignment) {
      return (hasKnownSite || selectedSiteId.isNotEmpty) && !sitesLoading;
    }
    return selectedRole != null && selectedUserIds.isNotEmpty && !usersLoading && !rolesLoading;
  }

  IncidentReportAssignState copyWith({
    int? assignType,
    List<SupportRoleModel>? roles,
    List<SupportRoleUserModel>? users,
    List<SiteData>? sites,
    SupportRoleModel? selectedRole,
    bool clearSelectedRole = false,
    List<String>? selectedUserIds,
    String? selectedSiteId,
    String? assignmentNotes,
    bool? rolesLoading,
    bool? usersLoading,
    bool? sitesLoading,
    ProgressStatus<bool>? status,
    List<IncidentAssignmentHistory>? history,
    bool? historyLoading,
  }) {
    return IncidentReportAssignState(
      assignType: assignType ?? this.assignType,
      roles: roles ?? this.roles,
      users: users ?? this.users,
      sites: sites ?? this.sites,
      selectedRole: clearSelectedRole ? null : (selectedRole ?? this.selectedRole),
      selectedUserIds: selectedUserIds ?? this.selectedUserIds,
      selectedSiteId: selectedSiteId ?? this.selectedSiteId,
      assignmentNotes: assignmentNotes ?? this.assignmentNotes,
      rolesLoading: rolesLoading ?? this.rolesLoading,
      usersLoading: usersLoading ?? this.usersLoading,
      sitesLoading: sitesLoading ?? this.sitesLoading,
      status: status ?? this.status,
      history: history ?? this.history,
      historyLoading: historyLoading ?? this.historyLoading,
    );
  }

  @override
  List<Object?> get props => [
    assignType,
    roles,
    users,
    sites,
    selectedRole,
    selectedUserIds,
    selectedSiteId,
    assignmentNotes,
    rolesLoading,
    usersLoading,
    sitesLoading,
    status,
    history,
    historyLoading,
  ];
}
