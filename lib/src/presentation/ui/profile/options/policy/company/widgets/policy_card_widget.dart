import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';

import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';

import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

/// Card widget for a single policy item displaying complete details directly inside the card
class PolicyItemWidget extends StatelessWidget {
  const PolicyItemWidget({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    this.onTapActiveInactive,
    this.showActions = true,
    this.showEditButton = true,
    this.showDeleteButton = true,
    this.showStatusButton = false,
  });

  final PolicyResponse data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final VoidCallback? onTapActiveInactive;
  final bool showActions;
  final bool showEditButton;
  final bool showDeleteButton;
  final bool showStatusButton;

  String _formatDate(String? raw, String timezone) {
    if (raw == null || raw.isEmpty) return '-';
    try {
      final dt = DateTime.parse(raw);
      return dt.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
    } catch (_) {
      return raw;
    }
  }

  String _getTargetTypeLabel(int? type, AppLocalizations l10n) {
    switch (type) {
      case 1:
      case 3:
        return l10n.company;
      case 6:
        return l10n.sitesManagement;
      case 2:
      case 8:
        return l10n.siteSupervisor;
      case 5:
      case 7:
        return l10n.employee;
      default:
        return '-';
    }
  }

  void _showPolicyDetails(BuildContext context, String timezone) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.colorScheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => _PolicyDetailBottomSheet(
        data: data,
        timezone: timezone,
        targetTypeLabel: _getTargetTypeLabel(data.targetType, context.localizations),
        formattedDate: _formatDate(data.createdAt, timezone),
      ),
    );
  }


  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final langCode = Localizations.localeOf(context).languageCode;
    final displayTitle = data.getLocalizedTitle(langCode);
    final displayDesc = data.getLocalizedDescription(langCode);
    final displayTemplate = data.getLocalizedTemplate(langCode);
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final isActive = data.status == ActiveStatus.active.value;
    final actions = <Widget>[
      if (showStatusButton && onTapActiveInactive != null)
        TextButton(
          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
          onPressed: onTapActiveInactive,
          child: Text(
            isActive ? ActiveStatus.inactive.getLocalizedValue() : ActiveStatus.active.getLocalizedValue(),
            style: textTheme.bodyMedium?.copyWith(
              color: isActive ? colorScheme.error : StatusColor.of(context).success,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      if (showEditButton)
        TextButton.icon(
          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
          onPressed: onTapEdit,
          icon: Icon(Icons.edit_outlined, size: 18, color: colorScheme.onPrimaryContainer),
          label: Text(
            l10n.edit,
            style: textTheme.bodyMedium?.copyWith(
              color: colorScheme.onPrimaryContainer,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      if (showDeleteButton)
        TextButton.icon(
          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
          onPressed: onTapDelete,
          icon: Icon(Icons.delete_outline, size: 18, color: colorScheme.error),
          label: Text(
            l10n.delete,
            style: textTheme.bodyMedium?.copyWith(
              color: colorScheme.error,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
    ];

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InkWell(
                onTap: () => _showPolicyDetails(context, timezone),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(12)),
                child: Padding(
                  padding: const EdgeInsets.all(Spacing.normal),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // --- Header Row: Icon + Title + Status Badge ---
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnNote),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  displayTitle,
                                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                if (displayTemplate.isNotEmpty) ...[
                                  const Gap(2),
                                  Text(
                                    '${l10n.template}: $displayTemplate',
                                    style: textTheme.bodySmall?.copyWith(
                                      color: colorScheme.primary,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const Gap(Spacing.small),
                          // Status Badge
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: (data.status == 1 ? Colors.green : Colors.orange).withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Text(
                              data.status == 1 ? l10n.active : l10n.inActive,
                              style: textTheme.labelSmall?.copyWith(
                                color: data.status == 1 ? Colors.green : Colors.orange,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.medium),

                      // --- Description ---
                      if (displayDesc.isNotEmpty) ...[
                        Text(
                          l10n.description,
                          style: textTheme.bodySmall?.copyWith(
                            color: colorScheme.onSurface.withValues(alpha: 0.6),
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const Gap(Spacing.xSmall),
                        QuillReadMoreViewer(
                          key: ValueKey(displayDesc),
                          rawDescription: displayDesc,
                        ),
                        const Gap(Spacing.medium),
                      ],

                      // --- Info Box: Visible To, Created At, Roles ---
                      Container(
                        padding: const EdgeInsets.all(Spacing.small),
                        decoration: BoxDecoration(
                          color: colorScheme.surfaceContainerHighest.withValues(alpha: 0.3),
                          borderRadius: ShapeBorderRadius.small,
                          border: Border.all(color: colorScheme.outline.withValues(alpha: 0.15)),
                        ),
                        child: Column(
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: _DetailItem(
                                    label: l10n.visibleTo,
                                    value: _getTargetTypeLabel(data.targetType, l10n),
                                  ),
                                ),
                                Expanded(
                                  child: _DetailItem(
                                    label: l10n.createdAt,
                                    value: _formatDate(data.createdAt, timezone),
                                  ),
                                ),
                              ],
                            ),
                            if (data.roleCodes?.isNotEmpty == true) ...[
                              const Gap(Spacing.xSmall),
                              Align(
                                alignment: Alignment.centerLeft,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      l10n.roles,
                                      style: textTheme.bodySmall?.copyWith(
                                        color: colorScheme.onSurface.withValues(alpha: 0.5),
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    const Gap(4),
                                    Wrap(
                                      spacing: Spacing.xSmall,
                                      runSpacing: Spacing.xSmall,
                                      children: data.roleCodes!.map((code) {
                                        return Chip(
                                          materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                          visualDensity: VisualDensity.compact,
                                          label: Text(code, style: textTheme.labelSmall),
                                          backgroundColor: colorScheme.primary.withValues(alpha: 0.15),
                                          side: BorderSide.none,
                                        );
                                      }).toList(),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              if (showActions && actions.isNotEmpty) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    for (var i = 0; i < actions.length; i++) ...[
                      if (i > 0)
                        CommonVerticalDivider(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                      Expanded(child: actions[i]),
                    ],
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _DetailItem extends StatelessWidget {
  const _DetailItem({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: textTheme.bodySmall?.copyWith(
            color: colorScheme.onSurface.withValues(alpha: 0.5),
            fontWeight: FontWeight.w600,
          ),
        ),
        const Gap(2),
        Text(
          value,
          style: textTheme.bodySmall?.copyWith(
            color: colorScheme.onSurface,
            fontWeight: FontWeight.bold,
          ),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ],
    );
  }
}

/// Shimmer placeholder mirroring PolicyItemWidget structure 1:1
class PolicyItemShimmer extends StatelessWidget {
  const PolicyItemShimmer({super.key, this.showActions = true});

  final bool showActions;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.all(Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Header Row: Avatar + Title/Template + Status Badge
                    const Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        IconShimmer(),
                        Gap(Spacing.normal),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              TextShimmer(width: 140),
                              Gap(4),
                              TextShimmer(width: 100),
                            ],
                          ),
                        ),
                        Gap(Spacing.small),
                        TextShimmer(width: 50),
                      ],
                    ),
                    const Gap(Spacing.medium),

                    // Description lines
                    const TextShimmer(width: 80),
                    const Gap(Spacing.xSmall),
                    const TextShimmer(width: double.infinity),
                    const Gap(4),
                    const TextShimmer(width: 180),
                    const Gap(Spacing.medium),

                    // Info box (Visible To, Created At)
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: colorScheme.surfaceContainerHighest.withValues(alpha: 0.2),
                        borderRadius: ShapeBorderRadius.small,
                      ),
                      child: const Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                TextShimmer(width: 60),
                                Gap(4),
                                TextShimmer(width: 70),
                              ],
                            ),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                TextShimmer(width: 60),
                                Gap(4),
                                TextShimmer(width: 90),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              // Bottom Actions (Edit / Delete)
              if (showActions) ...[
                const CommonDivider(paddingSize: Spacing.none),
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: Spacing.small),
                  child: Row(
                    children: [
                      Expanded(child: Center(child: TextShimmer(width: 60))),
                      CommonVerticalDivider(),
                      Expanded(child: Center(child: TextShimmer(width: 60))),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> showTogglePolicyStatusDialog(
  BuildContext context, {
  required bool isActive,
  required VoidCallback onConfirm,
}) async {
  final l10n = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (ctx) => CustomAlertDialog(
      title: l10n.areYouSure,
      description: isActive ? l10n.inActive : l10n.active,
      action: Row(
        spacing: Spacing.small,
        children: [
          Flexible(
            child: ElevatedButton(
              onPressed: () => ctx.pop(),
              style: ElevatedButtonSecondaryStyle(context),
              child: Text(l10n.cancel),
            ),
          ),
          Flexible(
            child: ElevatedButton(
              onPressed: onConfirm,
              style: ElevatedButtonPrimaryStyle(context),
              child: Text(isActive ? l10n.inActive : l10n.active),
            ),
          ),
        ],
      ),
    ),
  );
}

/// Delete confirm dialog for policy
Future<void> showDeletePolicyDialog(BuildContext context, {required VoidCallback onConfirm}) async {
  final l10n = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (ctx) => CustomAlertDialog(
      icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
      title: l10n.delete,
      description: l10n.deleteDesc,
      action: Row(
        spacing: Spacing.small,
        children: [
          Flexible(
            child: ElevatedButton(
              onPressed: () => ctx.pop(),
              style: ElevatedButtonSecondaryStyle(context),
              child: Text(l10n.cancel),
            ),
          ),
          Flexible(
            child: ElevatedButton(
              onPressed: onConfirm,
              style: ElevatedButtonPrimaryStyle(context),
              child: Text(l10n.delete),
            ),
          ),
        ],
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// Policy Detail View Bottom Sheet (matches News View Dialog design)
// ---------------------------------------------------------------------------

class _PolicyDetailBottomSheet extends StatefulWidget {
  const _PolicyDetailBottomSheet({
    required this.data,
    required this.timezone,
    required this.targetTypeLabel,
    required this.formattedDate,
  });

  final PolicyResponse data;
  final String timezone;
  final String targetTypeLabel;
  final String formattedDate;

  @override
  State<_PolicyDetailBottomSheet> createState() => _PolicyDetailBottomSheetState();
}

class _PolicyDetailBottomSheetState extends State<_PolicyDetailBottomSheet> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  late String _currentLanguageCode;
  static const _langs = ['EN', 'HI', 'AR', 'UR'];

  @override
  void initState() {
    super.initState();
    _currentLanguageCode = 'EN';
    _tabController = TabController(length: _langs.length, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final data = widget.data;

    final displayTitle = data.getLocalizedTitle(_currentLanguageCode);
    final displayDesc = data.getLocalizedDescription(_currentLanguageCode);
    final displayTemplate = data.getLocalizedTemplate(_currentLanguageCode);

    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.75,
      minChildSize: 0.4,
      maxChildSize: 0.95,
      builder: (_, scrollController) => Column(
        children: [
          // Handle bar
          Padding(
            padding: const EdgeInsets.symmetric(vertical: Spacing.small),
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: colorScheme.outline.withValues(alpha: 0.4),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          // Top Header: Title & Close Button
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    l10n.policyDetails,
                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                  ),
                ),
                IconButton(
                  onPressed: () => context.pop(),
                  icon: const Icon(Icons.close),
                  visualDensity: VisualDensity.compact,
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          // Scrollable body
          Expanded(
            child: ListView(
              controller: scrollController,
              padding: const EdgeInsets.all(Spacing.normal),
              children: [
                // Info Section
                Container(
                  padding: const EdgeInsets.all(Spacing.small),
                  decoration: BoxDecoration(
                    color: colorScheme.surfaceContainerHighest.withValues(alpha: 0.3),
                    borderRadius: ShapeBorderRadius.small,
                    border: Border.all(color: colorScheme.outline.withValues(alpha: 0.15)),
                  ),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: _DetailItem(
                              label: l10n.visibleTo,
                              value: widget.targetTypeLabel,
                            ),
                          ),
                          Expanded(
                            child: _DetailItem(
                              label: l10n.createdAt,
                              value: widget.formattedDate,
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.xSmall),
                      Row(
                        children: [
                          if (displayTemplate.isNotEmpty)
                            Expanded(
                              child: _DetailItem(
                                label: l10n.template,
                                value: displayTemplate,
                              ),
                            ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  l10n.status,
                                  style: textTheme.bodySmall?.copyWith(
                                    color: colorScheme.onSurface.withValues(alpha: 0.5),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const Gap(2),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: (data.status == 1 ? Colors.green : Colors.orange).withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    data.status == 1 ? l10n.active : l10n.inActive,
                                    style: textTheme.labelSmall?.copyWith(
                                      color: data.status == 1 ? Colors.green : Colors.orange,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      if (data.roleCodes?.isNotEmpty == true) ...[
                        const Gap(Spacing.xSmall),
                        Align(
                          alignment: Alignment.centerLeft,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                l10n.roles,
                                style: textTheme.bodySmall?.copyWith(
                                  color: colorScheme.onSurface.withValues(alpha: 0.5),
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const Gap(4),
                              Wrap(
                                spacing: Spacing.xSmall,
                                runSpacing: Spacing.xSmall,
                                children: data.roleCodes!.map((code) {
                                  return Chip(
                                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                    visualDensity: VisualDensity.compact,
                                    label: Text(code, style: textTheme.labelSmall),
                                    backgroundColor: colorScheme.primary.withValues(alpha: 0.15),
                                    side: BorderSide.none,
                                  );
                                }).toList(),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const Gap(Spacing.medium),
                const CommonDivider(paddingSize: Spacing.none),
                const Gap(Spacing.medium),

                // Content by language
                Text(
                  l10n.contentByLanguage,
                  style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                ),
                const Gap(Spacing.small),
                FillTabBar(
                  controller: _tabController,
                  onTap: (index) => setState(() => _currentLanguageCode = _langs[index]),
                  tabs: _langs.map((code) => Tab(text: code)).toList(),
                ),
                const Gap(Spacing.medium),

                // Title for selected language
                Text(
                  l10n.title,
                  style: textTheme.bodySmall?.copyWith(
                    color: colorScheme.onSurface.withValues(alpha: 0.6),
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const Gap(Spacing.xSmall),
                Text(
                  displayTitle.isNotEmpty ? displayTitle : '-',
                  style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
                ),
                const Gap(Spacing.medium),

                // Description for selected language
                Text(
                  l10n.description,
                  style: textTheme.bodySmall?.copyWith(
                    color: colorScheme.onSurface.withValues(alpha: 0.6),
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const Gap(Spacing.xSmall),
                displayDesc.isNotEmpty
                    ? QuillReadMoreViewer(
                        key: ValueKey(_currentLanguageCode),
                        rawDescription: displayDesc,
                      )
                    : Text('-', style: textTheme.bodyMedium),

                if (data.document?.isNotEmpty == true) ...[
                  const Gap(Spacing.medium),
                  const CommonDivider(paddingSize: Spacing.none),
                  const Gap(Spacing.medium),
                  Text(
                    l10n.documents,
                    style: textTheme.bodySmall?.copyWith(
                      color: colorScheme.onSurface.withValues(alpha: 0.6),
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const Gap(Spacing.xSmall),
                  Wrap(
                    spacing: Spacing.small,
                    runSpacing: Spacing.small,
                    children: data.document!.map((doc) {
                      final url = doc.toString();
                      final name = url.split('/').last.split('?').first;
                      return InkWell(
                        onTap: () => context.push('${context.currentPath}/document-view', extra: url),
                        borderRadius: BorderRadius.circular(8),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: colorScheme.surfaceContainerHighest.withValues(alpha: 0.4),
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: colorScheme.outline.withValues(alpha: 0.2)),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.attachment_rounded, size: 16, color: colorScheme.primary),
                              const Gap(6),
                              Flexible(
                                child: Text(name, style: textTheme.bodySmall, overflow: TextOverflow.ellipsis),
                              ),
                            ],
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

