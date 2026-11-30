import 'dart:ui';
import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteShifting extends PaginationListEvent {
  const DeleteShifting(this.id, this.onDelete);

  final String id;
  final VoidCallback onDelete;
}

class UpdateShifting extends PaginationListEvent {
  const UpdateShifting(this.id);
  final String id;
}

class SearchShiftingList extends PaginationListEvent {
  final String query;

  const SearchShiftingList(this.query);
}

class DebouncedSearchShiftingList extends PaginationListEvent {
  const DebouncedSearchShiftingList();
}

class ChangeStatusEvent extends PaginationListEvent {
  final String? selectStatus;
  final String? selectSite;

  const ChangeStatusEvent({
    required this.selectStatus,
    this.selectSite,
  });
}

class GetShiftingFilterData extends PaginationListEvent {
  const GetShiftingFilterData();
}

class ClearShiftingFilters extends PaginationListEvent {
  const ClearShiftingFilters();
}
