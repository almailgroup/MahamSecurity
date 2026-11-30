import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/task_penalty_model.dart';

@immutable
sealed class TaskPenaltyListEvent {
  const TaskPenaltyListEvent();
}

class SearchTaskPenaltyList extends PaginationListEvent {
  const SearchTaskPenaltyList(this.query);

  final String query;
}

class DebouncedSearchTaskPenaltyList extends PaginationListEvent {
  const DebouncedSearchTaskPenaltyList();
}

class ApplyTaskPenaltyFilter extends PaginationListEvent {
  const ApplyTaskPenaltyFilter({
    this.decision,
    this.startDate,
    this.endDate,
  });

  final int? decision;
  final String? startDate;
  final String? endDate;
}

class ClearTaskPenaltyFilters extends PaginationListEvent {
  const ClearTaskPenaltyFilters();
}

class UpdateTaskPenaltyItem extends PaginationListEvent {
  const UpdateTaskPenaltyItem(this.item);

  final TaskPenaltyModel item;
}
