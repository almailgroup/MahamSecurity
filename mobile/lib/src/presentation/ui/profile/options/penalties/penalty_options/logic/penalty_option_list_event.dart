import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchPenaltyOptionList extends PaginationListEvent {
  const SearchPenaltyOptionList(this.query);

  final String query;
}

class DebouncedSearchPenaltyOptionList extends PaginationListEvent {
  const DebouncedSearchPenaltyOptionList();
}

class ChangePenaltyOptionStatusFilter extends PaginationListEvent {
  const ChangePenaltyOptionStatusFilter({required this.selectStatus});

  final String? selectStatus;
}

class ClearPenaltyOptionFilters extends PaginationListEvent {
  const ClearPenaltyOptionFilters();
}

class TogglePenaltyOptionStatus extends PaginationListEvent {
  const TogglePenaltyOptionStatus(this.id, this.index);

  final String id;
  final int index;
}
