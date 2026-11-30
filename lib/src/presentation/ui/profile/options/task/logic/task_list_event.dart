import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteTaskList extends PaginationListEvent {
  const DeleteTaskList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveTaskList extends PaginationListEvent {
  const ActiveDeActiveTaskList(this.id, this.index);

  final String id;
  final int index;
}

class SearchTaskList extends PaginationListEvent {
  final String query;

  const SearchTaskList(this.query);
}

class ExportTaskListEvent extends PaginationListEvent {
  final int exportType;
  final void Function() onStart;
  final void Function() onStop;
  final void Function(String filePath) onSuccess;

  const ExportTaskListEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });
}

class DebouncedSearchTaskList extends PaginationListEvent {
  const DebouncedSearchTaskList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectGuard;
  final String? selectType;
  final String? endDate;
  final String? startDate;
  final String? selectUserType;
  final int? selectStatus;
  final int? pendingApproval;
  final String? selectSite;

  const OnApplyFilterEvent({
    required this.selectType,
    required this.selectGuard,
    required this.endDate,
    required this.startDate,
    this.selectUserType,
    this.selectStatus,
    this.pendingApproval,
    this.selectSite,
  });
}

class GetGuardList extends PaginationListEvent {
  const GetGuardList();
}

final class ClearTaskFilters extends PaginationListEvent {
  const ClearTaskFilters();
}
