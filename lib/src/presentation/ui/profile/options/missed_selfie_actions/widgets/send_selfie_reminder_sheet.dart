import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/selfie_reminder_flow.dart';

ButtonStyle _sheetButtonStyle(BuildContext context, {required bool filled}) {
  const shape = WidgetStatePropertyAll(Shapes.small);
  const padding = WidgetStatePropertyAll(EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal));
  const minimumSize = WidgetStatePropertyAll(LayoutConstants.minimumButtonSize);
  if (!filled) {
    return OutlinedButton.styleFrom(
      shape: Shapes.small,
      padding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal),
      minimumSize: LayoutConstants.minimumButtonSize,
      foregroundColor: context.colorScheme.onSurface,
      side: BorderSide(color: context.colorScheme.onSurface.applyOpacity(0.35)),
    ).copyWith(shape: shape, padding: padding, minimumSize: minimumSize);
  }
  return ElevatedButtonPrimaryStyle(context, expanded: false).copyWith(
    shape: shape,
    padding: padding,
    minimumSize: minimumSize,
  );
}

Future<bool?> showSendSelfieReminderSheet(BuildContext context) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (sheetContext) => const _SendSelfieReminderSheet(),
  );
}

class _SendSelfieReminderSheet extends StatefulWidget {
  const _SendSelfieReminderSheet();

  @override
  State<_SendSelfieReminderSheet> createState() => _SendSelfieReminderSheetState();
}

class _SendSelfieReminderSheetState extends State<_SendSelfieReminderSheet> {
  int _targetType = SelfieReminderTargetType.guard;
  String? _targetId;
  final Set<String> _selectedGuardIds = {};
  final Set<String> _selectedSiteIds = {};
  List<CheckedInGuardOption> _guards = [];
  List<SiteData> _sites = [];
  bool _loadingOptions = false;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _loadOptions();
    });
  }

  Future<void> _loadOptions() async {
    setState(() => _loadingOptions = true);
    try {
      if (_targetType == SelfieReminderTargetType.guard || _targetType == SelfieReminderTargetType.guardGroup) {
        _guards = await context.read<GuardRepository>().getCheckedInGuardsForSelfieReminder();
      } else {
        _sites = await context.read<CompanyRepository>().getSiteList(page: 1, limit: 500);
      }
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: selfieReminderErrorMessage(error));
    } finally {
      if (mounted) setState(() => _loadingOptions = false);
    }
  }

  void _changeTarget(int value) {
    setState(() {
      _targetType = value;
      _targetId = null;
      _selectedGuardIds.clear();
      _selectedSiteIds.clear();
    });
    _loadOptions();
  }

  Future<void> _submit() async {
    final l10n = context.localizations;
    int targetType = _targetType;
    String? targetId = _targetId;
    List<String>? guardIds;
    List<String>? siteIds;

    if (_targetType == SelfieReminderTargetType.sites) {
      if (_selectedSiteIds.isEmpty) {
        showErrorMessage(context: context, content: l10n.selfieReminderSelectTarget);
        return;
      }
      siteIds = _selectedSiteIds.toList();
    } else if (_targetType == SelfieReminderTargetType.guardGroup) {
      if (_selectedGuardIds.isEmpty) {
        showErrorMessage(context: context, content: l10n.selfieReminderSelectTarget);
        return;
      }
      // Web sends a guard group as target type guard plus guardIds.
      targetType = SelfieReminderTargetType.guard;
      guardIds = _selectedGuardIds.toList();
      if (guardIds.length == 1) targetId = guardIds.first;
    } else if (targetId == null || targetId.isEmpty) {
      showErrorMessage(context: context, content: l10n.selfieReminderSelectTarget);
      return;
    }

    setState(() => _submitting = true);
    try {
      await context.read<GuardRepository>().sendSelfieReminderToTarget(
        targetType: targetType,
        targetId: targetId,
        siteIds: siteIds,
        guardIds: guardIds,
      );
      if (!mounted) return;
      showSuccessMessage(context: context, content: l10n.selfieReminderSentSuccessfully);
      context.pop(true);
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: selfieReminderErrorMessage(error));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.viewPaddingOf(context).bottom;
    return Container(
      margin: EdgeInsets.fromLTRB(Spacing.small, Spacing.small, Spacing.small, Spacing.small + bottomSafe),
      padding: EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.large + bottomInset),
      decoration: BoxDecoration(
        color: context.colorScheme.surface,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l10n.selfieReminderSend, style: context.textTheme.titleMedium),
          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: l10n.selfieReminderTargetType,
            child: CustomDropDown<int>(
              items: const [
                SelfieReminderTargetType.guard,
                SelfieReminderTargetType.guardGroup,
                SelfieReminderTargetType.site,
                SelfieReminderTargetType.sites,
              ],
              value: _targetType,
              hintText: l10n.selfieReminderTargetType,
              itemModel: (value) => switch (value) {
                SelfieReminderTargetType.guardGroup => l10n.selfieReminderTargetGuardGroup,
                SelfieReminderTargetType.site => l10n.selfieReminderTargetSite,
                SelfieReminderTargetType.sites => l10n.selfieReminderTargetSites,
                _ => l10n.selfieReminderTargetGuard,
              },
              onChanged: (value) {
                if (value != null) _changeTarget(value);
              },
            ),
          ),
          const Gap(Spacing.medium),
          if (_loadingOptions)
            const Padding(padding: EdgeInsets.all(Spacing.large), child: LoadingIndicator(size: 28))
          else
            _targetPicker(l10n),
          const Gap(Spacing.large),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  style: _sheetButtonStyle(context, filled: false),
                  onPressed: _submitting ? null : () => context.pop(),
                  child: Text(l10n.cancel),
                ),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: ElevatedButton(
                  style: _sheetButtonStyle(context, filled: true),
                  onPressed: _submitting ? null : _submit,
                  child: Text(l10n.selfieReminderSend),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _targetPicker(AppLocalizations l10n) {
    if (_targetType == SelfieReminderTargetType.guard) {
      return InputFieldDecoration(
        labelText: l10n.selfieReminderSelectGuard,
        child: CustomDropDown<CheckedInGuardOption>(
          items: _guards,
          value: _guards.where((guard) => guard.id == _targetId).firstOrNull,
          hintText: _guards.isEmpty ? l10n.selfieReminderNoCheckedInGuards : l10n.selfieReminderSelectGuard,
          noDataText: l10n.selfieReminderNoCheckedInGuards,
          itemModel: (value) => value?.name ?? '',
          onChanged: (value) => setState(() => _targetId = value?.id),
        ),
      );
    }

    if (_targetType == SelfieReminderTargetType.site) {
      return InputFieldDecoration(
        labelText: l10n.selfieReminderSelectSite,
        child: CustomDropDown<SiteData>(
          items: _sites,
          value: _sites.where((site) => site.id == _targetId).firstOrNull,
          hintText: l10n.selfieReminderSelectSite,
          itemModel: (value) => value?.name ?? '',
          onChanged: (value) => setState(() => _targetId = value?.id),
        ),
      );
    }

    final options = _targetType == SelfieReminderTargetType.guardGroup
        ? _guards.map((guard) => (id: guard.id, label: guard.name)).toList()
        : _sites.map((site) => (id: site.id, label: site.name ?? site.id)).toList();
    final selected = _targetType == SelfieReminderTargetType.guardGroup ? _selectedGuardIds : _selectedSiteIds;
    final emptyLabel = _targetType == SelfieReminderTargetType.guardGroup
        ? l10n.selfieReminderNoCheckedInGuards
        : l10n.noRecordFound;

    return InputFieldDecoration(
      labelText: _targetType == SelfieReminderTargetType.guardGroup
          ? l10n.selfieReminderSelectGuards
          : l10n.selfieReminderSelectSites,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 220),
        child: options.isEmpty
            ? Padding(
                padding: const EdgeInsets.all(Spacing.normal),
                child: Text(emptyLabel, style: context.textTheme.bodyMedium),
              )
            : ListView.builder(
                shrinkWrap: true,
                itemCount: options.length,
                itemBuilder: (context, index) {
                  final option = options[index];
                  final checked = selected.contains(option.id);
                  return CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    value: checked,
                    title: Text(option.label, style: context.textTheme.bodyMedium),
                    onChanged: (value) {
                      setState(() {
                        if (value ?? false) {
                          selected.add(option.id);
                        } else {
                          selected.remove(option.id);
                        }
                      });
                    },
                  );
                },
              ),
      ),
    );
  }
}
