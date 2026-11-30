import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_assign_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class IncidentReportAssignCubit extends BaseCubit<IncidentReportAssignState> {
  IncidentReportAssignCubit({
    required TaskRepository taskRepository,
    required CompanyRepository companyRepository,
    required IncidentReportResponseData report,
  }) : _taskRepository = taskRepository,
       _companyRepository = companyRepository,
       _report = report,
       super(
         IncidentReportAssignState(
           assignType: report.assignType == UserType.siteManagement.value
               ? UserType.siteManagement.value
               : UserType.companyRole.value,
         ),
       );

  final TaskRepository _taskRepository;
  final CompanyRepository _companyRepository;
  final IncidentReportResponseData _report;

  String get knownSiteId => _report.siteId?.id?.trim() ?? '';

  String get knownSiteName => _report.siteId?.name.trim() ?? '';

  bool get hasKnownSite => knownSiteId.isNotEmpty;

  Future<void> loadRoles() async {
    if (state.roles.isNotEmpty || state.rolesLoading) return;
    emit(state.copyWith(rolesLoading: true));
    try {
      final roles = await processRequest(_taskRepository.getIncidentReportRolesList);
      emit(state.copyWith(rolesLoading: false, roles: roles ?? []));
    } catch (error, stackTrace) {
      emit(state.copyWith(rolesLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> loadSites() async {
    if (hasKnownSite || state.sites.isNotEmpty || state.sitesLoading) return;
    emit(state.copyWith(sitesLoading: true));
    try {
      final sites = await processRequest(() => _companyRepository.getSiteList(page: 0, limit: 0, isActive: 1));
      emit(state.copyWith(sitesLoading: false, sites: sites ?? []));
    } catch (error, stackTrace) {
      emit(state.copyWith(sitesLoading: false));
      handleError(error, stackTrace);
    }
  }

  void setAssignType(int assignType) {
    if (state.assignType == assignType) return;
    final isSite = assignType == UserType.siteManagement.value;
    emit(
      state.copyWith(
        assignType: assignType,
        clearSelectedRole: isSite,
        selectedUserIds: const [],
        users: const [],
        selectedSiteId: '',
      ),
    );
    if (isSite) {
      loadSites();
    } else if (state.roles.isEmpty) {
      loadRoles();
    }
  }

  void onSiteSelected(SiteData? site) {
    emit(state.copyWith(selectedSiteId: site?.id ?? ''));
  }

  Future<void> onRoleSelected(SupportRoleModel? role) async {
    if (role == null) return;
    emit(
      state.copyWith(
        selectedRole: role,
        selectedUserIds: [],
        users: [],
        usersLoading: true,
      ),
    );
    try {
      final users = await processRequest(
        () => _taskRepository.getIncidentReportRoleUsersList(roleId: role.id ?? ''),
      );
      emit(state.copyWith(usersLoading: false, users: users ?? []));
    } catch (error, stackTrace) {
      emit(state.copyWith(usersLoading: false));
      handleError(error, stackTrace);
    }
  }

  void toggleUser(String userId) {
    final current = List<String>.from(state.selectedUserIds);
    if (current.contains(userId)) {
      current.remove(userId);
    } else {
      current.add(userId);
    }
    emit(state.copyWith(selectedUserIds: current));
  }

  void onNotesChanged(String value) {
    emit(state.copyWith(assignmentNotes: value));
  }

  Future<void> submit() async {
    if (!state.canSubmit(hasKnownSite: hasKnownSite)) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final bool? result;
      if (state.isSiteAssignment) {
        final siteId = hasKnownSite ? knownSiteId : state.selectedSiteId;
        result = await processRequest(
          () => _taskRepository.assignIncidentReport(
            incidentReportId: _report.id ?? '',
            assignType: UserType.siteManagement.value,
            assignToSiteManagementId: siteId,
            assignmentNotes: state.assignmentNotes.trim().isEmpty ? null : state.assignmentNotes.trim(),
          ),
        );
      } else {
        final role = state.selectedRole;
        final roleCode = (role?.roleCode?.isNotEmpty == true ? role?.roleCode : role?.roleName) ?? role?.roleName;
        if (roleCode == null || state.selectedUserIds.isEmpty) {
          emit(state.copyWith(status: const ProgressStatus.initial()));
          return;
        }
        result = await processRequest(
          () => _taskRepository.assignIncidentReport(
            incidentReportId: _report.id ?? '',
            assignType: UserType.companyRole.value,
            roleCode: roleCode,
            assignToRoleId: role?.id,
            assignToUserIds: state.selectedUserIds,
            assignmentNotes: state.assignmentNotes.trim().isEmpty ? null : state.assignmentNotes.trim(),
          ),
        );
      }
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(status: const ProgressStatus.initial()));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> loadHistory() async {
    final id = _report.id;
    if (id == null || id.isEmpty) return;
    emit(state.copyWith(historyLoading: true));
    try {
      final history = await processRequest(
        () => _taskRepository.getIncidentAssignmentHistory(incidentReportId: id),
      );
      emit(state.copyWith(historyLoading: false, history: history ?? []));
    } catch (error, stackTrace) {
      emit(state.copyWith(historyLoading: false));
      handleError(error, stackTrace);
    }
  }
}
