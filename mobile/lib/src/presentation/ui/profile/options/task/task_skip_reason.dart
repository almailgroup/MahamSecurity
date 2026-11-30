import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/data/services/network/response/task_attempt_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

/// Why a scheduled day was stored without expecting work. Matches the backend `TaskSkipReason`.
enum TaskSkipReason {
  leave(1),
  holiday(2),
  weekOff(3);

  const TaskSkipReason(this.value);

  final int value;

  static TaskSkipReason? fromValue(int? value) {
    if (value == null) return null;
    for (final reason in TaskSkipReason.values) {
      if (reason.value == value) return reason;
    }
    return null;
  }
}

bool hasTaskSkipReason(int? skipReason) => TaskSkipReason.fromValue(skipReason) != null;

bool isOpenScheduledTaskStatus(TasksStatus? status) {
  return status == TasksStatus.pending || status == TasksStatus.inProgress || status == TasksStatus.rescheduled;
}

/// Incomplete is a display overlay for company roles. Guards never see it, and
/// leave / holiday / week-off rows are company records, not incomplete work.
bool canViewIncompleteTaskStatus(UserType? viewer) {
  return viewer == UserType.company ||
      viewer == UserType.companyRole ||
      viewer == UserType.subAdmin ||
      viewer == UserType.siteManagement;
}

bool isTaskIncompleteDisplay({
  required TasksStatus? status,
  required DateTime? deadlineAt,
  required int? skipReason,
  required UserType? viewer,
  DateTime? now,
}) {
  if (hasTaskSkipReason(skipReason)) return false;
  if (!canViewIncompleteTaskStatus(viewer)) return false;
  if (!isOpenScheduledTaskStatus(status)) return false;
  if (deadlineAt == null) return false;
  return (now ?? DateTime.now()).isAfter(deadlineAt);
}

bool isSkippedPendingTask(ScheduleTaskResponse data) {
  return hasTaskSkipReason(data.skipReason) &&
      (data.status == TasksStatus.pending || data.status == TasksStatus.rescheduled);
}

bool canRescheduleSkippedDay(UserType? viewer) {
  return viewer == UserType.company ||
      viewer == UserType.companyRole ||
      viewer == UserType.subAdmin ||
      viewer == UserType.siteManagement ||
      viewer == UserType.siteSupervisor;
}

bool canCancelSkippedDay(UserType? viewer, {required bool isCreator}) {
  if (viewer == UserType.company || viewer == UserType.siteSupervisor || viewer == UserType.subAdmin) {
    return true;
  }
  if (viewer == UserType.siteManagement || viewer == UserType.companyRole) return isCreator;
  return false;
}

/// Penalty stays off skipped days. Incomplete (past deadline) or rescheduled
/// guard tasks can still be penalized until a decision is saved.
bool canApplyIncompleteTaskPenalty({
  required ScheduleTaskResponse data,
  required UserType? viewer,
  required bool isGuardTask,
}) {
  if (!isGuardTask || hasTaskSkipReason(data.skipReason)) return false;
  if (!canViewIncompleteTaskStatus(viewer)) return false;
  if (data.isIncompletePenaltyLocked == true || data.isSalaryReleasedForTaskMonth == true) return false;
  if (data.hasTaskLinkedPenalty == true) return false;
  final decision = data.incompletePenaltyDecision;
  if (decision == IncompleteTaskPenaltyDecision.applied.value ||
      decision == IncompleteTaskPenaltyDecision.waived.value ||
      decision == 3) {
    return false;
  }
  final incomplete = isTaskIncompleteDisplay(
    status: data.status,
    deadlineAt: data.deadlineAt,
    skipReason: data.skipReason,
    viewer: viewer,
  );
  return incomplete || data.status == TasksStatus.rescheduled;
}

enum ScheduledTaskStatusTone { plain, incomplete, halfDay, leave, holiday, weekOff }

class ScheduledTaskStatusView {
  const ScheduledTaskStatusView({required this.label, required this.color, required this.tone, this.caption});

  final String label;
  final Color color;
  final ScheduledTaskStatusTone tone;
  final String? caption;

  bool get isOverlay => tone != ScheduledTaskStatusTone.plain;
}

ScheduledTaskStatusView resolveScheduledTaskStatus({
  required ScheduleTaskResponse data,
  required AppLocalizations l10n,
  required UserType? viewer,
  required String timezone,
  required ColorScheme colorScheme,
  TasksStatus? attemptStatus,
  bool isLatestAttempt = true,
}) {
  final status = attemptStatus ?? data.status;
  final caption = _rescheduledFromLabel(data, l10n, timezone);

  if (isLatestAttempt &&
      isTaskIncompleteDisplay(
        status: status,
        deadlineAt: data.deadlineAt,
        skipReason: data.skipReason,
        viewer: viewer,
      )) {
    return ScheduledTaskStatusView(
      label: l10n.incomplete,
      color: AppColors.redColor,
      tone: ScheduledTaskStatusTone.incomplete,
      caption: caption,
    );
  }

  // After reschedule the task stays Rescheduled and the new attempt is Pending.
  // Show the task status on the latest attempt so this badge matches the web.
  final displayStatus = isLatestAttempt && data.status == TasksStatus.rescheduled && status == TasksStatus.pending
      ? TasksStatus.rescheduled
      : status;

  final skip = TaskSkipReason.fromValue(data.skipReason);
  if (skip != null && displayStatus == TasksStatus.pending) {
    return ScheduledTaskStatusView(
      label: _skipReasonLabel(l10n, skip),
      color: _skipColor(skip, colorScheme),
      tone: _skipTone(skip),
      caption: caption,
    );
  }

  if (data.halfDayLeave == true && displayStatus == TasksStatus.pending) {
    return ScheduledTaskStatusView(
      label: l10n.taskHalfDayLeave,
      color: AppColors.yellowColor,
      tone: ScheduledTaskStatusTone.halfDay,
      caption: caption,
    );
  }

  return ScheduledTaskStatusView(
    label: displayStatus?.getLocalizedValue() ?? '-',
    color: displayStatus?.color ?? colorScheme.onSurface,
    tone: ScheduledTaskStatusTone.plain,
    caption: caption,
  );
}

class ScheduledTaskApprovalView {
  const ScheduledTaskApprovalView({required this.label, required this.color, this.caption});

  final String label;
  final Color color;
  final String? caption;
}

/// Latest attempt shows the task approval. An earlier attempt that was moved shows Rescheduled.
ScheduledTaskApprovalView resolveAttemptApprovalStatus({
  required ScheduleTaskResponse data,
  required TaskAttemptModel? attempt,
  required bool isLatestAttempt,
  required AppLocalizations l10n,
  required String timezone,
}) {
  final wasRescheduled = (attempt?.rescheduleReason ?? '').trim().isNotEmpty;
  final String label;
  final Color color;
  if (!isLatestAttempt && wasRescheduled) {
    label = l10n.rescheduled;
    color = TasksStatus.rescheduled.color ?? AppColors.purple;
  } else if (isLatestAttempt) {
    final approval = data.isApproved ?? TaskApprovalStatus.pending;
    label = approval.getLocalizedValue();
    color = approval.color;
  } else {
    label = l10n.pending;
    color = TaskApprovalStatus.pending.color;
  }

  final captions = <String>[];
  if (isLatestAttempt && data.isApproved == TaskApprovalStatus.approved && data.approvedAt != null) {
    final formatted = _formatCompanyDateTime(data.approvedAt!, timezone);
    if (formatted != null) captions.add(l10n.taskApprovedOn(formatted));
  }
  if (attempt?.rescheduledAt != null) {
    final formatted = _formatCompanyDateTime(attempt!.rescheduledAt!, timezone);
    if (formatted != null) captions.add(l10n.taskRescheduledOn(formatted));
  }

  return ScheduledTaskApprovalView(label: label, color: color, caption: captions.isEmpty ? null : captions.join('\n'));
}

TaskAttemptModel? selectedTaskAttempt(ScheduleTaskResponse data, int selectedAttemptIndex) {
  final attempts = data.attempts ?? const <TaskAttemptModel>[];
  if (attempts.isEmpty || selectedAttemptIndex < 0 || selectedAttemptIndex >= attempts.length) {
    return null;
  }
  return attempts[selectedAttemptIndex];
}

bool isLatestTaskAttempt(ScheduleTaskResponse data, int selectedAttemptIndex) {
  final total = data.attempts?.length ?? 0;
  if (total <= 1) return true;
  return selectedAttemptIndex >= total - 1;
}

String _skipReasonLabel(AppLocalizations l10n, TaskSkipReason reason) {
  switch (reason) {
    case TaskSkipReason.leave:
      return l10n.taskSkipOnLeave;
    case TaskSkipReason.holiday:
      return l10n.taskSkipHoliday;
    case TaskSkipReason.weekOff:
      return l10n.taskSkipWeekOff;
  }
}

ScheduledTaskStatusTone _skipTone(TaskSkipReason reason) {
  switch (reason) {
    case TaskSkipReason.leave:
      return ScheduledTaskStatusTone.leave;
    case TaskSkipReason.holiday:
      return ScheduledTaskStatusTone.holiday;
    case TaskSkipReason.weekOff:
      return ScheduledTaskStatusTone.weekOff;
  }
}

Color _skipColor(TaskSkipReason reason, ColorScheme colorScheme) {
  switch (reason) {
    case TaskSkipReason.leave:
      return AppColors.yellowColor;
    case TaskSkipReason.holiday:
      return AppColors.greyColor;
    case TaskSkipReason.weekOff:
      return colorScheme.primary;
  }
}

String? _formatCompanyDateTime(DateTime date, String timezone) {
  if (timezone.isEmpty) return null;
  final formatted = date.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
  if (formatted.isEmpty || formatted == '-') return null;
  return formatted;
}

String? _rescheduledFromLabel(ScheduleTaskResponse data, AppLocalizations l10n, String timezone) {
  final from = data.rescheduledFromDate;
  if (from == null) return null;
  final formatted = timezone.isEmpty ? '' : from.convertUtcToZone(timezone, 'EEE dd MMM yyyy');
  if (formatted.isEmpty || formatted == '-') return null;
  final reason = TaskSkipReason.fromValue(data.rescheduledFromSkipReason);
  if (reason != null) {
    return l10n.taskRescheduledFromWithReason(formatted, _skipReasonLabel(l10n, reason));
  }
  return l10n.taskRescheduledFrom(formatted);
}
