import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchMissedSelfieActions extends PaginationListEvent {
  final String query;
  const SearchMissedSelfieActions(this.query);
}

class DebouncedSearchMissedSelfieActions extends PaginationListEvent {
  const DebouncedSearchMissedSelfieActions();
}

class FilterMissedSelfieActions extends PaginationListEvent {
  final String? siteId;
  final String? startDate;
  final String? endDate;
  final String? fromDate;
  final String? toDate;

  const FilterMissedSelfieActions({
    this.siteId,
    this.startDate,
    this.endDate,
    this.fromDate,
    this.toDate,
  });
}

class ClearMissedSelfieActionsFilters extends PaginationListEvent {
  const ClearMissedSelfieActionsFilters();
}

class ChangeMissedSelfieListType extends PaginationListEvent {
  const ChangeMissedSelfieListType(this.listType);

  final String listType;
}

class ExportMissedSelfieActionsListEvent extends PaginationListEvent {
  const ExportMissedSelfieActionsListEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });

  final int exportType;
  final void Function() onStart;
  final void Function() onStop;
  final void Function(String filePath) onSuccess;
}

