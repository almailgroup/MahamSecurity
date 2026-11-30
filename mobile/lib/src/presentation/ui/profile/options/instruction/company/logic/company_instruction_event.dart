import 'dart:ui';

import 'package:security_saas/src/core/core.dart';

class DeleteInstructionList extends PaginationListEvent {
  const DeleteInstructionList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class SearchInstructionList extends PaginationListEvent {
  final String query;

  const SearchInstructionList(this.query);
}

class DebouncedSearchInstructionList extends PaginationListEvent {
  const DebouncedSearchInstructionList();
}

class GetSiteList extends PaginationListEvent {
  const GetSiteList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectSite;
  const OnApplyFilterEvent({required this.selectSite});
}

class ClearInstructionFilters extends PaginationListEvent {
  const ClearInstructionFilters();
}
