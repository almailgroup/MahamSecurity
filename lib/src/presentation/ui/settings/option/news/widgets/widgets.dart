import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/document_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

String formatNewsDateTime(BuildContext context, DateTime? value) {
  if (value == null) return '-';
  final commonRepository = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepository.getCompanyTimeZone();
  return value.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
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

// ---------------------------------------------------------------------------
// Card widget for a single news item displaying complete details
// ---------------------------------------------------------------------------

class NewsItemWidget extends StatelessWidget {
  const NewsItemWidget({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    this.onTapToggleStatus,
    this.showActions = true,
    this.showStatusButton = false,
    this.showEditButton = true,
    this.showDeleteButton = true,
    this.isAnnouncement = false,
  });

  final NewsData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final VoidCallback? onTapToggleStatus;
  final bool showActions;
  final bool showStatusButton;
  final bool showEditButton;
  final bool showDeleteButton;
  final bool isAnnouncement;

  void _showNewsDetails(BuildContext context, String timezone) {
    final l10n = context.localizations;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.colorScheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => _NewsDetailBottomSheet(
        data: data,
        timezone: timezone,
        targetTypeLabel: _getTargetTypeLabel(data.targetType, l10n),
        formattedDate: formatNewsDateTime(context, data.createdAt),
        title: isAnnouncement ? l10n.viewAnnouncement : l10n.viewNews,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final langCode = Localizations.localeOf(context).languageCode;
    final displayTitle = data.resolvedTitle(langCode);
    final displayDesc = data.resolvedDescription(langCode);
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final isActive = data.status == ActiveStatus.active.value || data.status == 1;
    final actions = <Widget>[
      if (showStatusButton && onTapToggleStatus != null)
        TextButton(
          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
          onPressed: onTapToggleStatus,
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
                onTap: () => _showNewsDetails(context, timezone),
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
                          const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnNotification),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: Text(
                              displayTitle.isNotEmpty ? displayTitle : '-',
                              style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const Gap(Spacing.small),
                          // Status Badge
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: (isActive ? Colors.green : Colors.orange).withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Text(
                              isActive ? l10n.active : l10n.inActive,
                              style: textTheme.labelSmall?.copyWith(
                                color: isActive ? Colors.green : Colors.orange,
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

                      // --- Info Box: Visible To, Created At, Roles, CreatedBy ---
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
                                    value: formatNewsDateTime(context, data.createdAt),
                                  ),
                                ),
                              ],
                            ),
                            if (data.roleCodes.isNotEmpty) ...[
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
                                      children: data.roleCodes.map((code) {
                                        final label = code.toLowerCase() == 'all' ? l10n.all : code;
                                        return Chip(
                                          materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                          visualDensity: VisualDensity.compact,
                                          label: Text(label, style: textTheme.labelSmall),
                                          backgroundColor: colorScheme.primary.withValues(alpha: 0.15),
                                          side: BorderSide.none,
                                        );
                                      }).toList(),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            if (!showActions && (data.createdBy?.name.isNotEmpty ?? false)) ...[
                              const Gap(Spacing.xSmall),
                              Align(
                                alignment: Alignment.centerLeft,
                                child: _DetailItem(
                                  label: l10n.sentBy,
                                  value: data.createdBy!.name,
                                ),
                              ),
                            ],
                            if (data.document.isNotEmpty) ...[
                              const Gap(Spacing.xSmall),
                              Align(
                                alignment: Alignment.centerLeft,
                                child: Row(
                                  children: [
                                    Icon(Icons.attach_file, size: 14, color: colorScheme.onSurface.withValues(alpha: 0.6)),
                                    const Gap(4),
                                    Text(
                                      '${data.document.length} ${l10n.documents.toLowerCase()}',
                                      style: textTheme.bodySmall?.copyWith(
                                        color: colorScheme.onSurface.withValues(alpha: 0.6),
                                        fontWeight: FontWeight.w600,
                                      ),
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
                      if (i > 0) CommonVerticalDivider(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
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

// ---------------------------------------------------------------------------
// Reusable Detail Item
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Shimmer placeholder mirroring NewsItemWidget structure 1:1
// ---------------------------------------------------------------------------

class NewsItemShimmer extends StatelessWidget {
  const NewsItemShimmer({super.key, this.showActions = true});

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
                    // Header Row: Avatar + Title + Status Badge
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
                              TextShimmer(width: 90),
                            ],
                          ),
                        ),
                        Gap(Spacing.small),
                        BoxShimmer(width: 55, height: 22, radius: 12),
                      ],
                    ),
                    const Gap(Spacing.medium),
                    // Description preview shimmer
                    const TextShimmer(width: 80),
                    const Gap(Spacing.xSmall),
                    const TextShimmer(width: double.infinity),
                    const Gap(4),
                    const TextShimmer(width: 200),
                    const Gap(Spacing.medium),
                    // Info box shimmer
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: colorScheme.surfaceContainerHighest.withValues(alpha: 0.3),
                        borderRadius: ShapeBorderRadius.small,
                        border: Border.all(color: colorScheme.outline.withValues(alpha: 0.15)),
                      ),
                      child: const Column(
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    TextShimmer(width: 60),
                                    Gap(2),
                                    TextShimmer(width: 80),
                                  ],
                                ),
                              ),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    TextShimmer(width: 60),
                                    Gap(2),
                                    TextShimmer(width: 100),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (showActions) ...[
                const CommonDivider(paddingSize: Spacing.none),
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: Spacing.small),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                    children: [
                      TextShimmer(width: 60),
                      TextShimmer(width: 60),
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

// Backward-compatible alias
typedef NewsListItemShimmer = NewsItemShimmer;
typedef NewsListItemView = NewsItemWidget;

// ---------------------------------------------------------------------------
// Delete confirm dialog for News
// ---------------------------------------------------------------------------

Future<void> showDeleteNewsDialog(BuildContext context, {required VoidCallback onConfirm}) async {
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
          Expanded(
            child: ElevatedButton(
              onPressed: () => ctx.pop(),
              style: ElevatedButtonSecondaryStyle(ctx),
              child: Text(l10n.cancel),
            ),
          ),
          Expanded(
            child: ElevatedButton(
              onPressed: onConfirm,
              style: ElevatedButtonPrimaryStyle(ctx),
              child: Text(l10n.delete),
            ),
          ),
        ],
      ),
    ),
  );
}

// Backward-compatible alias
Future<void> onDeleteNews(BuildContext context, {required VoidCallback onTap}) =>
    showDeleteNewsDialog(context, onConfirm: onTap);

Future<void> onToggleNewsStatus(BuildContext context, {required VoidCallback onTap, required bool isActive}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: isActive ? localizations.inActive : localizations.active,
        description: isActive ? localizations.newsInactiveConfirmDesc : localizations.newsActiveConfirmDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(isActive ? localizations.inActive : localizations.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}

// ---------------------------------------------------------------------------
// Filter dialog for News (Visible To & Status)
// ---------------------------------------------------------------------------

typedef NewsFilterResult = Map<String, dynamic>;

Future<NewsFilterResult?> showNewsFilterDialog({
  required BuildContext context,
  int? selectedTargetType,
  int? selectedStatus,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;

  int? tempTargetType = selectedTargetType;
  int? tempStatus = selectedStatus;

  return showModalBottomSheet<NewsFilterResult?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          final targetTypeValues = <int?>[null, 3, 6, 8, 5];
          final statusValues = <int?>[null, 1, 0];

          String targetTypeLabel(int? val) {
            switch (val) {
              case 3:
                return l10n.company;
              case 6:
                return l10n.sitesManagement;
              case 8:
                return l10n.siteSupervisor;
              case 5:
                return l10n.employee;
              default:
                return l10n.all;
            }
          }

          String statusLabel(int? val) {
            switch (val) {
              case 1:
                return l10n.active;
              case 0:
                return l10n.inActive;
              default:
                return l10n.all;
            }
          }

          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.newsTitle,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'targetType': tempTargetType,
                'status': tempStatus,
              });
            },
            child: Column(
              mainAxisSize: MainAxisSize.min,
              spacing: Spacing.medium,
              children: [
                InputFieldDecoration(
                  labelText: l10n.visibleTo,
                  child: CustomDropDown<int?>(
                    items: targetTypeValues,
                    value: tempTargetType,
                    itemModel: targetTypeLabel,
                    hintText: l10n.selectVisibleTo,
                    onChanged: (value) {
                      setState(() {
                        tempTargetType = value;
                      });
                    },
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.status,
                  child: CustomDropDown<int?>(
                    items: statusValues,
                    value: tempStatus,
                    itemModel: statusLabel,
                    hintText: l10n.selectStatus,
                    onChanged: (value) {
                      setState(() {
                        tempStatus = value;
                      });
                    },
                  ),
                ),
              ],
            ),
          );
        },
      );
    },
  );
}

// ---------------------------------------------------------------------------
// News Detail View Bottom Sheet (with multi-language tabs & documents)
// ---------------------------------------------------------------------------

class _NewsDetailBottomSheet extends StatefulWidget {
  const _NewsDetailBottomSheet({
    required this.data,
    required this.timezone,
    required this.targetTypeLabel,
    required this.formattedDate,
    required this.title,
  });

  final NewsData data;
  final String timezone;
  final String targetTypeLabel;
  final String formattedDate;
  final String title;

  @override
  State<_NewsDetailBottomSheet> createState() => _NewsDetailBottomSheetState();
}

class _NewsDetailBottomSheetState extends State<_NewsDetailBottomSheet> with SingleTickerProviderStateMixin {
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

    final displayTitle = data.resolvedTitle(_currentLanguageCode);
    final displayDesc = data.resolvedDescription(_currentLanguageCode);
    final isActive = data.status == ActiveStatus.active.value || data.status == 1;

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
                    widget.title,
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
                                    color: (isActive ? Colors.green : Colors.orange).withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    isActive ? l10n.active : l10n.inActive,
                                    style: textTheme.labelSmall?.copyWith(
                                      color: isActive ? Colors.green : Colors.orange,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (data.createdBy?.name.isNotEmpty ?? false)
                            Expanded(
                              child: _DetailItem(
                                label: l10n.sentBy,
                                value: data.createdBy!.name,
                              ),
                            ),
                        ],
                      ),
                      if (data.roleCodes.isNotEmpty) ...[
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
                                children: data.roleCodes.map((code) {
                                  final label = code.toLowerCase() == 'all' ? l10n.all : code;
                                  return Chip(
                                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                    visualDensity: VisualDensity.compact,
                                    label: Text(label, style: textTheme.labelSmall),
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

                if (data.document.isNotEmpty) ...[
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
                    children: data.document.map((doc) {
                      final url = doc.fileUrl ?? '';
                      final name = doc.name ?? url.split('/').last.split('?').first;
                      return InkWell(
                        onTap: () => Navigator.of(context, rootNavigator: true).push<void>(
                          MaterialPageRoute(builder: (_) => DocumentView(filePath: url)),
                        ),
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
                                child: Text(
                                  name.isNotEmpty ? name : l10n.documents,
                                  style: textTheme.bodySmall,
                                  overflow: TextOverflow.ellipsis,
                                ),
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

