import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/network/request/send_notification_request.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/logic/send_notification_form_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/logic/send_notification_form_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

/// Readonly field that opens a checkbox picker dialog and reports back the selected ids.
class MultiSelectField<T> extends StatelessWidget {
  const MultiSelectField({
    super.key,
    required this.items,
    required this.selectedIds,
    required this.idOf,
    required this.labelOf,
    required this.onChanged,
    required this.hintText,
    required this.dialogTitle,
    this.loading = false,
    this.noDataText,
    this.errorText,
  });

  final List<T> items;
  final List<String> selectedIds;
  final String Function(T item) idOf;
  final String Function(T item) labelOf;
  final ValueChanged<List<String>> onChanged;
  final String hintText;
  final String dialogTitle;
  final bool loading;
  final String? noDataText;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final selectedLabels = items.where((item) => selectedIds.contains(idOf(item))).map(labelOf).join(', ');

    return CommonTextField(
      controller: TextEditingController(text: selectedLabels),
      readOnly: true,
      hintText: hintText,
      errorText: errorText,
      textInputAction: TextInputAction.done,
      onEditingComplete: () => FocusManager.instance.primaryFocus?.unfocus(),
      onTapOutside: (event) => FocusScope.of(context).unfocus(),
      suffixIcon: loading
          ? const Padding(
              padding: EdgeInsets.all(14),
              child: SizedBox(height: 16, width: 16, child: CircularProgressIndicator(strokeWidth: 2)),
            )
          : Icon(Icons.arrow_drop_down, color: context.colorScheme.onSurface),
      onTap: loading
          ? null
          : () async {
              final result = await showDialog<List<String>>(
                context: context,
                builder: (dialogContext) => _MultiSelectDialog<T>(
                  items: items,
                  selectedIds: selectedIds,
                  idOf: idOf,
                  labelOf: labelOf,
                  title: dialogTitle,
                  noDataText: noDataText,
                ),
              );
              if (result != null) onChanged(result);
            },
    );
  }
}

class _MultiSelectDialog<T> extends StatefulWidget {
  const _MultiSelectDialog({
    required this.items,
    required this.selectedIds,
    required this.idOf,
    required this.labelOf,
    required this.title,
    this.noDataText,
  });

  final List<T> items;
  final List<String> selectedIds;
  final String Function(T item) idOf;
  final String Function(T item) labelOf;
  final String title;
  final String? noDataText;

  @override
  State<_MultiSelectDialog<T>> createState() => _MultiSelectDialogState<T>();
}

class _MultiSelectDialogState<T> extends State<_MultiSelectDialog<T>> {
  late List<String> _selected;

  @override
  void initState() {
    super.initState();
    _selected = List.from(widget.selectedIds);
  }

  bool get _isAllSelected =>
      widget.items.isNotEmpty && _selected.length == widget.items.length;

  void _toggleSelectAll(bool? checked) {
    setState(() {
      if (checked ?? false) {
        _selected = widget.items.map((item) => widget.idOf(item)).toList();
      } else {
        _selected.clear();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xxLarge),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 460),
        child: Padding(
          padding: PaddingValue.medium,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(child: Text(widget.title, style: context.textTheme.titleMedium)),
                  IconButton(onPressed: () => context.pop(), icon: const Icon(Icons.close)),
                ],
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Expanded(
                child: widget.items.isEmpty
                    ? Center(child: Text(widget.noDataText ?? l10n.noDataFound))
                    : ListView(
                        shrinkWrap: true,
                        children: [
                          CheckboxListTile(
                            value: _isAllSelected,
                            title: Text(
                              l10n.selectAll,
                              style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                            ),
                            controlAffinity: ListTileControlAffinity.leading,
                            contentPadding: EdgeInsets.zero,
                            dense: true,
                            side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                            fillColor: WidgetStateProperty.resolveWith((states) {
                              if (states.contains(WidgetState.selected)) return context.colorScheme.primary;
                              return Colors.transparent;
                            }),
                            checkColor: context.colorScheme.onPrimary,
                            onChanged: _toggleSelectAll,
                          ),
                          Divider(color: context.colorScheme.onSurface.applyOpacity(0.08), height: 1),
                          ...widget.items.map((item) {
                            final id = widget.idOf(item);
                            final checked = _selected.contains(id);
                            return CheckboxListTile(
                              value: checked,
                              title: Text(widget.labelOf(item)),
                              controlAffinity: ListTileControlAffinity.leading,
                              contentPadding: EdgeInsets.zero,
                              dense: true,
                              side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                              fillColor: WidgetStateProperty.resolveWith((states) {
                                if (states.contains(WidgetState.selected)) return context.colorScheme.primary;
                                return Colors.transparent;
                              }),
                              checkColor: context.colorScheme.onPrimary,
                              onChanged: (value) => setState(() {
                                if (value ?? false) {
                                  if (!_selected.contains(id)) _selected.add(id);
                                } else {
                                  _selected.remove(id);
                                }
                              }),
                            );
                          }),
                        ],
                      ),
              ),
              const Gap(Spacing.small),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: () => context.pop(_selected),
                  child: Text(l10n.apply),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SendNotificationForm extends StatefulWidget {
  const SendNotificationForm({super.key});

  @override
  State<SendNotificationForm> createState() => _SendNotificationFormState();
}

class _SendNotificationFormState extends State<SendNotificationForm> with TickerProviderStateMixin {
  late final TabController _titleTabController;
  late final TabController _descTabController;
  late final TextEditingController _titleController;
  late final TextEditingController _descriptionController;
  late final FocusNode _titleFocusNode;
  late final FocusNode _descriptionFocusNode;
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
    _descriptionController = TextEditingController();
    _titleFocusNode = FocusNode();
    _descriptionFocusNode = FocusNode();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _syncControllers(context.read<SendNotificationFormCubit>().state),
    );
  }

  @override
  void dispose() {
    _titleTabController.dispose();
    _descTabController.dispose();
    _titleController.dispose();
    _descriptionController.dispose();
    _titleFocusNode.dispose();
    _descriptionFocusNode.dispose();
    super.dispose();
  }

  void _syncControllers(SendNotificationFormState state) {
    final titleContent = state.contents[_currentTitleLangCode];
    final descContent = state.contents[_currentDescLangCode];
    _titleController.text = titleContent?.title.value ?? '';
    _descriptionController.text = descContent?.description.value ?? '';
  }

  void _syncDesc(SendNotificationFormState state) {
    final descContent = state.contents[_currentDescLangCode];
    _descriptionController.text = descContent?.description.value ?? '';
  }

  void _onTitleLanguageChanged(String langCode) {
    setState(() {
      _currentTitleLangCode = langCode;
      _currentDescLangCode = langCode;
      _syncControllers(context.read<SendNotificationFormCubit>().state);
    });
  }

  void _onDescLanguageChanged(String langCode) {
    setState(() {
      _currentDescLangCode = langCode;
      _syncDesc(context.read<SendNotificationFormCubit>().state);
    });
  }

  String? _titleErrorText(BuildContext context, ExtraInput input) {
    if (input.isPure || input.error == null) return null;
    if (input.error == ExtraInputError.minLength) {
      return context.localizations.titleMinLengthError(input.minLength);
    }
    return input.getErrorMessage(context);
  }

  String? _descriptionErrorText(BuildContext context, ExtraInput input) {
    if (input.isPure || input.error == null) return null;
    if (input.error == ExtraInputError.minLength) {
      return context.localizations.descriptionMinLengthError(input.minLength);
    }
    return input.getErrorMessage(context);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<SendNotificationFormCubit>();

    return BlocBuilder<SendNotificationFormCubit, SendNotificationFormState>(
      builder: (context, state) {
        final titleContent = state.contents[_currentTitleLangCode];
        final descContent = state.contents[_currentDescLangCode];
        final isCompanyTarget = state.targetType == SendTargetType.company;
        final targetOptions = [l10n.companyLabel, l10n.sitesManagement, l10n.siteSupervisor, l10n.employee];
        final targetLabel = sendNotificationTargetLabel(l10n, state.targetType.value);

        return Column(
          spacing: Spacing.medium,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            InputFieldDecoration(
              labelText: l10n.visibleToRequired,
              child: CustomDropDown<String>(
                items: targetOptions,
                value: targetLabel,
                dropDownPadding: false,
                hintText: '',
                onChanged: (value) {
                  if (value == null) return;
                  if (value == l10n.sitesManagement) {
                    cubit.onTargetTypeChanged(SendTargetType.siteManagement);
                  } else if (value == l10n.siteSupervisor) {
                    cubit.onTargetTypeChanged(SendTargetType.siteSupervisor);
                  } else if (value == l10n.employee) {
                    cubit.onTargetTypeChanged(SendTargetType.guard);
                  } else {
                    cubit.onTargetTypeChanged(SendTargetType.company);
                  }
                },
              ),
            ),
            if (isCompanyTarget)
              InputFieldDecoration(
                labelText: '${l10n.roles} *',
                child: MultiSelectField<SendNotificationRoleData>(
                  items: state.rolesList,
                  selectedIds: state.selectedRoleIds,
                  idOf: (item) => item.id,
                  labelOf: (item) => item.roleName ?? '',
                  loading: state.rolesLoading,
                  hintText: l10n.selectRoles,
                  dialogTitle: l10n.selectRoles,
                  noDataText: l10n.noRolesAvailable,
                  onChanged: cubit.onRolesChanged,
                ),
              )
            else if (state.targetType == SendTargetType.siteManagement)
              InputFieldDecoration(
                labelText: l10n.sitesManagement,
                child: MultiSelectField<SiteData>(
                  items: state.sitesList,
                  selectedIds: state.selectedSiteIds,
                  idOf: (item) => item.id,
                  labelOf: (item) => (item.email?.isNotEmpty == true) ? item.email! : (item.name ?? '-'),
                  loading: state.sitesLoading,
                  hintText: l10n.sitesManagement,
                  dialogTitle: l10n.sitesManagement,
                  noDataText: l10n.noSiteAvailable,
                  onChanged: cubit.onSitesChanged,
                ),
              )
            else if (state.targetType == SendTargetType.siteSupervisor)
              InputFieldDecoration(
                labelText: l10n.siteSupervisor,
                child: MultiSelectField<SiteSupervisorListItem>(
                  items: state.supervisorsList,
                  selectedIds: state.selectedSiteIds,
                  idOf: (item) => item.id,
                  labelOf: (item) => item.name ?? '-',
                  loading: state.supervisorsLoading,
                  hintText: l10n.siteSupervisor,
                  dialogTitle: l10n.siteSupervisor,
                  noDataText: l10n.siteSupervisorList,
                  onChanged: cubit.onSitesChanged,
                ),
              )
            else if (state.targetType == SendTargetType.guard)
              InputFieldDecoration(
                labelText: l10n.selectEmployeesRequired,
                child: MultiSelectField<GuardResponseData>(
                  items: state.guardsList,
                  selectedIds: state.selectedGuardIds,
                  idOf: (item) => item.id ?? '',
                  labelOf: (item) => (item.email?.isNotEmpty == true) ? item.email! : (item.name ?? '-'),
                  loading: state.guardsLoading,
                  hintText: l10n.selectEmployees,
                  dialogTitle: l10n.selectEmployees,
                  noDataText: l10n.noEmployeeAvailable,
                  onChanged: cubit.onGuardsChanged,
                ),
              ),

            MultiLanguageContentField(
              shareLanguageTabs: true,
              titleTabController: _titleTabController,
              titleController: _titleController,
              currentTitleLangCode: _currentTitleLangCode,
              onTitleLanguageChanged: _onTitleLanguageChanged,
              onTitleChanged: (value) => cubit.onTitleChanged(_currentTitleLangCode, value),
              titleFocusNode: _titleFocusNode,
              titleHasError: titleContent != null && !titleContent.title.isPure && titleContent.title.error != null,
              titleErrorText: titleContent == null ? null : _titleErrorText(context, titleContent.title),
              // Description (independent)
              descTabController: _descTabController,
              currentDescLangCode: _currentDescLangCode,
              onDescLanguageChanged: _onDescLanguageChanged,
              plainTextDescController: _descriptionController,
              onDescriptionChanged: cubit.onDescriptionChanged,
              descFocusNode: _descriptionFocusNode,
              maxDescLines: 4,
              maxDescLength: 500,
              descHasError: descContent != null &&
                  !descContent.description.isPure &&
                  descContent.description.error != null,
              descErrorText: descContent == null ? null : _descriptionErrorText(context, descContent.description),
            ),
          ],
        );
      },
    );
  }
}
