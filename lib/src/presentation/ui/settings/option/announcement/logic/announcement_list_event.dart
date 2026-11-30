import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/utils/enum.dart';

class ChangeAnnouncementListType extends PaginationListEvent {
  const ChangeAnnouncementListType(this.type);

  final NewsListType type;
}

class SearchAnnouncementList extends PaginationListEvent {
  const SearchAnnouncementList(this.query);

  final String query;
}

class DebouncedSearchAnnouncementList extends PaginationListEvent {
  const DebouncedSearchAnnouncementList();
}

class FilterAnnouncementEvent extends PaginationListEvent {
  const FilterAnnouncementEvent({this.targetType, this.status});

  final int? targetType;
  final int? status;
}

class ClearAnnouncementFilters extends PaginationListEvent {
  const ClearAnnouncementFilters();
}

class ChangeAnnouncementStatusFilter extends PaginationListEvent {
  const ChangeAnnouncementStatusFilter({required this.selectStatus});

  final String? selectStatus;
}

class ChangeAnnouncementStatus extends PaginationListEvent {
  const ChangeAnnouncementStatus(this.id, this.index, [this.callback]);

  final String id;
  final int index;
  final VoidCallback? callback;
}

class DeleteAnnouncementList extends PaginationListEvent {
  const DeleteAnnouncementList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

