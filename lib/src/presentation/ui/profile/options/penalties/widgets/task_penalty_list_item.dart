import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/task_penalty_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';

class TaskPenaltyListItem extends StatelessWidget {
  const TaskPenaltyListItem({
    super.key,
    required this.item,
    this.onTap,
    this.onRevoke,
    this.timezone,
  });

  final TaskPenaltyModel item;
  final VoidCallback? onTap;
  final VoidCallback? onRevoke;
  final String? timezone;

  String _formatDateTime(DateTime? dateTime) {
    if (dateTime == null) return '—';
    if (timezone != null) {
      return dateTime.convertUtcToZone(timezone!, 'dd MMM yyyy, hh:mm a');
    }
    return DateFormat('dd MMM yyyy, hh:mm a').format(dateTime.toLocal());
  }

  String _formatDateOnly(DateTime? dateTime) {
    if (dateTime == null) return '—';
    if (timezone != null) {
      return dateTime.convertUtcToZone(timezone!, 'dd MMM yyyy');
    }
    return DateFormat('dd MMM yyyy').format(dateTime.toLocal());
  }

  String _formatAmount(num? amount) {
    if (amount == null) return '0';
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

  (String label, Color color) _getDecisionBadgeStyle(BuildContext context) {
    final l10n = context.localizations;
    if (item.isPenaltyApplied) {
      return (l10n.penaltyApplied, context.colorScheme.error);
    } else if (item.isPenaltySkipped) {
      return (l10n.penaltySkipped, AppColors.dashboard1);
    } else if (item.isPenaltyRevoked) {
      return (l10n.penaltyStatusRevoked, const Color(0xFFF5AF19));
    } else {
      return (l10n.penaltyStatusPending, context.colorScheme.primary);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final (badgeLabel, badgeColor) = _getDecisionBadgeStyle(context);

    return Material(
      color: Colors.transparent,
      child: CommonCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            InkWell(
              onTap: onTap,
              borderRadius: onRevoke == null
                  ? ShapeBorderRadius.medium
                  : const BorderRadius.only(topLeft: RadiusValues.medium, topRight: RadiusValues.medium),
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
                          Row(
                            children: [
                              Icon(
                                Icons.task_alt_outlined,
                                size: 14,
                                color: context.colorScheme.onSurface.applyOpacity(0.6),
                              ),
                              const Gap(Spacing.xSmall),
                              Expanded(
                                child: Text(
                                  item.displayTaskTitle,
                                  style: textTheme.bodySmall?.copyWith(
                                    color: context.colorScheme.onSurface.applyOpacity(0.7),
                                    fontWeight: FontWeight.w500,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    _DecisionBadge(label: badgeLabel, color: badgeColor),
                  ],
                ),
                const Gap(Spacing.small),
                Row(
                  children: [
                    Expanded(
                      child: _InfoTile(
                        label: l10n.penaltyAmountLabel,
                        value: _formatAmount(item.incompletePenaltyAmount),
                      ),
                    ),
                    const Gap(Spacing.small),
                    Expanded(
                      child: _InfoTile(
                        label: l10n.decidedByLabel,
                        value: item.displayDecidedBy,
                      ),
                    ),
                  ],
                ),
                if (item.incompletePenaltyComments != null && item.incompletePenaltyComments!.isNotEmpty) ...[
                  const Gap(Spacing.small),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
                    decoration: BoxDecoration(
                      color: context.colorScheme.surfaceContainerHighest.applyOpacity(0.2),
                      borderRadius: ShapeBorderRadius.small,
                      border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
                    ),
                    child: Text(
                      '${l10n.commentsLabel}: ${item.incompletePenaltyComments}',
                      style: textTheme.bodySmall?.copyWith(
                        color: context.colorScheme.onSurface.applyOpacity(0.8),
                        fontStyle: FontStyle.italic,
                      ),
                    ),
                  ),
                ],
                const Gap(Spacing.small),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        '${l10n.tasksTitle}: ${_formatDateOnly(item.startDate)}',
                        style: textTheme.labelSmall?.copyWith(
                          color: context.colorScheme.onSurface.applyOpacity(0.5),
                        ),
                      ),
                    ),
                    if (item.incompletePenaltyDecidedAt != null)
                      Expanded(
                        child: Text(
                          _formatDateTime(item.incompletePenaltyDecidedAt),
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
            if (onRevoke != null)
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

class TaskPenaltyListItemShimmer extends StatelessWidget {
  const TaskPenaltyListItemShimmer({super.key});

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
                    children: [
                      TextShimmer(width: 160),
                      Gap(Spacing.small),
                      TextShimmer(width: 120),
                    ],
                  ),
                ),
              ],
            ),
            Gap(Spacing.medium),
            BoxShimmer(width: double.infinity, height: 40),
            Gap(Spacing.small),
            Row(
              children: [
                TextShimmer(width: 100),
                Spacer(),
                TextShimmer(width: 120),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _DecisionBadge extends StatelessWidget {
  const _DecisionBadge({required this.label, required this.color});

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
        style: context.textTheme.labelSmall?.copyWith(
          color: color,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _InfoTile extends StatelessWidget {
  const _InfoTile({required this.label, required this.value});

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
            style: context.textTheme.labelSmall?.copyWith(
              color: context.colorScheme.onSurface.applyOpacity(0.55),
            ),
          ),
          const Gap(Spacing.xSmall),
          Text(
            value,
            style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}
