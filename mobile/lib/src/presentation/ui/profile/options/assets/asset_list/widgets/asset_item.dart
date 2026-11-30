import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class AssetListItemShimmer extends StatelessWidget {
  const AssetListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const CommonCard(
      child: Padding(
        padding: EdgeInsets.all(Spacing.medium),
        child: Column(
          children: [
            Row(
              children: [
                IconShimmer(size: 40),
                Gap(Spacing.normal),
                Expanded(child: TextShimmer(width: 140)),
                TextShimmer(width: 70),
              ],
            ),
            Gap(Spacing.medium),
            TextShimmer(width: 180),
            Gap(Spacing.small),
            TextShimmer(width: 120),
          ],
        ),
      ),
    );
  }
}

class AssetListItem extends StatelessWidget {
  const AssetListItem({
    super.key,
    required this.item,
    this.onTapViewDetails,
    this.onTapEdit,
    this.onTapAssign,
    this.onTapReturn,
    this.onTapReassign,
    this.onTapHistory,
    this.onTapDelete,
    this.onTapActiveInactive,
    this.showEdit = true,
    this.showAssign = true,
    this.showReturn = true,
    this.showReassign = false,
    this.showHistory = false,
    this.showDelete = true,
    this.canToggleStatus = true,
    this.isSiteActor = false,
    this.isCompanyActor = false,
    this.showStatusBadge = true,
    this.showActiveLabel = true,
    this.showViewDetails = true,
  });

  final AssetModel item;
  final VoidCallback? onTapViewDetails;
  final VoidCallback? onTapEdit;
  final VoidCallback? onTapAssign;
  final VoidCallback? onTapReturn;
  final VoidCallback? onTapReassign;
  final VoidCallback? onTapHistory;
  final VoidCallback? onTapDelete;
  final VoidCallback? onTapActiveInactive;
  final bool showEdit;
  final bool showAssign;
  final bool showReturn;
  final bool showReassign;
  final bool showHistory;
  final bool showDelete;
  final bool canToggleStatus;
  final bool isSiteActor;
  final bool isCompanyActor;
  final bool showStatusBadge;
  final bool showActiveLabel;
  final bool showViewDetails;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final statusColor = AssetStatusHelper.color(item.status, context);
    final isActive = item.isActiveStatus;
    final canAssignThis = showAssign && item.isActiveStatus && (isSiteActor ? item.isWithSite : item.isAvailable);
    final canReturnThis = showReturn && item.canReturn;
    final canReassignThis =
        showReassign && item.showsReassign(isSiteActor: isSiteActor, isCompanyActor: isCompanyActor);
    final canDeleteThis = showDelete && item.isAvailable;
    final canToggle = canToggleStatus && item.isAvailable;
    final actions = <_AssetAction>[
      if (showViewDetails) _AssetAction(label: l10n.viewDetails, onTap: onTapViewDetails),
      if (showHistory) _AssetAction(label: l10n.assetHistory, onTap: onTapHistory),
      if (showEdit) _AssetAction(label: l10n.edit, onTap: onTapEdit),
      if (canAssignThis) _AssetAction(label: l10n.assetAssign, onTap: onTapAssign),
      if (canReturnThis) _AssetAction(label: l10n.returnAsset, onTap: onTapReturn),
      if (canReassignThis) _AssetAction(label: l10n.reassignAsset, onTap: onTapReassign),
      if (canDeleteThis) _AssetAction(label: l10n.delete, onTap: onTapDelete, isDestructive: true),
    ];

    return CommonCard(
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(Spacing.medium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnTask),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(item.displayName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                          const Gap(Spacing.xSmall),
                          Text(
                            '${l10n.assetSerialNumber}: ${item.displaySerial}',
                            style: textTheme.bodySmall?.copyWith(
                              color: context.colorScheme.onSurface.applyOpacity(0.7),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (showStatusBadge && !(isSiteActor && item.isWithSite))
                      _StatusBadge(label: AssetStatusHelper.label(item.status), color: statusColor),
                  ],
                ),
                const Gap(Spacing.medium),
                _InfoRow(label: l10n.assetCategory, value: item.displayCategory),
                const Gap(Spacing.xSmall),
                _InfoRow(label: l10n.assetCondition, value: AssetStatusHelper.conditionLabel(item.condition)),
                const Gap(Spacing.xSmall),
                _InfoRow(
                  label: l10n.assetCurrentHolder,
                  value: item.currentHolder(companyPoolLabel: l10n.assetCompanyPool),
                ),
                if (!isSiteActor) ...[const Gap(Spacing.xSmall), _InfoRow(label: l10n.site, value: item.displaySite)],
                if (showActiveLabel) ...[
                  const Gap(Spacing.small),
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: InkWell(
                      onTap: canToggle ? onTapActiveInactive : null,
                      borderRadius: BorderRadius.circular(20),
                      child: _StatusBadge(
                        label: isActive
                            ? ActiveStatus.active.getLocalizedValue()
                            : ActiveStatus.inactive.getLocalizedValue(),
                        color: isActive ? StatusColor.of(context).success : context.colorScheme.error,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (actions.isNotEmpty) ...[
            const CommonDivider(paddingSize: Spacing.none),
            _AssetActionRows(actions: actions),
          ],
        ],
      ),
    );
  }
}

class _AssetAction {
  const _AssetAction({required this.label, required this.onTap, this.isDestructive = false});

  final String label;
  final VoidCallback? onTap;
  final bool isDestructive;
}

class _AssetActionRows extends StatelessWidget {
  const _AssetActionRows({required this.actions});

  final List<_AssetAction> actions;

  @override
  Widget build(BuildContext context) {
    final rows = <List<_AssetAction>>[];
    for (var i = 0; i < actions.length; i += 2) {
      rows.add(actions.sublist(i, i + 2 > actions.length ? actions.length : i + 2));
    }

    return Column(
      children: [
        for (var rowIndex = 0; rowIndex < rows.length; rowIndex++) ...[
          if (rowIndex > 0) const CommonDivider(paddingSize: Spacing.none),
          Row(
            children: [
              for (var actionIndex = 0; actionIndex < rows[rowIndex].length; actionIndex++) ...[
                if (actionIndex > 0)
                  CommonVerticalDivider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: rows[rowIndex][actionIndex].onTap,
                    child: Text(
                      rows[rowIndex][actionIndex].label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: context.textTheme.bodyMedium?.copyWith(
                        color: rows[rowIndex][actionIndex].isDestructive
                            ? context.colorScheme.error
                            : context.colorScheme.onPrimaryContainer,
                      ),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
      ],
    );
  }
}

Future<void> confirmDeleteAsset({
  required BuildContext context,
  required AppLocalizations l10n,
  required VoidCallback onTap,
}) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: l10n.assetDeleteTitle,
        description: l10n.assetDeleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => dialogContext.pop(),
                style: ElevatedButtonSecondaryStyle(dialogContext),
                child: Text(l10n.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(dialogContext),
                child: Text(l10n.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> confirmReturnAsset({
  required BuildContext context,
  required AppLocalizations l10n,
  required void Function(String? notes, {String? returnTo}) onConfirm,
  String? description,
  bool showReturnToOptions = false,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _ReturnAssetSheet(
      l10n: l10n,
      onConfirm: onConfirm,
      description: description ?? l10n.assetReturnDesc,
      showReturnToOptions: showReturnToOptions,
    ),
  );
}

class _ReturnAssetSheet extends StatefulWidget {
  const _ReturnAssetSheet({
    required this.l10n,
    required this.onConfirm,
    required this.description,
    required this.showReturnToOptions,
  });

  final AppLocalizations l10n;
  final void Function(String? notes, {String? returnTo}) onConfirm;
  final String description;
  final bool showReturnToOptions;

  @override
  State<_ReturnAssetSheet> createState() => _ReturnAssetSheetState();
}

class _ReturnAssetSheetState extends State<_ReturnAssetSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _notesController;
  String _returnTo = 'company';

  @override
  void initState() {
    super.initState();
    _notesController = TextEditingController();
  }

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final notes = _notesController.text.trim();
    widget.onConfirm(notes.isEmpty ? null : notes, returnTo: widget.showReturnToOptions ? _returnTo : null);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = widget.l10n;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final description = widget.showReturnToOptions
        ? (_returnTo == 'site' ? l10n.assetReturnDescSite : l10n.assetReturnDesc)
        : widget.description;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.7),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        l10n.assetReturnTitle,
                        style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                      ),
                      const Gap(Spacing.small),
                      Text(
                        description,
                        style: context.textTheme.bodyMedium?.copyWith(
                          color: context.colorScheme.onSurface.applyOpacity(0.7),
                        ),
                      ),
                      if (widget.showReturnToOptions) ...[
                        const Gap(Spacing.large),
                        InputFieldDecoration(
                          labelText: l10n.assetReturnToTitle,
                          isRequired: true,
                          child: Material(
                            color: context.colorScheme.surfaceContainerHighest,
                            shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                            clipBehavior: Clip.antiAlias,
                            child: RadioGroup<String>(
                              groupValue: _returnTo,
                              onChanged: (value) {
                                if (value != null) setState(() => _returnTo = value);
                              },
                              child: Column(
                                children: [
                                  RadioListTile<String>(
                                    contentPadding: const EdgeInsets.symmetric(horizontal: Spacing.small),
                                    dense: true,
                                    visualDensity: VisualDensity.compact,
                                    title: Text(l10n.assetReturnToCompany, style: context.textTheme.bodyMedium),
                                    value: 'company',
                                  ),
                                  RadioListTile<String>(
                                    contentPadding: const EdgeInsets.symmetric(horizontal: Spacing.small),
                                    dense: true,
                                    visualDensity: VisualDensity.compact,
                                    title: Text(l10n.assetReturnToSite, style: context.textTheme.bodyMedium),
                                    value: 'site',
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                      const Gap(Spacing.large),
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
                      onPressed: _submit,
                      style: ElevatedButtonPrimaryStyle(context),
                      child: Text(l10n.returnAsset),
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

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(
          '$label: ',
          style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.6)),
        ),
        Expanded(
          child: Text(
            value,
            style: context.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w500),
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 4),
      decoration: BoxDecoration(color: color.applyOpacity(0.12), borderRadius: BorderRadius.circular(20)),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(color: color, fontWeight: FontWeight.w600),
      ),
    );
  }
}
