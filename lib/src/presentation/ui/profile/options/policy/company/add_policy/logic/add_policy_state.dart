import 'package:equatable/equatable.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/services/network/request/policy_request.dart';
import 'package:security_saas/src/data/services/network/response/policy_template_response.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

/// Id used to represent "All roles" when targeting a company's roles.
const String allRolesId = 'all';

/// The languages a policy must be filled in before it can be saved.
/// Lowercase keys to match the announcement/news/email pattern.
const List<String> policyFormLanguageCodes = ['en', 'ar', 'hi', 'ur'];

// ---------------------------------------------------------------------------
// Per-language content model (same pattern as NewsLanguageContentInput)
// ---------------------------------------------------------------------------

class PolicyLanguageContentInput extends Equatable {
  PolicyLanguageContentInput({
    this.title = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    quill.QuillController? quillController,
  }) : quillController = quillController ?? quill.QuillController.basic();

  final ExtraInput title;
  final ExtraInput description;
  final quill.QuillController quillController;

  bool get isValid => title.isValid && description.isValid;

  PolicyLanguageContentInput copyWith({
    ExtraInput? title,
    ExtraInput? description,
    quill.QuillController? quillController,
  }) {
    return PolicyLanguageContentInput(
      title: title ?? this.title,
      description: description ?? this.description,
      quillController: quillController ?? this.quillController,
    );
  }

  @override
  List<Object?> get props => [title, description, quillController];
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

final class AddPolicyState extends Equatable {
  AddPolicyState({
    this.id = '',
    Map<String, PolicyLanguageContentInput>? contents,
    this.targetType = PolicyTargetType.company,
    this.roleCodes = const [],
    this.selectedRoleIds = const [],
    this.rolesList = const [],
    this.rolesLoading = false,
    this.policyTemplate = '',
    this.selectedTemplate,
    this.templates = const [],
    this.isLoadingTemplates = false,
    this.status = const ProgressStatus.initial(),
  }) : contents = contents ?? {for (final code in policyFormLanguageCodes) code: PolicyLanguageContentInput()};

  final String id;
  final Map<String, PolicyLanguageContentInput> contents;

  /// Audience for this policy. New policies start as company.
  final PolicyTargetType? targetType;
  final List<String> roleCodes;
  final List<String> selectedRoleIds;
  final List<SendNotificationRoleData> rolesList;
  final bool rolesLoading;
  final String policyTemplate;
  final PolicyTemplateResponse? selectedTemplate;
  final List<PolicyTemplateResponse> templates;
  final bool isLoadingTemplates;
  final ProgressStatus<bool> status;

  // ── Computed getters ──────────────────────────────────────────────────────

  bool get isContentsValid => policyFormLanguageCodes.every((code) => contents[code]?.isValid ?? false);
  bool get isTargetTypeValid => targetType != null;
  bool get isRoleValid =>
      targetType == PolicyTargetType.company ? selectedRoleIds.isNotEmpty || roleCodes.isNotEmpty : true;
  bool get isValid => isContentsValid && isTargetTypeValid && isRoleValid;
  bool get isEditMode => id.isNotEmpty;

  /// Helper to get title map in uppercase keys for the API (EN, HI, AR, UR).
  Map<String, String> get titleMapForApi => {
    for (final code in policyFormLanguageCodes)
      code.toUpperCase(): contents[code]?.title.value.trim() ?? '',
  };

  /// Helper to get description map in uppercase keys for the API.
  Map<String, String> get descMapForApi => {
    for (final code in policyFormLanguageCodes)
      code.toUpperCase(): contents[code]?.description.value.trim() ?? '',
  };

  AddPolicyState copyWith({
    String? id,
    Map<String, PolicyLanguageContentInput>? contents,
    PolicyTargetType? targetType,
    List<String>? roleCodes,
    List<String>? selectedRoleIds,
    List<SendNotificationRoleData>? rolesList,
    bool? rolesLoading,
    String? policyTemplate,
    PolicyTemplateResponse? selectedTemplate,
    List<PolicyTemplateResponse>? templates,
    bool? isLoadingTemplates,
    ProgressStatus<bool>? status,
  }) {
    return AddPolicyState(
      id: id ?? this.id,
      contents: contents ?? this.contents,
      targetType: targetType ?? this.targetType,
      roleCodes: roleCodes ?? this.roleCodes,
      selectedRoleIds: selectedRoleIds ?? this.selectedRoleIds,
      rolesList: rolesList ?? this.rolesList,
      rolesLoading: rolesLoading ?? this.rolesLoading,
      policyTemplate: policyTemplate ?? this.policyTemplate,
      selectedTemplate: selectedTemplate ?? this.selectedTemplate,
      templates: templates ?? this.templates,
      isLoadingTemplates: isLoadingTemplates ?? this.isLoadingTemplates,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [
    id,
    contents,
    targetType,
    roleCodes,
    selectedRoleIds,
    rolesList,
    rolesLoading,
    policyTemplate,
    selectedTemplate,
    templates,
    isLoadingTemplates,
    status,
  ];
}
