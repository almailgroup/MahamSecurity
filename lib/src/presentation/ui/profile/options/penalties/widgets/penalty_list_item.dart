import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';

class PenaltyListItem extends StatelessWidget {
  const PenaltyListItem({
    super.key,
    required this.item,
    required this.onTap,
    this.onApprove,
    this.onReject,
    this.onRevoke,
    this.timezone,
  });

  final PenaltyModel item;
  final VoidCallback onTap;
  final VoidCallback? onApprove;
  final VoidCallback? onReject;
  final VoidCallback? onRevoke;
  final String? timezone;

  String _formatCreatedAt(DateTime? dateTime) {
    if (dateTime == null) return '—';
    if (timezone != null) {
      return dateTime.convertUtcToZone(timezone!, 'dd MMM yyyy');
    }
    return DateFormat('dd MMM yyyy').format(dateTime);
  }

  String _formatPenaltyDate(DateTime? dateTime) {
    if (dateTime == null) return '—';
    return DateFormat('dd MMM yyyy').format(dateTime.toLocal());
  }

  String _formatAmount(num? amount) {
    if (amount == null) return '—';
    return amount.toString();
  }

  Widget _buildGuardAvatar(BuildContext context) {
    final colorScheme = context.colorScheme;
    final profileImage = item.guard?.profileImage;
    if (profileImage.isNullOrEmpty) {
      return CircleAvatar(
        backgroundColor: colorScheme.primary.applyOpacity(0.1),
        radius: 24,
        child: Icon(Icons.person_outline, size: 24, color: colorScheme.primary),
      );
    }

    return Container(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: ClipOval(
        child: NetworkImageBuilder(
          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$profileImage',
          fit: BoxFit.cover,
          height: 48,
          width: 48,
          placeholderBuilder: (context) => const UserAvatar(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final statusColor = PenaltyStatusHelper.color(item.status, context);
    final showReviewActions = item.isPending && onApprove != null && onReject != null;
    final hasActions = showReviewActions || onRevoke != null;
    final languageCode = context.select<LocalizationBloc, String>((bloc) => bloc.state.selectedLanguage.languageCode);
    final penaltyOptionTitle = item.penaltyOption?.localizedName(languageCode);

    return Material(
      color: Colors.transparent,
      child: CommonCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            InkWell(
              onTap: onTap,
              borderRadius: hasActions
                  ? const BorderRadius.only(topLeft: RadiusValues.medium, topRight: RadiusValues.medium)
                  : ShapeBorderRadius.medium,
              child: Padding(
                padding: const EdgeInsets.all(Spacing.medium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _buildGuardAvatar(context),
                        const Gap(Spacing.normal),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item.displayGuardName,
                                style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              ),
                              const Gap(Spacing.xSmall),
                              Text(
                                item.displaySiteName,
                                style: textTheme.bodySmall?.copyWith(
                                  color: context.colorScheme.onSurface.applyOpacity(0.6),
                                ),
                              ),
                            ],
                          ),
                        ),
                        _StatusBadge(label: PenaltyStatusHelper.label(item.status), color: statusColor),
                      ],
                    ),
                    const Gap(Spacing.small),
                    Text(
                      l10n.createdBy(item.displayCreatedBy),
                      style: textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.7)),
                    ),
                    if (penaltyOptionTitle != null && penaltyOptionTitle != '—') ...[
                      const Gap(Spacing.xSmall),
                      Text(
                        '${l10n.penaltyOption}: $penaltyOptionTitle',
                        style: textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.7)),
                      ),
                    ],
                    const Gap(Spacing.small),
                    Row(
                      children: [
                        Expanded(
                          child: _AmountTile(label: l10n.penaltyAmountLabel, value: _formatAmount(item.penaltyAmount)),
                        ),
                        const Gap(Spacing.small),
                        Expanded(
                          child: _AmountTile(
                            label: l10n.penaltyCompanyApprovedAmount,
                            value: item.isApproved || item.isRevoked ? _formatAmount(item.companyPenaltyAmount) : '—',
                          ),
                        ),
                      ],
                    ),
                    const Gap(Spacing.small),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${l10n.date}: ${_formatPenaltyDate(item.date)}',
                            style: textTheme.labelSmall?.copyWith(
                              color: context.colorScheme.onSurface.applyOpacity(0.5),
                            ),
                          ),
                        ),
                        Expanded(
                          child: Text(
                            '${l10n.createdAt}: ${_formatCreatedAt(item.createdAt)}',
                            textAlign: TextAlign.end,
                            style: textTheme.labelSmall?.copyWith(
                              color: context.colorScheme.onSurface.applyOpacity(0.5),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            if (showReviewActions)
              Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.medium, 0, Spacing.medium, Spacing.medium),
                child: AttendanceApprovalInlineActionButtons(onReject: onReject, onApprove: onApprove),
              )
            else if (onRevoke != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.medium, 0, Spacing.medium, Spacing.medium),
                child: AttendanceApprovalActionButton(
                  label: l10n.revoke.toUpperCase(),
                  color: context.colorScheme.error,
                  onPressed: onRevoke,
                  textStyle: textTheme.labelMedium,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class PenaltyListItemShimmer extends StatelessWidget {
  const PenaltyListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const CommonCard(
      child: Padding(
        padding: EdgeInsets.all(Spacing.medium),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                BoxShimmer(width: 48, height: 48, radius: 24),
                Gap(Spacing.normal),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [TextShimmer(width: 160), Gap(Spacing.small), TextShimmer(width: 120)],
                  ),
                ),
              ],
            ),
            Gap(Spacing.medium),
            BoxShimmer(width: double.infinity, height: 40),
            Gap(Spacing.small),
            Row(children: [TextShimmer(width: 100), Spacer(), TextShimmer(width: 120)]),
          ],
        ),
      ),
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
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
      decoration: BoxDecoration(
        color: color.applyOpacity(0.12),
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: color.applyOpacity(0.35)),
      ),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(color: color, fontWeight: FontWeight.w600),
      ),
    );
  }
}

class _AmountTile extends StatelessWidget {
  const _AmountTile({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
      decoration: BoxDecoration(
        color: context.colorScheme.surfaceContainerHighest.applyOpacity(0.35),
        borderRadius: ShapeBorderRadius.small,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55)),
          ),
          const Gap(Spacing.xSmall),
          Text(value, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
