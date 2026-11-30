import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart'
    show ScheduleTimeColumn, AttemptHistorySelector, RescheduledReasonCard, StatusHistoryTimeline;
import 'package:security_saas/src/presentation/ui/profile/options/task/task_skip_reason.dart';
import 'package:security_saas/src/utils/enum.dart';

class SliverTaskList extends StatelessWidget {
  const SliverTaskList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

class TaskLogsItemView extends StatelessWidget {
  final ScheduleTaskResponse data;
  final bool isDetail;
  final void Function()? onTap;
  final int selectedAttemptIndex;
  final ValueChanged<int>? onAttemptSelected;
  final VoidCallback? onApplyPenalty;
  final VoidCallback? onWaivePenalty;
  final VoidCallback? onAddExtraTask;

  const TaskLogsItemView({
    super.key,
    required this.data,
    this.isDetail = false,
    this.onTap,
    this.selectedAttemptIndex = 0,
    this.onAttemptSelected,
    this.onApplyPenalty,
    this.onWaivePenalty,
    this.onAddExtraTask,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);

    final viewer = UserType.fromValue(userData?.userType);
    final currentAttempt = selectedTaskAttempt(data, selectedAttemptIndex);
    final latestAttempt = isLatestTaskAttempt(data, selectedAttemptIndex);
    final statusView = resolveScheduledTaskStatus(
      data: data,
      l10n: l10n,
      viewer: viewer,
      timezone: timezone,
      colorScheme: colorScheme,
      attemptStatus: TasksStatus.fromValue(currentAttempt?.status),
      isLatestAttempt: latestAttempt,
    );
    final approvalView = resolveAttemptApprovalStatus(
      data: data,
      attempt: currentAttempt,
      isLatestAttempt: latestAttempt,
      l10n: l10n,
      timezone: timezone,
    );
    final isIncomplete = statusView.tone == ScheduledTaskStatusTone.incomplete;
    final skipped = hasTaskSkipReason(data.skipReason);
    final hasPenaltyDecision = data.incompletePenaltyDecision != null;
    final isPenaltyApplied = data.incompletePenaltyDecision == IncompleteTaskPenaltyDecision.applied.value;

    final mainCard = CommonCard(
      borderRadius: ShapeBorderRadius.medium,
      color: colorScheme.surfaceContainerHighest,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: PaddingValue.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  spacing: Spacing.small,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: Spacing.xMedium,
                        children: [
                          if (data.task?.title != null)
                            Text(
                              data.task!.title!.capitalize,
                              style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            ),
                          if (data.task?.resolvedAssigneeName.isNotEmpty ?? false) ...[
                            Row(
                              children: [
                                SvgImageFromAsset(
                                  (data.task?.isSiteAssignee ?? false) ? SvgIcons.icnSite : SvgIcons.icnProfile,
                                  height: 14,
                                  color: colorScheme.onSurface.applyOpacity(0.55),
                                ),
                                const Gap(Spacing.xSmall),
                                Expanded(
                                  child: Text(
                                    data.task!.resolvedAssigneeName.capitalize,
                                    style: textTheme.bodySmall?.copyWith(
                                      color: colorScheme.onSurface.applyOpacity(0.55),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                          Wrap(
                            spacing: Spacing.small,
                            children: [
                              if (data.type != null)
                                _BadgeTile(label: data.type!.getLocalizedValue(), color: colorScheme.primary),
                              if (data.task?.priority != null)
                                _BadgeTile(
                                  label: data.task!.priority!.getLocalizedValue(),
                                  color: data.task!.priority!.color,
                                ),
                              if (statusView.isOverlay)
                                _BadgeTile(label: statusView.label, color: statusView.color),
                            ],
                          ),
                        ],
                      ),
                    ),
                    if (data.task?.isCreatedByUser(userData?.id) == true && (data.task?.pendingApprovalCount ?? 0) > 0)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(color: colorScheme.error, borderRadius: ShapeBorderRadius.small),
                        child: Text(
                          '${data.task!.pendingApprovalCount}',
                          style: textTheme.labelSmall?.copyWith(
                            color: colorScheme.onError,
                            fontWeight: FontWeight.bold,
                            fontSize: 10,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
            child: Row(
              children: [
                Expanded(
                  child: ScheduleTimeColumn(
                    label: l10n.startDateTitle.replaceAll(':', ''),
                    date: data.startDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '-',
                    alignEnd: false,
                  ),
                ),
                Container(
                  width: 1,
                  height: 30,
                  color: colorScheme.outlineVariant,
                  margin: const EdgeInsets.symmetric(horizontal: Spacing.medium),
                ),
                Expanded(
                  child: ScheduleTimeColumn(
                    label: l10n.endDateTitle.replaceAll(':', ''),
                    date: data.endDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '-',
                    alignEnd: true,
                  ),
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: PaddingValue.normal,
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: _StatusTile(
                        label: l10n.statusTitle.replaceAll(':', ''),
                        statusLabel: statusView.label,
                        statusColor: statusView.color,
                        caption: statusView.caption,
                      ),
                    ),
                    const Gap(Spacing.small),
                    Expanded(
                      child: _StatusTile(
                        label: l10n.approvalStatus,
                        statusLabel: approvalView.label,
                        statusColor: approvalView.color,
                        caption: approvalView.caption,
                      ),
                    ),
                  ],
                ),
                if (hasPenaltyDecision) ...[
                  const Gap(Spacing.small),
                  Row(
                    children: [
                      Expanded(
                        child: _StatusTile(
                          label: l10n.taskPenalty,
                          statusLabel: isPenaltyApplied
                              ? '${l10n.penaltyApplied} (${data.incompletePenaltyAmount})'
                              : l10n.penaltyWaived,
                          statusColor: isPenaltyApplied ? colorScheme.error : colorScheme.onSurface.applyOpacity(0.55),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );

    if (!isDetail) {
      return GestureDetector(onTap: onTap, child: mainCard);
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Spacing.normal,
      children: [
        mainCard,
        if (data.task?.description?.isNotEmpty ?? false)
          CommonCard(
            borderRadius: ShapeBorderRadius.medium,
            color: colorScheme.surfaceContainerHighest,
            padding: PaddingValue.normal,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l10n.description,
                  style: textTheme.labelSmall?.copyWith(
                    color: colorScheme.onSurface.applyOpacity(0.45),
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const Gap(Spacing.xSmall),
                Text(data.task!.description!, style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface)),
              ],
            ),
          ),
        if ((data.attempts?.length ?? 0) > 1)
          CommonCard(
            borderRadius: ShapeBorderRadius.medium,
            color: colorScheme.surfaceContainerHighest,
            padding: PaddingValue.zero,
            child: AttemptHistorySelector(
              count: data.attempts!.length,
              selectedIndex: selectedAttemptIndex,
              onSelect: (index) => onAttemptSelected?.call(index),
            ),
          ),
        (() {
          final attemptsList = data.attempts ?? [];
          final currentAttempt = (attemptsList.isNotEmpty && selectedAttemptIndex < attemptsList.length)
              ? attemptsList[selectedAttemptIndex]
              : null;

          final reason = currentAttempt?.rescheduleReason ?? data.rescheduledReason;
          final date = currentAttempt?.rescheduledAt ?? data.rescheduledAt ?? data.startDate;

          if (reason != null && reason.isNotEmpty) {
            return RescheduledReasonCard(reason: reason, date: date);
          }
          return const SizedBox.shrink();
        })(),
        CommonCard(
          borderRadius: ShapeBorderRadius.medium,
          color: colorScheme.surfaceContainerHighest,
          padding: PaddingValue.zero,
          child: StatusHistoryTimeline(data: data, selectedAttemptIndex: selectedAttemptIndex),
        ),
        if (isIncomplete && !skipped && !hasPenaltyDecision && data.isSalaryReleasedForTaskMonth != true)
          if (onApplyPenalty != null || onWaivePenalty != null || onAddExtraTask != null)
            Row(
              children: [
                if (onApplyPenalty != null) ...[
                  Expanded(
                    child: OutlinedButton(
                      onPressed: onApplyPenalty,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: colorScheme.error,
                        side: BorderSide(color: colorScheme.error),
                      ),
                      child: Text(l10n.applyPenalty),
                    ),
                  ),
                ],
                if (onApplyPenalty != null && (onWaivePenalty != null || onAddExtraTask != null))
                  const Gap(Spacing.small),
                if (onWaivePenalty != null) ...[
                  Expanded(
                    child: OutlinedButton(onPressed: onWaivePenalty, child: Text(l10n.waivePenalty)),
                  ),
                ],
                if (onWaivePenalty != null && onAddExtraTask != null) const Gap(Spacing.small),
                if (onAddExtraTask != null) ...[
                  Expanded(
                    child: OutlinedButton(
                      onPressed: onAddExtraTask,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: colorScheme.primary,
                        side: BorderSide(color: colorScheme.primary),
                      ),
                      child: Text(l10n.addExtraTask),
                    ),
                  ),
                ],
              ],
            ),
      ],
    );
  }
}

class TaskLogsItemShimmer extends StatelessWidget {
  final int tabIndex;

  const TaskLogsItemShimmer({super.key, this.tabIndex = 0});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;

    return CommonCard(
      borderRadius: ShapeBorderRadius.medium,
      color: colorScheme.surfaceContainerHighest,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: PaddingValue.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  spacing: Spacing.small,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: Spacing.xMedium,
                        children: [
                          const TextShimmer(width: 150),
                          Wrap(
                            spacing: Spacing.small,
                            children: [
                              Container(
                                width: 80,
                                height: 24,
                                decoration: BoxDecoration(
                                  color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: const TextShimmer(width: double.infinity),
                              ),
                              Container(
                                width: 60,
                                height: 24,
                                decoration: BoxDecoration(
                                  color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: const TextShimmer(width: double.infinity),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.startDateTitle.replaceAll(':', ''),
                        style: context.textTheme.labelSmall?.copyWith(
                          color: colorScheme.onSurface.applyOpacity(0.45),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const Gap(Spacing.xSmall),
                      const TextShimmer(width: 80),
                    ],
                  ),
                ),
                Container(
                  width: 1,
                  height: 30,
                  color: colorScheme.outlineVariant,
                  margin: const EdgeInsets.symmetric(horizontal: Spacing.medium),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        l10n.endDateTitle.replaceAll(':', ''),
                        style: context.textTheme.labelSmall?.copyWith(
                          color: colorScheme.onSurface.applyOpacity(0.45),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const Gap(Spacing.xSmall),
                      const TextShimmer(width: 80),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: PaddingValue.normal,
            child: Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.small + 2, vertical: Spacing.small),
                    decoration: BoxDecoration(
                      color: colorScheme.onSurface.applyOpacity(0.04),
                      borderRadius: ShapeBorderRadius.medium,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l10n.statusTitle.replaceAll(':', ''),
                          style: context.textTheme.labelSmall?.copyWith(
                            color: colorScheme.onSurface.applyOpacity(0.45),
                            fontWeight: FontWeight.w600,
                            fontSize: 10,
                            letterSpacing: 0.5,
                          ),
                        ),
                        const Gap(3),
                        const TextShimmer(width: 80),
                      ],
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.small + 2, vertical: Spacing.small),
                    decoration: BoxDecoration(
                      color: colorScheme.onSurface.applyOpacity(0.04),
                      borderRadius: ShapeBorderRadius.medium,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l10n.approvalStatus,
                          style: context.textTheme.labelSmall?.copyWith(
                            color: colorScheme.onSurface.applyOpacity(0.45),
                            fontWeight: FontWeight.w600,
                            fontSize: 10,
                            letterSpacing: 0.5,
                          ),
                        ),
                        const Gap(3),
                        const TextShimmer(width: 80),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (tabIndex == TasksReportTabType.logs.value) ...[
            const CommonDivider(paddingSize: Spacing.none),
            Padding(
              padding: PaddingValue.normal,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const TextShimmer(width: 120), // "Task Documents :" label
                  const Gap(Spacing.small),
                  // File grid shimmer
                  Container(
                    height: 80,
                    decoration: BoxDecoration(
                      color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Container(
                            margin: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: colorScheme.surface.applyOpacity(0.7),
                              borderRadius: BorderRadius.circular(6),
                            ),
                          ),
                        ),
                        Expanded(
                          child: Container(
                            margin: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: colorScheme.surface.applyOpacity(0.7),
                              borderRadius: BorderRadius.circular(6),
                            ),
                          ),
                        ),
                        Expanded(
                          child: Container(
                            margin: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: colorScheme.surface.applyOpacity(0.7),
                              borderRadius: BorderRadius.circular(6),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _StatusTile extends StatelessWidget {
  const _StatusTile({required this.label, required this.statusLabel, this.statusColor, this.caption});

  final String label;
  final String statusLabel;
  final Color? statusColor;
  final String? caption;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small + 2, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.onSurface.applyOpacity(0.04),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: textTheme.labelSmall?.copyWith(
              color: mutedColor,
              fontWeight: FontWeight.w600,
              fontSize: 10,
              letterSpacing: 0.5,
            ),
          ),
          const Gap(3),
          Text(
            statusLabel,
            style: textTheme.bodySmall?.copyWith(color: statusColor, fontWeight: FontWeight.w600),
          ),
          if (caption != null && caption!.isNotEmpty) ...[
            const Gap(2),
            Text(
              caption!,
              style: textTheme.labelSmall?.copyWith(color: mutedColor, fontWeight: FontWeight.w500),
            ),
          ],
        ],
      ),
    );
  }
}

class _BadgeTile extends StatelessWidget {
  final String label;
  final Color color;

  const _BadgeTile({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.applyOpacity(0.1),
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: color.applyOpacity(0.5)),
      ),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(color: color, fontSize: 10, fontWeight: FontWeight.bold),
      ),
    );
  }
}
