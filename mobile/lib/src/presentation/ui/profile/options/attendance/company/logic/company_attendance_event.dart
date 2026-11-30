import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';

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
  final SiteData? selectSite;
  final GuardResponseData? selectGuard;
  final String? selectStatus;

  const OnApplyFilterEvent({
    required this.fromDate,
    required this.toDate,
    required this.selectSite,
    required this.selectGuard,
    required this.selectStatus,
  });
}

class GetSiteList extends PaginationListEvent {
  const GetSiteList();
}

class GetGuardList extends PaginationListEvent {
  const GetGuardList();
}

class ChangeAttendanceWorkforce extends PaginationListEvent {
  const ChangeAttendanceWorkforce(this.assigneeUserType);

  final int assigneeUserType;
}

final class ClearAttendanceFilters extends PaginationListEvent {
  const ClearAttendanceFilters();
}

class ExportAttendanceListEvent extends PaginationListEvent {
  final int exportType;
  final void Function() onStart;
  final void Function() onStop;
  final void Function(String filePath) onSuccess;

  const ExportAttendanceListEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });
}
