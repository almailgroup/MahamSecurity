import 'package:security_saas/src/core/core.dart';

class DeleteAttendanceData extends PaginationListEvent {
  final String id;

  const DeleteAttendanceData(this.id);
}

class DebouncedSearchAttendanceList extends PaginationListEvent {
  const DebouncedSearchAttendanceList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? fromDate;
  final String? toDate;
  final String? selectSite;
  final String? selectGuard;

  const OnApplyFilterEvent({
    required this.fromDate,
    required this.toDate,
    required this.selectSite,
    required this.selectGuard,
  });
}

class GetSiteList extends PaginationListEvent {
  const GetSiteList();
}

class GetGuardList extends PaginationListEvent {
  const GetGuardList();
}

final class ClearAttendanceFilters extends PaginationListEvent {
  const ClearAttendanceFilters();
}
