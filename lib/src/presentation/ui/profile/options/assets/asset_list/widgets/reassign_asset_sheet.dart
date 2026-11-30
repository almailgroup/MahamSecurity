import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

Future<bool?> showReassignAssetSheet(
  BuildContext context, {
  required AssetModel asset,
  Future<bool> Function({required String toUserId, String? notes})? onReassign,
}) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _ReassignAssetSheet(parentContext: context, asset: asset, onReassign: onReassign),
  );
}

class _ReassignAssetSheet extends StatefulWidget {
  const _ReassignAssetSheet({required this.parentContext, required this.asset, this.onReassign});

  final BuildContext parentContext;
  final AssetModel asset;
  final Future<bool> Function({required String toUserId, String? notes})? onReassign;

  @override
  State<_ReassignAssetSheet> createState() => _ReassignAssetSheetState();
}

class _ReassignAssetSheetState extends State<_ReassignAssetSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _notesController;
  List<GuardResponseData> _employees = [];
  String? _selectedEmployeeId;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _notesController = TextEditingController();
    _loadEmployees();
  }

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  bool get _isGuardHandover {
    final userType = UserType.values.firstWhereOrNull(
      (element) => element.value == widget.parentContext.read<UserProfileBloc>().state.data?.userType,
    );
    return userType == UserType.guard;
  }

  Future<void> _loadEmployees() async {
    try {
      final List<GuardResponseData> employees;
      if (_isGuardHandover) {
        final assetRepository = RepositoryProvider.of<AssetRepository>(widget.parentContext);
        employees = (await assetRepository.getHandoverGuards())
            .where((item) => item.id != null && item.id!.isNotEmpty && item.id != widget.asset.currentGuardId)
            .toList();
      } else {
        final guardRepository = RepositoryProvider.of<GuardRepository>(widget.parentContext);
        employees = (await guardRepository.getGuardList(
          page: 0,
          isActive: ActiveStatus.active.value,
          siteId: widget.asset.currentSiteId,
        )).where((item) => item.id != null && item.id!.isNotEmpty && item.id != widget.asset.currentGuardId).toList();
      }
      if (!mounted) return;
      setState(() {
        _employees = employees;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _loading = false);
      showErrorMessage(context: context, content: assetPickerErrorMessage(error, context.localizations));
    }
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final toUserId = _selectedEmployeeId;
    if (toUserId == null || toUserId.isEmpty) {
      showErrorMessage(context: context, content: context.localizations.assetPleaseSelectEmployee);
      return;
    }

    final reassign =
        widget.onReassign ??
        ({required String toUserId, String? notes}) {
          return widget.parentContext.read<AssetListBloc>().reassignAsset(
            asset: widget.asset,
            toUserId: toUserId,
            notes: notes,
          );
        };
    final success = await reassign(
      toUserId: toUserId,
      notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
    );
    if (!mounted) return;
    if (success) {
      showSuccessMessage(context: context, content: context.localizations.assetReassignedSuccessfully);
      Navigator.of(context).pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.92),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: LayoutBuilder(
                builder: (context, constraints) {
                  // Title, description, field, and search sit above the menu.
                  // Keep the menu inside that remaining space so rows are not
                  // clipped behind the bottom buttons on a short screen.
                  final listMaxHeight = (constraints.maxHeight - 300).clamp(120.0, 240.0);
                  return SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            l10n.reassignAsset,
                            style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                          ),
                          const Gap(Spacing.small),
                          Text(
                            l10n.assetReassignDesc,
                            style: context.textTheme.bodyMedium?.copyWith(
                              color: context.colorScheme.onSurface.applyOpacity(0.7),
                            ),
                          ),
                          const Gap(Spacing.large),
                          InputFieldDecoration(
                            labelText: '${l10n.assetSelectEmployee} *',
                            child: _loading
                                ? const Padding(
                                    padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                                    child: LoadingIndicator(size: 24),
                                  )
                                : _employees.isEmpty
                                ? Padding(
                                    padding: const EdgeInsets.symmetric(vertical: Spacing.small),
                                    child: Text(
                                      l10n.noEmployeeAvailable,
                                      style: context.textTheme.bodyMedium?.copyWith(
                                        color: context.colorScheme.onSurface.applyOpacity(0.7),
                                      ),
                                    ),
                                  )
                                : CustomDropDown<String>(
                                    items: _employees.map((item) => item.id!).toList(),
                                    value: _selectedEmployeeId,
                                    hintText: l10n.assetSelectEmployeePlaceholder,
                                    enableSearch: true,
                                    optionsMaxHeight: listMaxHeight,
                                    itemModel: (val) =>
                                        _employees
                                            .where((item) => item.id == val)
                                            .map((item) => item.name ?? '-')
                                            .firstOrNull ??
                                        '',
                                    onChanged: (value) => setState(() => _selectedEmployeeId = value),
                                    validator: (value) {
                                      if (value == null || value.isEmpty) return l10n.assetPleaseSelectEmployee;
                                      return null;
                                    },
                                  ),
                          ),
                          const Gap(Spacing.medium),
                          InputFieldDecoration(
                            labelText: l10n.assetNotes,
                            child: CommonTextField(
                              controller: _notesController,
                              hintText: l10n.assetNotes,
                              keyboardType: TextInputType.multiline,
                              maxLines: 4,
                              textInputAction: TextInputAction.newline,
                              validator: (value) {
                                final trimmed = value?.trim() ?? '';
                                if (trimmed.length > 255) return l10n.assetDescriptionMaxLength;
                                return null;
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            BottomButtonView(
              child: Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () => Navigator.of(context).pop(),
                      style: ElevatedButtonSecondaryStyle(context),
                      child: Text(l10n.cancel),
                    ),
                  ),
                  const Gap(Spacing.small),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: _loading || _employees.isEmpty ? null : _submit,
                      style: ElevatedButtonPrimaryStyle(context),
                      child: Text(l10n.reassignAsset),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
