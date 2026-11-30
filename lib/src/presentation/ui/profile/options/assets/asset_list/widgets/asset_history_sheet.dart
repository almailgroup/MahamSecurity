import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';

Future<void> showAssetHistorySheet(BuildContext context, {required AssetModel asset}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _AssetHistorySheet(parentContext: context, asset: asset),
  );
}

class _AssetHistorySheet extends StatefulWidget {
  const _AssetHistorySheet({required this.parentContext, required this.asset});

  final BuildContext parentContext;
  final AssetModel asset;

  @override
  State<_AssetHistorySheet> createState() => _AssetHistorySheetState();
}

class _AssetHistorySheetState extends State<_AssetHistorySheet> {
  List<AssetHistoryModel> _history = const [];
  bool _loading = true;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  String _formatDate(DateTime? value) {
    if (value == null) return '—';
    final timezone = RepositoryProvider.of<CommonRepository>(widget.parentContext).getCompanyTimeZone();
    return value.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repository = RepositoryProvider.of<AssetRepository>(widget.parentContext);
      final asset = await repository.getAssetById(id: widget.asset.id);
      if (!mounted) return;
      setState(() {
        _history = asset.history;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomSafe = MediaQuery.viewPaddingOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomSafe),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.75),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.normal, Spacing.small),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l10n.assetHistory,
                          style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                        ),
                        const Gap(Spacing.xSmall),
                        Text(
                          widget.asset.displayName,
                          style: context.textTheme.bodyMedium?.copyWith(
                            color: context.colorScheme.onSurface.applyOpacity(0.7),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const FilterCloseButton(),
                ],
              ),
            ),
            const CommonDivider(paddingSize: Spacing.medium),
            Flexible(
              child: _loading
                  ? const Padding(
                      padding: EdgeInsets.symmetric(vertical: Spacing.xLarge),
                      child: LoadingIndicator(),
                    )
                  : _error != null
                  ? DataErrorView(error: _error!, onRetry: _load)
                  : SingleChildScrollView(
                      padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.xLarge),
                      child: _history.isEmpty
                          ? Padding(
                              padding: const EdgeInsets.symmetric(vertical: Spacing.large),
                              child: Text(
                                l10n.assetNoHistory,
                                textAlign: TextAlign.center,
                                style: context.textTheme.bodyMedium?.copyWith(
                                  color: context.colorScheme.onSurface.applyOpacity(0.6),
                                ),
                              ),
                            )
                          : AssetHistoryTimeline(history: _history, formatDate: _formatDate),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class AssetHistoryTimeline extends StatelessWidget {
  const AssetHistoryTimeline({super.key, required this.history, required this.formatDate});

  final List<AssetHistoryModel> history;
  final String Function(DateTime? value) formatDate;

  @override
  Widget build(BuildContext context) {
    final sorted = [...history]..sort((a, b) {
      final aTime = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bTime = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      return aTime.compareTo(bTime);
    });

    return Column(
      children: [
        for (var index = 0; index < sorted.length; index++)
          _AssetHistoryTile(item: sorted[index], isLast: index == sorted.length - 1, formatDate: formatDate),
      ],
    );
  }
}

class _AssetHistoryTile extends StatelessWidget {
  const _AssetHistoryTile({required this.item, required this.isLast, required this.formatDate});

  final AssetHistoryModel item;
  final bool isLast;
  final String Function(DateTime? value) formatDate;

  String? get _statusChange {
    final fromStatus = item.fromStatus;
    final toStatus = item.toStatus;
    if (fromStatus == null || toStatus == null || fromStatus == toStatus) return null;
    return '${AssetStatusHelper.label(fromStatus)} → ${AssetStatusHelper.label(toStatus)}';
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final color = AssetStatusHelper.actionColor(item.action, context);
    final title = AssetStatusHelper.actionLabel(item.action);
    final movement = item.movement;
    final statusChange = _statusChange;
    final notes = item.notes?.trim() ?? '';
    final actor = item.actorName?.trim();
    final muted = context.colorScheme.onSurface.applyOpacity(0.65);

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Container(
                margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                height: 15,
                width: 15,
                decoration: BoxDecoration(
                  color: color.applyOpacity(0.3),
                  shape: BoxShape.circle,
                  border: Border.all(color: color, width: 2),
                ),
              ),
              if (!isLast)
                Expanded(
                  child: Container(width: 1.5, color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
                ),
            ],
          ),
          const Gap(Spacing.normal),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : Spacing.large),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                  if (movement.isNotEmpty) ...[
                    const Gap(Spacing.xSmall),
                    Text(movement, style: context.textTheme.bodyMedium?.copyWith(color: muted)),
                  ],
                  if (statusChange != null) ...[
                    const Gap(Spacing.xSmall),
                    Text(statusChange, style: context.textTheme.bodyMedium?.copyWith(color: muted)),
                  ],
                  if (notes.isNotEmpty) ...[
                    const Gap(Spacing.xSmall),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: context.colorScheme.surfaceContainerHighest.applyOpacity(0.55),
                        borderRadius: ShapeBorderRadius.small,
                        border: Border.all(color: context.colorScheme.outline.applyOpacity(0.35)),
                      ),
                      child: Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(
                              text: '${l10n.assetNotes}: ',
                              style: context.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w700, color: muted),
                            ),
                            TextSpan(
                              text: notes,
                              style: context.textTheme.bodySmall?.copyWith(color: muted),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                  const Gap(Spacing.small),
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: Spacing.xSmall,
                    children: [
                      Text(
                        (actor == null || actor.isEmpty) ? '-' : actor,
                        style: context.textTheme.bodySmall?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: context.colorScheme.onSurface.applyOpacity(0.8),
                        ),
                      ),
                      Text('|', style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.outline)),
                      Text(formatDate(item.createdAt), style: context.textTheme.bodySmall?.copyWith(color: muted)),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
