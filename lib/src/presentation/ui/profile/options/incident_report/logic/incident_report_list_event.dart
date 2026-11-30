import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteIncidentReport extends PaginationListEvent {
  const DeleteIncidentReport(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ChangeIncidentReportType extends PaginationListEvent {
  const ChangeIncidentReportType(this.reportType);

  final int reportType;
}

class SearchIncidentReportList extends PaginationListEvent {
  const SearchIncidentReportList(this.query);

  final String query;
}

class DebouncedSearchIncidentReportList extends PaginationListEvent {
  const DebouncedSearchIncidentReportList();
}

class OnApplyIncidentReportFilterEvent extends PaginationListEvent {
  const OnApplyIncidentReportFilterEvent({
    required this.selectStatus,
    required this.selectSite,
    required this.selectGuard,
    this.fromDate,
    this.toDate,
  });

  final String? selectStatus;
  final String? selectSite;
  final String? selectGuard;
  final String? fromDate;
  final String? toDate;
}

class GetIncidentReportSiteList extends PaginationListEvent {
  const GetIncidentReportSiteList();
}

class GetIncidentReportGuardList extends PaginationListEvent {
  const GetIncidentReportGuardList();
}

class ClearIncidentReportFilters extends PaginationListEvent {
  const ClearIncidentReportFilters();
}

class ExportIncidentReportListEvent extends PaginationListEvent {
  const ExportIncidentReportListEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });

  final int exportType;
  final VoidCallback onStart;
  final VoidCallback onStop;
  final void Function(String filePath) onSuccess;
}
