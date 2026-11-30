import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/send_notification_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/request/send_notification_request.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/logic/send_notification_form_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class SendNotificationFormCubit extends BaseCubit<SendNotificationFormState> {
  SendNotificationFormCubit({
    required SendNotificationRepository sendNotificationRepository,
    required GuardRepository guardRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required LoadingHandler loadingHandler,
  }) : _sendNotificationRepository = sendNotificationRepository,
       _guardRepository = guardRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       _loadingHandler = loadingHandler,
       super(SendNotificationFormState()) {
    fetchRoles();
  }

  final SendNotificationRepository _sendNotificationRepository;
  final GuardRepository _guardRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final LoadingHandler _loadingHandler;

  void onTargetTypeChanged(SendTargetType targetType) {
    if (targetType == state.targetType) return;
    emit(state.copyWith(targetType: targetType, selectedSiteIds: const []));
    if (targetType == SendTargetType.siteManagement && state.sitesList.isEmpty && !state.sitesLoading) {
      fetchSites();
    }
    if (targetType == SendTargetType.siteSupervisor && state.supervisorsList.isEmpty && !state.supervisorsLoading) {
      fetchSupervisors();
    }
    if (targetType == SendTargetType.company && state.rolesList.isEmpty && !state.rolesLoading) {
      fetchRoles();
    }
    if (targetType == SendTargetType.guard && state.guardsList.isEmpty && !state.guardsLoading) {
      fetchGuards();
    }
  }

  List<String> _resolveRoleCodes() {
    return state.rolesList
        .where((role) => state.selectedRoleIds.contains(role.id))
        .map((role) => role.roleCode ?? role.id)
        .toList();
  }

  Future<void> fetchRoles() async {
    emit(state.copyWith(rolesLoading: true));
    try {
      final result = await processRequest(_sendNotificationRepository.getSendNotificationRoles);
      emit(state.copyWith(rolesLoading: false, rolesList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(rolesLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> fetchSites() async {
    emit(state.copyWith(sitesLoading: true));
    try {
      final result = await processRequest(_sendNotificationRepository.getSendNotificationSites);
      emit(state.copyWith(sitesLoading: false, sitesList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(sitesLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> fetchSupervisors() async {
    emit(state.copyWith(supervisorsLoading: true));
    try {
      final result = await processRequest(() => _siteSupervisorRepository.fetchList(page: 0));
      emit(state.copyWith(supervisorsLoading: false, supervisorsList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(supervisorsLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> fetchGuards() async {
    emit(state.copyWith(guardsLoading: true));
    try {
      final result = await processRequest(() => _guardRepository.getGuardList(page: 0, isActive: 1));
      emit(state.copyWith(guardsLoading: false, guardsList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(guardsLoading: false));
      handleError(error, stackTrace);
    }
  }

  void onRolesChanged(List<String> roleIds) => emit(state.copyWith(selectedRoleIds: roleIds));

  void onSitesChanged(List<String> siteIds) => emit(state.copyWith(selectedSiteIds: siteIds));

  void onGuardsChanged(List<String> guardIds) => emit(state.copyWith(selectedGuardIds: guardIds));

  void onTitleChanged(String languageCode, String value) {
    final contents = Map<String, LanguageContentInput>.from(state.contents);
    final current = contents[languageCode] ?? const LanguageContentInput();
    contents[languageCode] = current.copyWith(
      title: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 5, maxLength: 150),
    );
    emit(state.copyWith(contents: contents));
  }

  void onDescriptionChanged(String languageCode, String value) {
    final contents = Map<String, LanguageContentInput>.from(state.contents);
    final current = contents[languageCode] ?? const LanguageContentInput();
    contents[languageCode] = current.copyWith(
      description: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 10, maxLength: 500),
    );
    emit(state.copyWith(contents: contents));
  }

  Future<void> submit() async {
    if (!state.isValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final contentsPayload = {
        for (final code in sendNotificationLanguageCodes)
          code: SendNotificationContentData(
            title: state.contents[code]!.title.value.trim(),
            description: state.contents[code]!.description.value.trim(),
          ),
      };
      final request = SendNotificationRequest(
        targetType: state.targetType.value,
        roleIds: state.targetType == SendTargetType.company ? _resolveRoleCodes() : null,
        siteIds: state.targetType.usesSiteIds ? state.selectedSiteIds : null,
        guardIds: state.targetType == SendTargetType.guard ? state.selectedGuardIds : null,
        contents: contentsPayload,
      );
      final result =
          await processRequest(
            () => _sendNotificationRepository.sendNotification(request),
            loadingHandler: _loadingHandler.handleLoading,
          ) ??
          false;
      if (result) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
