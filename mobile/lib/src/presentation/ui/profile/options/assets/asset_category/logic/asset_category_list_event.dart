import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchAssetCategoryList extends PaginationListEvent {
  const SearchAssetCategoryList(this.query);

  final String query;
}

class DebouncedSearchAssetCategoryList extends PaginationListEvent {
  const DebouncedSearchAssetCategoryList();
}

class ChangeAssetCategoryStatusFilter extends PaginationListEvent {
  const ChangeAssetCategoryStatusFilter({required this.selectStatus});

  final String? selectStatus;
}

class ClearAssetCategoryFilters extends PaginationListEvent {
  const ClearAssetCategoryFilters();
}

class ToggleAssetCategoryStatus extends PaginationListEvent {
  const ToggleAssetCategoryStatus(this.id, this.index);

  final String id;
  final int index;
}
