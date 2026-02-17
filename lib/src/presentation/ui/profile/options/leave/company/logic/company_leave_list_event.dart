import 'package:security_saas/src/core/logic/pagination_list.dart';

class GetCompanyLeaveData extends PaginationListEvent {
  const GetCompanyLeaveData();
}

class ApproveLeave extends PaginationListEvent {
  const ApproveLeave(this.id);

  final String id;
}

class RejectLeave extends PaginationListEvent {
  const RejectLeave(this.id, this.reason);

  final String id;
  final String reason;
}

class SearchLeaveList extends PaginationListEvent {
  final String query;

  const SearchLeaveList(this.query);
}

class DebouncedSearchLeaveList extends PaginationListEvent {
  const DebouncedSearchLeaveList();
}

class ClearLeaveFilters extends PaginationListEvent {
  const ClearLeaveFilters();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectStatus;
  final String? endDate;
  final String? startDate;
  final String? selectLeaveType;

  const OnApplyFilterEvent({
    required this.selectStatus,
    required this.selectLeaveType,
    required this.endDate,
    required this.startDate,
  });
}
