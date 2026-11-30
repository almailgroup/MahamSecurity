import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/repository/policy_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/data/services/network/request/policy_request.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';
import 'package:security_saas/src/data/services/network/response/policy_template_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/add_policy_cubit.dart';
import 'logic/add_policy_state.dart';

// ---------------------------------------------------------------------------
// Public entry widget
// ---------------------------------------------------------------------------

class AddPolicyView extends StatelessWidget {
  const AddPolicyView({super.key, this.editPolicy});

  final PolicyResponse? editPolicy;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddPolicyCubit(
        policyRepository: RepositoryProvider.of<PolicyRepository>(context),
        userRepository: RepositoryProvider.of<UserRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        editPolicy: editPolicy,
      ),
      child: BlocListener<AddPolicyCubit, AddPolicyState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: (context, state) {
          if (state.status case ProgressStatusSuccess<bool>()) {
            final l10n = context.localizations;
            showSuccessMessage(
              context: context,
              content: state.isEditMode ? l10n.updatedSuccessfully : l10n.createdSuccessfully,
            );
            if (context.mounted) context.pop(true);
          }
        },
        child: const _AddPolicyBody(),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Body — owns TabControllers + TextEditingController for title
// ---------------------------------------------------------------------------

class _AddPolicyBody extends StatefulWidget {
  const _AddPolicyBody();

  @override
  State<_AddPolicyBody> createState() => _AddPolicyBodyState();
}

class _AddPolicyBodyState extends State<_AddPolicyBody> with TickerProviderStateMixin {
  late final TabController _titleTabController;
  late final TabController _descTabController;
  late final TextEditingController _titleController;
  late final FocusNode _descFocusNode;
  late String _currentTitleLangCode;
  late String _currentDescLangCode;

  @override
  void initState() {
    super.initState();
    _currentTitleLangCode = kFormLanguageCodes.first;
    _currentDescLangCode = kFormLanguageCodes.first;
    _titleTabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    _descTabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    _titleController = TextEditingController();
    _descFocusNode = FocusNode();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _syncTitle(context.read<AddPolicyCubit>().state);
    });
  }

  @override
  void dispose() {
    _titleTabController.dispose();
    _descTabController.dispose();
    _titleController.dispose();
    _descFocusNode.dispose();
    super.dispose();
  }

  void _syncTitle(AddPolicyState state) {
    _titleController.text = state.contents[_currentTitleLangCode]?.title.value ?? '';
  }

  void _onTitleLanguageChanged(String langCode) {
    setState(() {
      _currentTitleLangCode = langCode;
      _currentDescLangCode = langCode;
      _syncTitle(context.read<AddPolicyCubit>().state);
    });
  }

  void _onDescLanguageChanged(String langCode) {
    setState(() => _currentDescLangCode = langCode);
  }

  String? _titleErrorFor(String langCode, AddPolicyState state) {
    final content = state.contents[langCode];
    if (content == null) return null;
    if (content.title.isPure || content.title.error == null) return null;
    final l10n = context.localizations;
    final langName = kLanguageFullNames[langCode] ?? langCode.toUpperCase();
    if (content.title.error == ExtraInputError.minLength) {
      return l10n.titleMinLengthParam(langName);
    }
    return content.title.getErrorMessage(context);
  }

  String? _descErrorFor(String langCode, AddPolicyState state) {
    final content = state.contents[langCode];
    if (content == null) return null;
    if (content.description.isPure || content.description.error == null) return null;
    final l10n = context.localizations;
    final langName = kLanguageFullNames[langCode] ?? langCode.toUpperCase();
    if (content.description.error == ExtraInputError.minLength) {
      return l10n.descriptionMinLengthParam(langName);
    }
    return content.description.getErrorMessage(context);
  }

  void _validateAndSave() {
    final cubit = context.read<AddPolicyCubit>();
    final state = cubit.state;

    if (!state.isTargetTypeValid) return;

    if (!state.isContentsValid) {
      // Jump to first invalid language in title tab.
      for (int i = 0; i < kFormLanguageCodes.length; i++) {
        final lang = kFormLanguageCodes[i];
        final content = state.contents[lang];
        if (content == null || !content.isValid) {
          _titleTabController.animateTo(i);
          _onTitleLanguageChanged(lang);
          return;
        }
      }
      return;
    }

    if (state.targetType == PolicyTargetType.company && state.selectedRoleIds.isEmpty && state.roleCodes.isEmpty) {
      return;
    }

    cubit.onSavePolicy();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<AddPolicyCubit>();
    final isEdit = cubit.state.isEditMode;

    return Scaffold(
      appBar: CustomAppBar(title: isEdit ? l10n.editPolicy : l10n.addPolicy),
      bottomNavigationBar: BlocBuilder<AddPolicyCubit, AddPolicyState>(
        buildWhen: (prev, curr) => prev.status != curr.status,
        builder: (context, state) {
          final isProcessing = state.status is ProgressStatusProcessing;
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: isProcessing ? null : _validateAndSave,
              child: Text(
                isEdit ? l10n.update : l10n.save,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            ),
          );
        },
      ),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: BlocBuilder<AddPolicyCubit, AddPolicyState>(
          builder: (context, state) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [

                // ── 1. Policy Template ──────────────────────────────────────
                BlocSelector<AddPolicyCubit, AddPolicyState,
                    ({List<PolicyTemplateResponse> templates, PolicyTemplateResponse? selectedTemplate})>(
                  selector: (s) => (templates: s.templates, selectedTemplate: s.selectedTemplate),
                  builder: (context, data) {
                    final names = data.templates
                        .map((t) => t.title ?? t.id ?? '')
                        .where((n) => n.isNotEmpty)
                        .toList();
                    final current = data.selectedTemplate?.title ?? data.selectedTemplate?.id;
                    return InputFieldDecoration(
                      labelText: l10n.policyTemplate,
                      child: CustomDropDown(
                        dropDownPadding: false,
                        items: names,
                        value: current,
                        hintText: l10n.selectPolicyTemplate,
                        onChanged: (val) {
                          final selected = data.templates.firstWhere(
                            (t) => t.title == val || t.id == val,
                          );
                          cubit.onTemplateSelected(selected);
                        },
                      ),
                    );
                  },
                ),
                const Gap(Spacing.medium),

                // ── 2. Visible To ───────────────────────────────────────────
                _VisibleToField(state: state, cubit: cubit),
                const Gap(Spacing.medium),

                if (state.targetType == PolicyTargetType.company) ...[
                  InputFieldDecoration(
                    labelText: '${l10n.roles} *',
                    child: MultiSelectField<SendNotificationRoleData>(
                      items: [
                        const SendNotificationRoleData(id: allRolesId, roleName: 'All', roleCode: allRolesId),
                        ...state.rolesList,
                      ],
                      selectedIds: state.selectedRoleIds,
                      idOf: (item) => item.id,
                      labelOf: (item) => item.id == allRolesId ? l10n.all : (item.roleName ?? ''),
                      loading: state.rolesLoading,
                      hintText: l10n.selectRoles,
                      dialogTitle: l10n.selectRoles,
                      noDataText: l10n.noRolesAvailable,
                      onChanged: cubit.onRolesChanged,
                    ),
                  ),
                  const Gap(Spacing.medium),
                ],

                // ── 4+5. Common Multi-Language Title + Description ──────────
                MultiLanguageContentField(
                  shareLanguageTabs: true,
                  titleTabController: _titleTabController,
                  titleController: _titleController,
                  currentTitleLangCode: _currentTitleLangCode,
                  onTitleLanguageChanged: _onTitleLanguageChanged,
                  onTitleChanged: (value) => cubit.onTitleChanged(_currentTitleLangCode, value),
                  // Description (independent)
                  descTabController: _descTabController,
                  currentDescLangCode: _currentDescLangCode,
                  onDescLanguageChanged: _onDescLanguageChanged,
                  quillControllers: {
                    for (final code in kFormLanguageCodes)
                      code: state.contents[code]!.quillController,
                  },
                  descFocusNode: _descFocusNode,
                  titleHasError: () {
                    final c = state.contents[_currentTitleLangCode];
                    return c != null && !c.title.isPure && c.title.error != null;
                  }(),
                  titleErrorText: _titleErrorFor(_currentTitleLangCode, state),
                  descHasError: () {
                    final c = state.contents[_currentDescLangCode];
                    return c != null && !c.description.isPure && c.description.error != null;
                  }(),
                  descErrorText: _descErrorFor(_currentDescLangCode, state),
                ),

                const Gap(Spacing.normal),
              ],
            );
          },
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Visible To field
// ---------------------------------------------------------------------------

class _VisibleToField extends StatelessWidget {
  const _VisibleToField({required this.state, required this.cubit});

  final AddPolicyState state;
  final AddPolicyCubit cubit;

  List<Map<String, dynamic>> _options(AppLocalizations l10n) => [
        {'label': l10n.company, 'value': PolicyTargetType.company},
        {'label': l10n.sitesManagement, 'value': PolicyTargetType.siteManagement},
        {'label': l10n.siteSupervisor, 'value': PolicyTargetType.siteSupervisor},
        {'label': l10n.employee, 'value': PolicyTargetType.employee},
      ];

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final options = _options(l10n);
    final matched = options.firstWhere(
      (e) => e['value'] == state.targetType,
      orElse: () => <String, dynamic>{},
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InputFieldDecoration(
          labelText: l10n.visibleTo,
          isRequired: true,
          child: CustomDropDown(
            dropDownPadding: false,
            items: options.map((e) => e['label'] as String).toList(),
            value: matched['label'] as String?,
            hintText: l10n.selectVisibleTo,
            onChanged: (val) {
              final entry = options.firstWhere((e) => e['label'] == val);
              cubit.onTargetTypeChanged(entry['value'] as PolicyTargetType);
            },
          ),
        ),
        if (!state.isTargetTypeValid) ...[
          const Gap(4),
          Text(
            l10n.visibleToIsRequired,
            style: textTheme.bodySmall?.copyWith(
              color: colorScheme.error,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ],
    );
  }
}

