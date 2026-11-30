import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/data/services/network/response/task_note_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart' show CommonTileButton;
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../../logic/user_profile.dart';
import '../../task_skip_reason.dart';

export 'task_details_filter_dialog.dart';

class TaskDetailsArgs {
  final String? id;

  const TaskDetailsArgs({this.id});

  Map<String, dynamic> toMap() {
    return {'id': id};
  }

  factory TaskDetailsArgs.fromMap(Map<String, dynamic> map) {
    return TaskDetailsArgs(id: map['id'] as String?);
  }
}

class TaskDetailsItemView extends StatelessWidget {
  const TaskDetailsItemView({
    super.key,
    required this.data,
    this.showEditButton = true,
    this.showDeleteButton = true,
    required this.onDeleteTap,
    this.onApproveTap,
    this.onRejectTap,
    this.onRescheduleTap,
    this.onCloseTap,
    this.attemptsCount,
    this.canRescheduleIncomplete = false,
    this.selectedAttemptIndex = 0,
    this.onAttemptSelected,
    this.onApplyPenalty,
    this.onAddExtraTask,
    this.onCancelDayTap,
  });

  final ScheduleTaskResponse data;
  final bool showEditButton;
  final bool showDeleteButton;
  final VoidCallback onDeleteTap;
  final VoidCallback? onApproveTap;
  final VoidCallback? onRejectTap;
  final VoidCallback? onRescheduleTap;
  final VoidCallback? onCloseTap;
  final bool canRescheduleIncomplete;
  final int? attemptsCount;
  final int selectedAttemptIndex;
  final VoidCallback? onApplyPenalty;
  final VoidCallback? onAddExtraTask;
  final VoidCallback? onCancelDayTap;
  final ValueChanged<int>? onAttemptSelected;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final status = data.status;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canViewDelete = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.taskScheduledDelete.key);

    final isPending = status == TasksStatus.pending;
    final skipped = hasTaskSkipReason(data.skipReason);
    final isDeleteVisible = showDeleteButton && isPending && canViewDelete && !skipped;
    final viewer = UserType.fromValue(userData?.userType);
    final currentAttempt = selectedTaskAttempt(data, selectedAttemptIndex);
    final latestAttempt = isLatestTaskAttempt(data, selectedAttemptIndex);
    final statusView = resolveScheduledTaskStatus(
      data: data,
      l10n: context.localizations,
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
      l10n: context.localizations,
      timezone: timezone,
    );

    final l10n = context.localizations;
    final taskType = TaskType.values
        .firstWhereOrNull((element) => element.value == data.type?.value)
        ?.getLocalizedValue();
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.normal,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      radius: 24,
                      backgroundColor: colorScheme.primary.applyOpacity(0.1),
                      child: SvgImageFromAsset.square(SvgIcons.icnCalendar, size: 24, color: colorScheme.primary),
                    ),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (data.task?.title?.isNotEmpty ?? false) ...[
                            Text(
                              data.task!.title!.capitalize,
                              style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            ),
                          ],
                          if (data.task?.resolvedAssigneeName.isNotEmpty ?? false) ...[
                            const Gap(Spacing.xSmall),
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
                          if (data.type != null || data.task?.priority != null) ...[
                            const Gap(Spacing.xSmall),
                            Wrap(
                              spacing: Spacing.small,
                              children: [
                                if (data.type != null) TaskBadgeTile(label: taskType ?? '', color: colorScheme.primary),
                                if (data.task?.priority != null)
                                  TaskBadgeTile(
                                    label: data.task!.priority!.getLocalizedValue(),
                                    color: data.task!.priority!.color,
                                  ),
                              ],
                            ),
                          ],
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
              if (data.task?.description?.isNotEmpty ?? false) ...[
                Padding(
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
                const CommonDivider(paddingSize: Spacing.none),
              ],
              Padding(
                padding: PaddingValue.normal,
                child: Row(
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
              ),
              Builder(
                builder: (context) {
                  final int decision = data.incompletePenaltyDecision ?? 0;
                  final bool isApplied = decision == 1;
                  final bool isWaived = decision == 2;

                  if (!isApplied && !isWaived) return const SizedBox.shrink();

                  final String penaltyLabel = isWaived ? l10n.penaltyWaived : l10n.penaltyApplied;
                  final Color penaltyColor = isWaived
                      ? colorScheme.onSurface.withValues(alpha: 0.5)
                      : AppColors.redColor;
                  final String? amountText = isApplied ? 'KWD ${data.incompletePenaltyAmount ?? 0}' : null;

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Gap(Spacing.small),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.normal),
                        child: Row(
                          children: [
                            Expanded(
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: Spacing.small + 2,
                                  vertical: Spacing.small,
                                ),
                                decoration: BoxDecoration(
                                  color: colorScheme.onSurface.withValues(alpha: 0.04),
                                  borderRadius: ShapeBorderRadius.medium,
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      l10n.taskPenalty,
                                      style: textTheme.labelSmall?.copyWith(
                                        color: colorScheme.onSurface.withValues(alpha: 0.45),
                                        fontWeight: FontWeight.w600,
                                        fontSize: 10,
                                        letterSpacing: 0.5,
                                      ),
                                    ),
                                    const Gap(3),
                                    Text(
                                      penaltyLabel,
                                      style: textTheme.bodySmall?.copyWith(
                                        color: penaltyColor,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    if (amountText != null) ...[
                                      const Gap(2),
                                      Text(
                                        amountText,
                                        style: textTheme.labelSmall?.copyWith(
                                          color: colorScheme.onSurface.withValues(alpha: 0.6),
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ),
                            const Gap(Spacing.small),
                            const Spacer(),
                          ],
                        ),
                      ),
                      const Gap(Spacing.normal),
                    ],
                  );
                },
              ),
              if (((data.attempts?.isNotEmpty ?? false) ? data.attempts!.length : (attemptsCount ?? 0)) > 1) ...[
                const CommonDivider(paddingSize: Spacing.none),
                AttemptHistorySelector(
                  count: (data.attempts?.isNotEmpty ?? false) ? data.attempts!.length : (attemptsCount ?? 0),
                  selectedIndex: selectedAttemptIndex,
                  onSelect: (index) => onAttemptSelected?.call(index),
                ),
              ],
              (() {
                final attemptsList = data.attempts ?? [];
                final currentAttempt = (attemptsList.isNotEmpty && selectedAttemptIndex < attemptsList.length)
                    ? attemptsList[selectedAttemptIndex]
                    : null;

                final reason = currentAttempt?.rescheduleReason ?? data.rescheduledReason;
                final date = currentAttempt?.rescheduledAt ?? data.rescheduledAt ?? data.startDate;

                if (reason != null && reason.isNotEmpty) {
                  return Column(
                    children: [
                      const Gap(Spacing.small),
                      RescheduledReasonCard(reason: reason, date: date),
                    ],
                  );
                }
                return const SizedBox.shrink();
              })(),
              StatusHistoryTimeline(data: data, selectedAttemptIndex: selectedAttemptIndex),
              (() {
                final attemptsList = data.attempts ?? [];
                final totalAttempts = (attemptsList.isNotEmpty) ? attemptsList.length : (attemptsCount ?? 0);
                final isLatestAttempt = totalAttempts <= 1 || selectedAttemptIndex >= (totalAttempts - 1);

                final currentAttempt = attemptsList.isNotEmpty && selectedAttemptIndex < attemptsList.length
                    ? attemptsList[selectedAttemptIndex]
                    : null;

                final isCurrentAttemptCompleted = currentAttempt != null
                    ? (currentAttempt.status == 3 || currentAttempt.status == TasksStatus.completed.value)
                    : data.status == TasksStatus.completed;

                final canApproveOrReschedule =
                    isLatestAttempt &&
                    isCurrentAttemptCompleted &&
                    (data.isApproved == null || data.isApproved == TaskApprovalStatus.pending);

                final isIncomplete = isTaskIncompleteDisplay(
                  status: data.status,
                  deadlineAt: data.deadlineAt,
                  skipReason: data.skipReason,
                  viewer: viewer,
                );
                final isSkippedPending = isSkippedPendingTask(data);

                final hasPenaltyDecision =
                    data.hasTaskLinkedPenalty == true ||
                    data.incompletePenaltyDecision == IncompleteTaskPenaltyDecision.applied.value ||
                    data.incompletePenaltyDecision == IncompleteTaskPenaltyDecision.waived.value ||
                    data.isIncompletePenaltyLocked == true ||
                    data.isSalaryReleasedForTaskMonth == true;

                final showReschedule =
                    isLatestAttempt &&
                    (canApproveOrReschedule || (isIncomplete && canRescheduleIncomplete) || isSkippedPending) &&
                    (onRescheduleTap != null || onRejectTap != null);
                final showApplyPenalty =
                    isLatestAttempt &&
                    !skipped &&
                    (isIncomplete || data.status == TasksStatus.rescheduled) &&
                    !hasPenaltyDecision &&
                    onApplyPenalty != null;
                final showAddTask =
                    isLatestAttempt && !skipped && (canApproveOrReschedule || isIncomplete) && onAddExtraTask != null;
                final showCancelDay = isLatestAttempt && isSkippedPending && onCancelDayTap != null;
                final showApprove = canApproveOrReschedule && onApproveTap != null;

                final buttons = <Widget>[];

                if (showReschedule) {
                  buttons.add(
                    Expanded(
                      child: CommonTileButton(
                        onTap: (onRescheduleTap ?? onRejectTap)!,
                        text: context.localizations.reschedule,
                        color: const Color(0xFFE5A638),
                      ),
                    ),
                  );
                }

                if (showCancelDay) {
                  buttons.add(
                    Expanded(
                      child: CommonTileButton(
                        onTap: onCancelDayTap!,
                        text: context.localizations.taskCancelDay,
                        color: colorScheme.error,
                      ),
                    ),
                  );
                }

                if (showApplyPenalty) {
                  buttons.add(
                    Expanded(
                      child: CommonTileButton(
                        onTap: onApplyPenalty!,
                        text: context.localizations.applyPenalty,
                        color: AppColors.redColor,
                      ),
                    ),
                  );
                }

                if (showAddTask) {
                  buttons.add(
                    Expanded(
                      child: CommonTileButton(
                        onTap: onAddExtraTask!,
                        text: context.localizations.addTask,
                        color: colorScheme.onSurface.applyOpacity(0.7),
                      ),
                    ),
                  );
                }

                if (showApprove) {
                  buttons.add(
                    Expanded(
                      child: CommonTileButton(
                        onTap: onApproveTap!,
                        text: context.localizations.approve,
                        color: TaskApprovalStatus.approved.color,
                      ),
                    ),
                  );
                }

                if (buttons.isNotEmpty) {
                  final children = <Widget>[];
                  for (var i = 0; i < buttons.length; i++) {
                    if (i > 0) children.add(const CommonVerticalDivider());
                    children.add(buttons[i]);
                  }

                  return Column(
                    children: [
                      const Gap(Spacing.medium),
                      const CommonDivider(paddingSize: Spacing.none),
                      Row(children: children),
                    ],
                  );
                }
                return const SizedBox.shrink();
              })(),
              if (isDeleteVisible) ...[
                const CommonDivider(paddingSize: Spacing.none),
                const Gap(Spacing.xSmall),
                Row(
                  children: [
                    Expanded(
                      child: CommonTileButton(
                        onTap: onDeleteTap,
                        text: context.localizations.delete,
                        color: colorScheme.error,
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.xSmall),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class TaskDetailsShimmer extends StatelessWidget {
  const TaskDetailsShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header Section Shimmer (Avatar, Title, Assignee, Badges)
              const Padding(
                padding: PaddingValue.normal,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(size: 48),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          BoxShimmer(width: 150, height: 16, radius: 4),
                          Gap(Spacing.xSmall),
                          Row(
                            children: [
                              IconShimmer(size: 14, radius: 4),
                              Gap(Spacing.xSmall),
                              BoxShimmer(width: 120, height: 12, radius: 4),
                            ],
                          ),
                          Gap(Spacing.small),
                          Wrap(
                            spacing: Spacing.small,
                            runSpacing: Spacing.xSmall,
                            children: [
                              BoxShimmer(width: 70, height: 22, radius: 10),
                              BoxShimmer(width: 60, height: 22, radius: 10),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),

              // Start & End Date Section Shimmer
              Padding(
                padding: PaddingValue.normal,
                child: Row(
                  children: [
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          BoxShimmer(width: 70, height: 10, radius: 4),
                          Gap(Spacing.xSmall),
                          BoxShimmer(width: 100, height: 14, radius: 4),
                        ],
                      ),
                    ),
                    Container(
                      width: 1,
                      height: 30,
                      color: colorScheme.outlineVariant,
                      margin: const EdgeInsets.symmetric(horizontal: Spacing.medium),
                    ),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          BoxShimmer(width: 70, height: 10, radius: 4),
                          Gap(Spacing.xSmall),
                          BoxShimmer(width: 100, height: 14, radius: 4),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),

              // Description Section Shimmer
              const Padding(
                padding: PaddingValue.normal,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    BoxShimmer(width: 80, height: 10, radius: 4),
                    Gap(Spacing.xSmall),
                    BoxShimmer(width: double.infinity, height: 12, radius: 4),
                    Gap(Spacing.xSmall),
                    BoxShimmer(width: 220, height: 12, radius: 4),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),

              // Status Tiles Row Shimmer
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
                        child: const Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            BoxShimmer(width: 50, height: 10, radius: 4),
                            Gap(4),
                            BoxShimmer(width: 80, height: 14, radius: 4),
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
                        child: const Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            BoxShimmer(width: 90, height: 10, radius: 4),
                            Gap(4),
                            BoxShimmer(width: 70, height: 14, radius: 4),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // Attempt History Selector Pills Shimmer
              const CommonDivider(paddingSize: Spacing.none),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
                child: Row(
                  children: [
                    BoxShimmer(width: 80, height: 28, radius: 14),
                    Gap(Spacing.small),
                    BoxShimmer(width: 80, height: 28, radius: 14),
                  ],
                ),
              ),

              // Status History Timeline Shimmer
              const CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: PaddingValue.normal,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const BoxShimmer(width: 130, height: 14, radius: 4),
                    const Gap(Spacing.medium),
                    for (int i = 0; i < 2; i++) ...[
                      IntrinsicHeight(
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Column(
                              children: [
                                Container(
                                  margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                                  height: 14,
                                  width: 14,
                                  decoration: BoxDecoration(
                                    color: colorScheme.onPrimaryContainer.applyOpacity(0.1),
                                    shape: BoxShape.circle,
                                    border: Border.all(
                                      color: colorScheme.onPrimaryContainer.applyOpacity(0.3),
                                      width: 2,
                                    ),
                                  ),
                                ),
                                if (i < 1)
                                  Expanded(
                                    child: Container(
                                      width: 1.5,
                                      color: colorScheme.onPrimaryContainer.applyOpacity(0.3),
                                    ),
                                  ),
                              ],
                            ),
                            const Gap(Spacing.small),
                            const Expanded(
                              child: Padding(
                                padding: EdgeInsets.only(bottom: Spacing.medium),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        BoxShimmer(width: 110, height: 14, radius: 4),
                                        BoxShimmer(width: 64, height: 18, radius: 10),
                                      ],
                                    ),
                                    Gap(Spacing.xSmall),
                                    BoxShimmer(width: 130, height: 10, radius: 4),
                                    Gap(Spacing.xSmall),
                                    BoxShimmer(width: double.infinity, height: 12, radius: 4),
                                  ],
                                ),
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
    );
  }
}

Future<void> onCancelSkippedTaskDay(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.cancel, fit: BoxFit.cover),
        title: localizations.taskCancelDay,
        description: localizations.taskCancelSkippedConfirm,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.taskCancelDay),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onDeleteScheduleTask(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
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

class TaskBadgeTile extends StatelessWidget {
  final String label;
  final Color color;

  const TaskBadgeTile({super.key, required this.label, required this.color});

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

class ScheduleTimeColumn extends StatelessWidget {
  const ScheduleTimeColumn({super.key, required this.label, required this.date, required this.alignEnd});

  final String label;
  final String date;
  final bool alignEnd;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);
    final dateColor = colorScheme.onSurface.applyOpacity(0.55);

    final labelStyle = textTheme.labelSmall?.copyWith(
      color: mutedColor,
      fontWeight: FontWeight.w600,
      fontSize: 10,
      letterSpacing: 0.5,
    );
    final dateStyle = textTheme.bodySmall?.copyWith(color: dateColor, fontWeight: FontWeight.bold);

    final align = alignEnd ? CrossAxisAlignment.end : CrossAxisAlignment.start;
    final textAlign = alignEnd ? TextAlign.end : TextAlign.start;

    return Column(
      crossAxisAlignment: align,
      children: [
        Text(label, style: labelStyle, textAlign: textAlign),
        const Gap(3),
        Text(date, style: dateStyle, textAlign: textAlign),
      ],
    );
  }
}

class AttemptHistorySelector extends StatelessWidget {
  const AttemptHistorySelector({super.key, required this.count, required this.selectedIndex, required this.onSelect});

  final int count;
  final int selectedIndex;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    if (count <= 1) return const SizedBox.shrink();

    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Container(
      width: double.infinity,
      padding: PaddingValue.normal,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            context.localizations.attemptHistory.toUpperCase(),
            style: textTheme.labelSmall?.copyWith(
              color: colorScheme.onSurface.applyOpacity(0.45),
              fontWeight: FontWeight.w700,
              letterSpacing: 0.5,
              fontSize: 11,
            ),
          ),
          const Gap(Spacing.small),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: List.generate(count, (index) {
                final isSelected = index == selectedIndex;
                return Padding(
                  padding: const EdgeInsets.only(right: Spacing.small),
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      onTap: () => onSelect(index),
                      borderRadius: BorderRadius.circular(20),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.xSmall + 2),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? colorScheme.onSurface.applyOpacity(0.18)
                              : colorScheme.onSurface.applyOpacity(0.04),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: isSelected
                                ? colorScheme.onSurface.applyOpacity(0.35)
                                : colorScheme.outlineVariant.applyOpacity(0.3),
                          ),
                        ),
                        child: Text(
                          context.localizations.attemptCountItem(index + 1),
                          style: textTheme.bodySmall?.copyWith(
                            fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                            color: isSelected ? colorScheme.onSurface : colorScheme.onSurface.applyOpacity(0.6),
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              }),
            ),
          ),
        ],
      ),
    );
  }
}

class RescheduledReasonCard extends StatelessWidget {
  const RescheduledReasonCard({super.key, required this.reason, this.date});

  final String reason;
  final DateTime? date;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    const goldColor = Color(0xFFE5A638);

    return Container(
      width: double.infinity,
      margin: const EdgeInsets.all(Spacing.small),
      padding: PaddingValue.normal,
      decoration: BoxDecoration(
        color: goldColor.applyOpacity(0.08),
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: goldColor.applyOpacity(0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                context.localizations.rescheduledReason.toUpperCase(),
                style: textTheme.labelSmall?.copyWith(
                  color: goldColor,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 0.5,
                  fontSize: 11,
                ),
              ),
              if (date != null)
                Text(
                  date!.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a'),
                  style: textTheme.labelSmall?.copyWith(color: goldColor.applyOpacity(0.8), fontSize: 10),
                ),
            ],
          ),
          const Gap(Spacing.xSmall + 2),
          Text(
            reason,
            style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface, fontWeight: FontWeight.w500),
          ),
        ],
      ),
    );
  }
}

class StatusHistoryTimeline extends StatelessWidget {
  const StatusHistoryTimeline({super.key, required this.data, this.selectedAttemptIndex = 0});

  final ScheduleTaskResponse data;
  final int selectedAttemptIndex;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    final nodes = _buildNodes(data, l10n);

    if (nodes.isEmpty) return const SizedBox.shrink();

    return Padding(
      padding: PaddingValue.normal,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.statusHistory.toUpperCase(),
            style: textTheme.labelSmall?.copyWith(
              color: colorScheme.onSurface.applyOpacity(0.45),
              fontWeight: FontWeight.w700,
              letterSpacing: 0.5,
              fontSize: 11,
            ),
          ),
          const Gap(Spacing.medium),
          ListView.builder(
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            padding: EdgeInsets.zero,
            itemCount: nodes.length,
            itemBuilder: (context, index) {
              final node = nodes[index];
              final isLast = index == nodes.length - 1;

              return IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: 24,
                      child: Column(
                        children: [
                          Container(
                            width: 14,
                            height: 14,
                            margin: const EdgeInsets.only(top: 2),
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: colorScheme.surface,
                              border: Border.all(color: node.statusColor, width: 2.5),
                            ),
                          ),
                          if (!isLast)
                            Expanded(child: Container(width: 2, color: colorScheme.onSurface.applyOpacity(0.15))),
                        ],
                      ),
                    ),
                    const Gap(Spacing.small),
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.only(bottom: isLast ? 0 : Spacing.medium),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              node.title,
                              style: textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: colorScheme.onSurface,
                              ),
                            ),
                            if (node.noteText != null && node.noteText!.isNotEmpty) ...[
                              const Gap(4),
                              Text(
                                node.noteText!,
                                style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.8)),
                              ),
                            ],
                            if (node.date != null) ...[
                              const Gap(4),
                              Text(
                                node.date!.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a'),
                                style: textTheme.labelSmall?.copyWith(
                                  color: colorScheme.onSurface.applyOpacity(0.45),
                                  fontSize: 10,
                                ),
                              ),
                            ],
                            if (node.images != null && node.images!.isNotEmpty) ...[
                              const Gap(Spacing.medium),
                              SizedBox(
                                height: 60,
                                child: ListView.separated(
                                  scrollDirection: Axis.horizontal,
                                  itemCount: node.images!.length,
                                  separatorBuilder: (context, idx) => const Gap(Spacing.small),
                                  itemBuilder: (context, idx) {
                                    final doc = node.images![idx];
                                    return GestureDetector(
                                      onTap: () {
                                        onTapFile(
                                          mediaMessage: doc.fileUrl ?? '',
                                          context: context,
                                          videoBaseUrl: AppEnvironment.fromDartEnvironment().imageBaseUrl,
                                        );
                                      },
                                      child: NetworkImageBuilder(
                                        height: 60,
                                        width: 60,
                                        borderRadius: ShapeBorderRadius.small,
                                        imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${doc.fileUrl}',
                                        placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder),
                                      ),
                                    );
                                  },
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  List<_TimelineNodeData> _buildNodes(ScheduleTaskResponse data, AppLocalizations l10n) {
    final nodes = <_TimelineNodeData>[];

    // Priority 1: Check if data.attempts contains statusHistory!
    if (data.attempts != null && data.attempts!.isNotEmpty) {
      final attemptIdx = selectedAttemptIndex < data.attempts!.length ? selectedAttemptIndex : 0;
      final currentAttempt = data.attempts![attemptIdx];
      final historyList = currentAttempt.statusHistory ?? [];

      if (historyList.isNotEmpty) {
        final isLatest = isLatestTaskAttempt(data, attemptIdx);
        for (var index = 0; index < historyList.length; index++) {
          final sh = historyList[index];
          final statusVal = sh.status;
          final statusEnum = TasksStatus.values.firstWhereOrNull((e) => e.value == statusVal);
          final showRescheduledTaskStatus =
              index == historyList.length - 1 &&
              isLatest &&
              data.status == TasksStatus.rescheduled &&
              statusVal == TasksStatus.pending.value;

          String title;
          Color color;
          String? imagesLabel;

          if (showRescheduledTaskStatus) {
            title = TasksStatus.rescheduled.getLocalizedValue();
            color = TasksStatus.rescheduled.color ?? AppColors.purple;
            imagesLabel = l10n.rescheduledTaskImages;
          } else {
            switch (statusVal) {
              case 1:
                title = TasksStatus.pending.getLocalizedValue();
                color = TasksStatus.pending.color ?? AppColors.yellowColor;
                imagesLabel = l10n.pendingTaskImages;
                break;
              case 2:
                title = TasksStatus.inProgress.getLocalizedValue();
                color = TasksStatus.inProgress.color ?? AppColors.blueColor;
                imagesLabel = l10n.inProgressTaskImages;
                break;
              case 3:
                title = TasksStatus.completed.getLocalizedValue();
                color = TasksStatus.completed.color ?? AppColors.greenColor;
                imagesLabel = l10n.completedTaskImages;
                break;
              case 4:
                title = TasksStatus.cancel.getLocalizedValue();
                color = TasksStatus.cancel.color ?? AppColors.redColor;
                imagesLabel = l10n.cancelledTaskImages;
                break;
              case 5:
                title = TasksStatus.rescheduled.getLocalizedValue();
                color = TasksStatus.rescheduled.color ?? AppColors.purple;
                imagesLabel = l10n.rescheduledTaskImages;
                break;
              default:
                title = statusEnum?.getLocalizedValue() ?? '${l10n.statusTitle} $statusVal';
                color = statusEnum?.color ?? AppColors.blueColor;
                imagesLabel = l10n.taskImages;
            }
          }

          List<DocumentResponseModel>? docs;
          if (sh.documents != null && sh.documents!.isNotEmpty) {
            docs = sh.documents!.map((url) => DocumentResponseModel(fileUrl: url)).toList();
          } else if (statusVal == 1 && (data.taskDocuments?.isNotEmpty ?? false)) {
            docs = data.taskDocuments;
          }

          nodes.add(
            _TimelineNodeData(
              title: title,
              statusColor: color,
              noteText: sh.note,
              date: sh.changedAt,
              imagesLabel: (docs?.isNotEmpty ?? false) ? imagesLabel : null,
              images: docs,
            ),
          );
        }

        return nodes;
      }
    }

    // Priority 2: Fallback to data.notes if attempts array is not provided
    final notes = data.notes ?? [];

    TaskNoteModel? pendingNote = notes.firstWhereOrNull((n) => n.type == TasksStatus.pending.value || n.type == 1);
    TaskNoteModel? inProgressNote = notes.firstWhereOrNull(
      (n) => n.type == TasksStatus.inProgress.value || n.type == 2,
    );
    TaskNoteModel? completedNote = notes.firstWhereOrNull((n) => n.type == TasksStatus.completed.value || n.type == 3);
    TaskNoteModel? cancelNote = notes.firstWhereOrNull((n) => n.type == TasksStatus.cancel.value || n.type == 4);

    final unmappedNotes = notes
        .where((n) => n != pendingNote && n != inProgressNote && n != completedNote && n != cancelNote)
        .toList();

    if (inProgressNote == null && unmappedNotes.isNotEmpty) {
      inProgressNote = unmappedNotes.removeAt(0);
    }
    if (completedNote == null && unmappedNotes.isNotEmpty) {
      completedNote = unmappedNotes.removeAt(0);
    }

    final pendingDocs = data.taskDocuments;
    List<DocumentResponseModel>? inProgressDocs;
    List<DocumentResponseModel>? completedDocs;

    final allScheduledDocs = data.scheduledTaskDocuments ?? [];
    if (allScheduledDocs.isNotEmpty) {
      if (completedNote != null && inProgressNote != null && completedNote.addedAt != null) {
        inProgressDocs = allScheduledDocs.where((doc) {
          if (doc.createdAt == null) return false;
          return doc.createdAt!.isBefore(completedNote!.addedAt!);
        }).toList();

        completedDocs = allScheduledDocs.where((doc) {
          if (doc.createdAt == null) return true;
          return !doc.createdAt!.isBefore(completedNote!.addedAt!);
        }).toList();
        if (completedDocs.isEmpty && inProgressDocs.isEmpty) {
          completedDocs = allScheduledDocs;
        }
      } else if (data.status == TasksStatus.completed) {
        completedDocs = allScheduledDocs;
      } else if (data.status == TasksStatus.inProgress) {
        inProgressDocs = allScheduledDocs;
      } else {
        completedDocs = allScheduledDocs;
      }
    }

    // 1. Pending Node
    nodes.add(
      _TimelineNodeData(
        title: TasksStatus.pending.getLocalizedValue(),
        statusColor: TasksStatus.pending.color ?? AppColors.yellowColor,
        noteText: pendingNote?.text,
        date: pendingNote?.addedAt ?? data.createdAt ?? data.startDate,
        imagesLabel: (pendingDocs?.isNotEmpty ?? false) ? l10n.pendingTaskImages : null,
        images: pendingDocs,
      ),
    );

    // 2. In Progress Node
    final isCurrentInProgress = data.status == TasksStatus.inProgress;
    final isCompleted = data.status == TasksStatus.completed;
    final hasInProgress = isCurrentInProgress || isCompleted || inProgressNote != null;

    if (hasInProgress) {
      nodes.add(
        _TimelineNodeData(
          title: TasksStatus.inProgress.getLocalizedValue(),
          statusColor: TasksStatus.inProgress.color ?? AppColors.blueColor,
          noteText: inProgressNote?.text ?? (isCurrentInProgress ? data.note : null),
          date: inProgressNote?.addedAt ?? (isCurrentInProgress ? data.startDate : null),
          imagesLabel: (inProgressDocs?.isNotEmpty ?? false) ? l10n.inProgressTaskImages : null,
          images: inProgressDocs,
        ),
      );
    }

    // 3. Completed Node
    final hasCompleted = isCompleted || completedNote != null;

    if (hasCompleted) {
      nodes.add(
        _TimelineNodeData(
          title: TasksStatus.completed.getLocalizedValue(),
          statusColor: TasksStatus.completed.color ?? AppColors.greenColor,
          noteText: completedNote?.text ?? (isCompleted ? data.note : null),
          date: completedNote?.addedAt ?? (data.endDate ?? data.startDate),
          imagesLabel: (completedDocs?.isNotEmpty ?? false) ? l10n.completedTaskImages : null,
          images: completedDocs,
        ),
      );
    }

    // 4. Cancel Node
    if (data.status == TasksStatus.cancel || cancelNote != null) {
      nodes.add(
        _TimelineNodeData(
          title: TasksStatus.cancel.getLocalizedValue(),
          statusColor: TasksStatus.cancel.color ?? AppColors.redColor,
          noteText: cancelNote?.text ?? data.note,
          date: cancelNote?.addedAt ?? data.endDate,
        ),
      );
    }

    return nodes;
  }
}

class _TimelineNodeData {
  final String title;
  final Color statusColor;
  final String? noteText;
  final DateTime? date;
  final String? imagesLabel;
  final List<DocumentResponseModel>? images;

  _TimelineNodeData({
    required this.title,
    required this.statusColor,
    this.noteText,
    this.date,
    this.imagesLabel,
    this.images,
  });
}
