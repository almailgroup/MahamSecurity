import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/utils/enum.dart';

sealed class TasksEvent {}

final class ChangeStatusValue extends PaginationListEvent {
  final TasksStatus value;
  final String taskId;

  const ChangeStatusValue({required this.value, required this.taskId});
}

final class UpdateTaskInList extends PaginationListEvent {
  final ScheduleTaskResponse updatedTask;

  const UpdateTaskInList({required this.updatedTask});
}

final class OnApplySiteFilterEvent extends PaginationListEvent {
  final String? selectType;
  final String? startDate;
  final String? endDate;
  final int? status;
  final int? isApproved;

  const OnApplySiteFilterEvent({
    this.selectType,
    this.startDate,
    this.endDate,
    this.status,
    this.isApproved,
  });
}

final class SearchSiteTaskList extends PaginationListEvent {
  const SearchSiteTaskList(this.value);

  final String value;
}

final class DebouncedSearchSiteTaskList extends PaginationListEvent {
  const DebouncedSearchSiteTaskList();
}

final class ClearSiteTaskFilters extends PaginationListEvent {
  const ClearSiteTaskFilters();
}
