import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteSiteList extends PaginationListEvent {
  const DeleteSiteList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveSiteList extends PaginationListEvent {
  const ActiveDeActiveSiteList(this.id, this.index);

  final String id;
  final int index;
}

class SearchSite extends PaginationListEvent {
  final String query;

  const SearchSite(this.query);
}

class DebouncedSearchSite extends PaginationListEvent {
  const DebouncedSearchSite();
}

class ChangeStatusEvent extends PaginationListEvent {
  final String? selectStatus;

  const ChangeStatusEvent({required this.selectStatus});
}

class ClearSiteFilters extends PaginationListEvent {
  const ClearSiteFilters();
}
