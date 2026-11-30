import 'package:flutter/material.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill_delta_from_html/parser/html_to_delta.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/repository/policy_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/data/services/network/request/policy_request.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';
import 'package:security_saas/src/data/services/network/response/policy_template_response.dart';
import 'package:security_saas/src/presentation/components/multi_language_content_field.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:vsc_quill_delta_to_html/vsc_quill_delta_to_html.dart';

import 'add_policy_state.dart';

base class AddPolicyCubit extends BaseCubit<AddPolicyState> {
  AddPolicyCubit({
    required PolicyRepository policyRepository,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
    PolicyResponse? editPolicy,
  })  : _policyRepository = policyRepository,
        _loadingHandler = loadingHandler,
        super(_buildInitialState(editPolicy)) {
    fetchTemplates();
    fetchRoles();
    // Listen to Quill changes for each language and update state.
    for (final code in kFormLanguageCodes) {
      state.contents[code]!.quillController.changes.listen((_) => _onDescriptionChanged(code));
    }
  }

  final PolicyRepository _policyRepository;
  final LoadingHandler _loadingHandler;

  // ── Initial state builder ──────────────────────────────────────────────────

  static PolicyLanguageContentInput _buildContentInput({
    required String title,
    required String description,
  }) {
    if (description.isEmpty) {
      return PolicyLanguageContentInput(
        title: ExtraInput.pure(title),
      );
    }
    try {
      final delta = HtmlToDelta().convert(description, transformTableAsEmbed: false);
      final document = quill.Document.fromDelta(delta);
      final controller = quill.QuillController(
        document: document,
        selection: const TextSelection.collapsed(offset: 0),
      );
      final plainText = document.toPlainText().trim();
      return PolicyLanguageContentInput(
        title: ExtraInput.pure(title),
        description: ExtraInput.pure(plainText),
        quillController: controller,
      );
    } catch (_) {
      return PolicyLanguageContentInput(title: ExtraInput.pure(title));
    }
  }

  static AddPolicyState _buildInitialState(PolicyResponse? editPolicy) {
    if (editPolicy == null) return AddPolicyState();

    final contents = <String, PolicyLanguageContentInput>{
      for (final code in kFormLanguageCodes)
        code: _buildContentInput(
          title: editPolicy.titleMap?[code.toUpperCase()] ??
              editPolicy.titleMap?[code] ??
              (code == 'en' ? (editPolicy.title ?? '') : ''),
          description: editPolicy.descMap?[code.toUpperCase()] ??
              editPolicy.descMap?[code] ??
              (code == 'en' ? (editPolicy.description ?? '') : ''),
        ),
    };

    return AddPolicyState(
      id: editPolicy.id ?? '',
      contents: contents,
      targetType: editPolicy.targetType != null
          ? PolicyTargetType.fromInt(editPolicy.targetType)
          : PolicyTargetType.company,
      roleCodes: editPolicy.roleCodes ?? const [],
      selectedRoleIds: (editPolicy.roleCodes ?? const []).any((code) => code.toLowerCase() == allRolesId)
          ? const [allRolesId]
          : const [],
      policyTemplate: editPolicy.policyTemplate ?? '',
    );
  }

  // ── Data fetchers ──────────────────────────────────────────────────────────

  Future<void> fetchTemplates() async {
    emit(state.copyWith(isLoadingTemplates: true));
    try {
      final templates = await _policyRepository.getPolicyTemplates(page: 1, limit: 50);
      PolicyTemplateResponse? matchedTemplate;
      if (state.policyTemplate.isNotEmpty && templates.isNotEmpty) {
        matchedTemplate = templates.firstWhere(
          (t) => t.id == state.policyTemplate || t.title == state.policyTemplate,
          orElse: () => templates.first,
        );
      }
      emit(state.copyWith(
        templates: templates,
        selectedTemplate: matchedTemplate,
        isLoadingTemplates: false,
      ));
    } catch (_) {
      emit(state.copyWith(isLoadingTemplates: false));
    }
  }

  Future<void> fetchRoles() async {
    emit(state.copyWith(rolesLoading: true));
    try {
      final roles = await _policyRepository.getPolicyRoles();
      emit(state.copyWith(
        rolesLoading: false,
        rolesList: roles,
        selectedRoleIds: _idsForCodes(state.roleCodes, roles),
      ));
    } catch (error, stackTrace) {
      emit(state.copyWith(rolesLoading: false));
      handleError(error, stackTrace);
    }
  }

  List<String> _idsForCodes(List<String> codes, List<SendNotificationRoleData> roles) {
    if (codes.any((code) => code.toLowerCase() == allRolesId)) return const [allRolesId];
    final ids = <String>[];
    for (final role in roles) {
      final keys = [role.id, role.roleCode, role.roleName]
          .whereType<String>()
          .map((value) => value.toLowerCase())
          .toSet();
      if (codes.any((code) => keys.contains(code.toLowerCase()))) {
        ids.add(role.id);
      }
    }
    return ids;
  }

  List<String> _codesForIds(List<String> ids, List<SendNotificationRoleData> roles) {
    if (ids.contains(allRolesId)) return const [allRolesId];
    return roles
        .where((role) => ids.contains(role.id))
        .map((role) {
          final code = role.roleCode?.trim();
          if (code != null && code.isNotEmpty) return code;
          final name = role.roleName?.trim();
          if (name != null && name.isNotEmpty) return name;
          return role.id;
        })
        .toList();
  }

  // ── Form actions ───────────────────────────────────────────────────────────

  void onTemplateSelected(PolicyTemplateResponse template) {
    final updatedContents = Map<String, PolicyLanguageContentInput>.from(state.contents);

    // Auto-fill English description from template if currently empty.
    final enContent = updatedContents['en']!;
    final enDescEmpty = enContent.description.value.trim().isEmpty;
    if (template.description != null && enDescEmpty) {
      try {
        final delta = HtmlToDelta().convert(template.description!, transformTableAsEmbed: false);
        final document = quill.Document.fromDelta(delta);
        final controller = quill.QuillController(
          document: document,
          selection: const TextSelection.collapsed(offset: 0),
        );
        final plainText = document.toPlainText().trim();
        updatedContents['en'] = enContent.copyWith(
          description: ExtraInput.pure(plainText),
          quillController: controller,
        );
      } catch (_) {}
    }

    emit(state.copyWith(
      selectedTemplate: template,
      policyTemplate: template.id ?? template.title ?? '',
      targetType: template.targetType != null
          ? PolicyTargetType.fromInt(template.targetType)
          : state.targetType,
      roleCodes: template.roleCodes ?? state.roleCodes,
      selectedRoleIds: _idsForCodes(template.roleCodes ?? state.roleCodes, state.rolesList),
      contents: updatedContents,
    ));
  }

  void onTitleChanged(String languageCode, String value) {
    final contents = Map<String, PolicyLanguageContentInput>.from(state.contents);
    contents[languageCode] = contents[languageCode]!.copyWith(
      title: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 5, maxLength: 150),
    );
    emit(state.copyWith(contents: contents));
  }

  void _onDescriptionChanged(String languageCode) {
    final contents = Map<String, PolicyLanguageContentInput>.from(state.contents);
    final current = contents[languageCode]!;
    final plainText = current.quillController.document.toPlainText().trim();
    contents[languageCode] = current.copyWith(
      description: ExtraInput.dirty(plainText, atleastOneLetter: true, minLength: 15, maxLength: 5000),
    );
    emit(state.copyWith(contents: contents));
  }

  void onTargetTypeChanged(PolicyTargetType value) {
    emit(state.copyWith(
      targetType: value,
      roleCodes: value == PolicyTargetType.company ? state.roleCodes : const [],
      selectedRoleIds: value == PolicyTargetType.company ? state.selectedRoleIds : const [],
    ));
    if (value == PolicyTargetType.company && state.rolesList.isEmpty && !state.rolesLoading) {
      fetchRoles();
    }
  }

  void onRolesChanged(List<String> roleIds) {
    final ids = roleIds.contains(allRolesId) ? const <String>[allRolesId] : roleIds;
    emit(state.copyWith(
      selectedRoleIds: ids,
      roleCodes: _codesForIds(ids, state.rolesList),
    ));
  }

  // ── Save ───────────────────────────────────────────────────────────────────

  Future<void> onSavePolicy() async {
    if (state.targetType == null) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      // Build title and description maps (html for desc via Quill).
      final titlePayload = <String, String>{};
      final descPayload = <String, String>{};
      for (final code in kFormLanguageCodes) {
        final content = state.contents[code]!;
        titlePayload[code.toUpperCase()] = content.title.value.trim();
        final deltaJson = content.quillController.document.toDelta().toJson();
        descPayload[code.toUpperCase()] =
            QuillDeltaToHtmlConverter(deltaJson, ConverterOptions.forEmail()).convert();
      }

      final result = await processRequest(
        () => _policyRepository.addUpdatePolicy(
          request: PolicyRequest(
            id: state.id,
            title: titlePayload,
            description: descPayload,
            targetType: state.targetType!.value,
            roleCodes: state.targetType == PolicyTargetType.company
                ? (state.selectedRoleIds.isEmpty ? state.roleCodes : _codesForIds(state.selectedRoleIds, state.rolesList))
                : const [],
            policyTemplate: state.policyTemplate,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    for (final content in state.contents.values) {
      content.quillController.dispose();
    }
    return super.close();
  }
}
