import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/network/request/send_notification_request.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

/// The languages a broadcast notification must be filled in before it can be sent.
const List<String> sendNotificationLanguageCodes = ['en', 'hi', 'ar', 'ur'];

class LanguageContentInput extends Equatable {
  const LanguageContentInput({this.title = const ExtraInput.pure(), this.description = const ExtraInput.pure()});

  final ExtraInput title;
  final ExtraInput description;

  bool get isValid => title.isValid && description.isValid;

  LanguageContentInput copyWith({ExtraInput? title, ExtraInput? description}) {
    return LanguageContentInput(title: title ?? this.title, description: description ?? this.description);
  }

  @override
  List<Object?> get props => [title, description];
}

final class SendNotificationFormState extends Equatable {
  SendNotificationFormState({
    this.targetType = SendTargetType.company,
    Map<String, LanguageContentInput>? contents,
    this.selectedRoleIds = const [],
    this.selectedSiteIds = const [],
    this.selectedGuardIds = const [],
    this.rolesList = const [],
    this.sitesList = const [],
    this.supervisorsList = const [],
    this.guardsList = const [],
    this.rolesLoading = false,
    this.sitesLoading = false,
    this.supervisorsLoading = false,
    this.guardsLoading = false,
    this.status = const ProgressStatus.initial(),
  }) : contents = contents ?? {for (final code in sendNotificationLanguageCodes) code: const LanguageContentInput()};

  final SendTargetType targetType;
  final Map<String, LanguageContentInput> contents;
  final List<String> selectedRoleIds;
  final List<String> selectedSiteIds;
  final List<String> selectedGuardIds;
  final List<SendNotificationRoleData> rolesList;
  final List<SiteData> sitesList;
  final List<SiteSupervisorListItem> supervisorsList;
  final List<GuardResponseData> guardsList;
  final bool rolesLoading;
  final bool sitesLoading;
  final bool supervisorsLoading;
  final bool guardsLoading;
  final ProgressStatus<bool> status;

  bool get isContentsValid => sendNotificationLanguageCodes.every((code) => contents[code]?.isValid ?? false);

  bool get isTargetSelectionValid {
    switch (targetType) {
      case SendTargetType.company:
        return selectedRoleIds.isNotEmpty;
      case SendTargetType.siteManagement:
      case SendTargetType.siteSupervisor:
        return selectedSiteIds.isNotEmpty;
      case SendTargetType.guard:
        return selectedGuardIds.isNotEmpty;
    }
  }

  bool get isValid => isContentsValid && isTargetSelectionValid;

  SendNotificationFormState copyWith({
    SendTargetType? targetType,
    Map<String, LanguageContentInput>? contents,
    List<String>? selectedRoleIds,
    List<String>? selectedSiteIds,
    List<String>? selectedGuardIds,
    List<SendNotificationRoleData>? rolesList,
    List<SiteData>? sitesList,
    List<SiteSupervisorListItem>? supervisorsList,
    List<GuardResponseData>? guardsList,
    bool? rolesLoading,
    bool? sitesLoading,
    bool? supervisorsLoading,
    bool? guardsLoading,
    ProgressStatus<bool>? status,
  }) {
    return SendNotificationFormState(
      targetType: targetType ?? this.targetType,
      contents: contents ?? this.contents,
      selectedRoleIds: selectedRoleIds ?? this.selectedRoleIds,
      selectedSiteIds: selectedSiteIds ?? this.selectedSiteIds,
      selectedGuardIds: selectedGuardIds ?? this.selectedGuardIds,
      rolesList: rolesList ?? this.rolesList,
      sitesList: sitesList ?? this.sitesList,
      supervisorsList: supervisorsList ?? this.supervisorsList,
      guardsList: guardsList ?? this.guardsList,
      rolesLoading: rolesLoading ?? this.rolesLoading,
      sitesLoading: sitesLoading ?? this.sitesLoading,
      supervisorsLoading: supervisorsLoading ?? this.supervisorsLoading,
      guardsLoading: guardsLoading ?? this.guardsLoading,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [
    targetType,
    contents,
    selectedRoleIds,
    selectedSiteIds,
    selectedGuardIds,
    rolesList,
    sitesList,
    supervisorsList,
    guardsList,
    rolesLoading,
    sitesLoading,
    supervisorsLoading,
    guardsLoading,
    status,
  ];
}
