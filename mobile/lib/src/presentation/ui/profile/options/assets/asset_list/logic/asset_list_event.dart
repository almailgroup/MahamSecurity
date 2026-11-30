import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchAssetList extends PaginationListEvent {
  const SearchAssetList(this.query);

  final String query;
}

class DebouncedSearchAssetList extends PaginationListEvent {
  const DebouncedSearchAssetList();
}

class ApplyAssetFilter extends PaginationListEvent {
  const ApplyAssetFilter({
    this.status,
    this.categoryId,
    this.condition,
    this.siteId,
  });

  final int? status;
  final String? categoryId;
  final int? condition;
  final String? siteId;
}

class ClearAssetFilters extends PaginationListEvent {
  const ClearAssetFilters();
}

class ToggleAssetActiveStatus extends PaginationListEvent {
  const ToggleAssetActiveStatus(this.id, this.index);

  final String id;
  final int index;
}
