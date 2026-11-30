import 'dart:ui';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';

class DeleteScheduleList extends PaginationListEvent {
  const DeleteScheduleList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class CancelScheduleList extends PaginationListEvent {
  const CancelScheduleList(this.id, [this.callback]);

  final String id;
  final VoidCallback? callback;
}

class SearchScheduleList extends PaginationListEvent {
  final String query;

  const SearchScheduleList(this.query);
}

class DebouncedSearchScheduleList extends PaginationListEvent {
  const DebouncedSearchScheduleList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectStatus;
  final GuardResponseData? selectGuard;
  final SiteData? selectSite;
  final String? toDate;
  final String? fromDate;

  const OnApplyFilterEvent({
    required this.selectStatus,
    required this.selectSite,
    required this.selectGuard,
    required this.toDate,
    required this.fromDate,
  });
}

class GetSiteList extends PaginationListEvent {
  const GetSiteList();
}

class GetGuardList extends PaginationListEvent {
  const GetGuardList();
}

class GetSiteSupervisorFilterList extends PaginationListEvent {
  const GetSiteSupervisorFilterList();
}

class ClearScheduleFilters extends PaginationListEvent {
  const ClearScheduleFilters();
}

class ChangeScheduleWorkforceTab extends PaginationListEvent {
  const ChangeScheduleWorkforceTab(this.assigneeUserType);

  final int assigneeUserType;
}
