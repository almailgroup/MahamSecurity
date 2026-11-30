import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';

class DeleteScheduleTaskDetails extends PaginationListEvent {
  const DeleteScheduleTaskDetails(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ApproveRejectTaskEvent extends PaginationListEvent {
  const ApproveRejectTaskEvent(this.scheduledTaskId, this.isApproved);

  final String scheduledTaskId;
  final int isApproved;
}

class RescheduleTaskEvent extends PaginationListEvent {
  const RescheduleTaskEvent(this.scheduledTaskId, this.rescheduleReason, this.rescheduleDate);

  final String scheduledTaskId;
  final String rescheduleReason;
  final String rescheduleDate;
}

class ApplyTaskPenaltyEvent extends PaginationListEvent {
  const ApplyTaskPenaltyEvent(
    this.scheduledTaskId,
    this.guardId,
    this.amount,
    this.comments,
    this.penaltyOptionId,
    this.latitude,
    this.longitude,
  );
  final String scheduledTaskId;
  final String guardId;
  final num amount;
  final String comments;
  final String penaltyOptionId;
  final double? latitude;
  final double? longitude;
}

class ExportTaskDetailsEvent extends PaginationListEvent {
  final int exportType;
  final void Function() onStart;
  final void Function() onStop;
  final void Function(String filePath) onSuccess;

  const ExportTaskDetailsEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });
}

class SelectAttemptIndexEvent extends PaginationListEvent {
  const SelectAttemptIndexEvent({required this.listIndex, required this.attemptIndex});

  final int listIndex;
  final int attemptIndex;
}

class ClearAttemptSelectionsEvent extends PaginationListEvent {
  const ClearAttemptSelectionsEvent();
}

class SearchTaskDetails extends PaginationListEvent {
  const SearchTaskDetails(this.query);
  final String query;
}

class OnApplyTaskDetailsFilterEvent extends PaginationListEvent {
  const OnApplyTaskDetailsFilterEvent({
    this.status,
    this.approvalStatus,
    this.startDate,
    this.endDate,
  });

  final int? status;
  final int? approvalStatus;
  final String? startDate;
  final String? endDate;
}

class ClearTaskDetailsFilters extends PaginationListEvent {
  const ClearTaskDetailsFilters();
}

class CancelSkippedTaskEvent extends PaginationListEvent {
  const CancelSkippedTaskEvent(this.scheduledTaskId, this.onSuccess);

  final String scheduledTaskId;
  final VoidCallback onSuccess;
}
