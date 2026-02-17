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

class DebouncedSearchTaskList extends PaginationListEvent {
  const DebouncedSearchTaskList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectGuard;
  final String? selectType;
  final String? endDate;
  final String? startDate;

  const OnApplyFilterEvent({
    required this.selectType,
    required this.selectGuard,
    required this.endDate,
    required this.startDate,
  });
}

class GetGuardList extends PaginationListEvent {
  const GetGuardList();
}

final class ClearTaskFilters extends PaginationListEvent {
  const ClearTaskFilters();
}
