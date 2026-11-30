import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/utils/enum.dart';

class ChangeNewsListType extends PaginationListEvent {
  const ChangeNewsListType(this.type);

  final NewsListType type;
}

class SearchNewsList extends PaginationListEvent {
  const SearchNewsList(this.query);

  final String query;
}

class DebouncedSearchNewsList extends PaginationListEvent {
  const DebouncedSearchNewsList();
}

class FilterNewsEvent extends PaginationListEvent {
  const FilterNewsEvent({this.targetType, this.status});

  final int? targetType;
  final int? status;
}

class ClearNewsFilters extends PaginationListEvent {
  const ClearNewsFilters();
}

class ChangeNewsStatusFilter extends PaginationListEvent {
  const ChangeNewsStatusFilter({required this.selectStatus});

  final String? selectStatus;
}

class ChangeNewsStatus extends PaginationListEvent {
  const ChangeNewsStatus(this.id, this.index, [this.callback]);

  final String id;
  final int index;
  final VoidCallback? callback;
}

class DeleteNewsList extends PaginationListEvent {
  const DeleteNewsList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

