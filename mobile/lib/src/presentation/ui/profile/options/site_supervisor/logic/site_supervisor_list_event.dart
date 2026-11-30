import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchSiteSupervisorList extends PaginationListEvent {
  const SearchSiteSupervisorList(this.query);

  final String query;
}

class DebouncedSearchSiteSupervisorList extends PaginationListEvent {
  const DebouncedSearchSiteSupervisorList();
}

class ChangeSiteSupervisorStatusFilter extends PaginationListEvent {
  const ChangeSiteSupervisorStatusFilter({required this.selectStatus});

  final String? selectStatus;
}

class ClearSiteSupervisorFilters extends PaginationListEvent {
  const ClearSiteSupervisorFilters();
}

class DeleteSiteSupervisor extends PaginationListEvent {
  const DeleteSiteSupervisor(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ToggleSiteSupervisorStatus extends PaginationListEvent {
  const ToggleSiteSupervisorStatus(this.id, this.index);

  final String id;
  final int index;
}
