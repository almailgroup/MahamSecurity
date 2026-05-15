import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteComplaintList extends PaginationListEvent {
  const DeleteComplaintList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveComplaintList extends PaginationListEvent {
  const ActiveDeActiveComplaintList(this.id, this.index);

  final String id;
  final int index;
}

class SearchComplainList extends PaginationListEvent {
  final String query;

  const SearchComplainList(this.query);
}

class DebouncedSearchComplainList extends PaginationListEvent {
  const DebouncedSearchComplainList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectStatus;
  final String? selectSite;

  const OnApplyFilterEvent({required this.selectStatus, required this.selectSite});
}

class GetSiteList extends PaginationListEvent {
  const GetSiteList();
}

final class ClearComplaintFilters extends PaginationListEvent {
  const ClearComplaintFilters();
}

final class ChangeComplaintType extends PaginationListEvent {
  const ChangeComplaintType(this.complainType);

  final int complainType;
}
