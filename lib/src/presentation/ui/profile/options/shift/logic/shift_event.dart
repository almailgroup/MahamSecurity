import 'package:security_saas/src/core/core.dart';

sealed class ShiftEvent {}
class SearchShiftList extends PaginationListEvent {
  final String query;

  const SearchShiftList(this.query);
}

class DebouncedShiftList extends PaginationListEvent {
  const DebouncedShiftList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? toDate;
  final String? fromDate;

  const OnApplyFilterEvent({
    required this.toDate,
    required this.fromDate,
  });
}

class ClearShiftFilters extends PaginationListEvent {
  const ClearShiftFilters();
}


