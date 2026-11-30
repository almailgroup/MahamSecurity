import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchDeliveryTypeList extends PaginationListEvent {
  const SearchDeliveryTypeList(this.query);

  final String query;
}

class DebouncedSearchDeliveryTypeList extends PaginationListEvent {
  const DebouncedSearchDeliveryTypeList();
}

class ChangeDeliveryTypeStatusFilter extends PaginationListEvent {
  const ChangeDeliveryTypeStatusFilter({required this.selectStatus});

  final String? selectStatus;
}

class ClearDeliveryTypeFilters extends PaginationListEvent {
  const ClearDeliveryTypeFilters();
}

class ToggleDeliveryTypeStatus extends PaginationListEvent {
  const ToggleDeliveryTypeStatus(this.id, this.index);

  final String id;
  final int index;
}
