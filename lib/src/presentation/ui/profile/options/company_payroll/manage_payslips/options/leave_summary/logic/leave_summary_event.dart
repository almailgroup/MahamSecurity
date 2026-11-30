import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/services/network/request/leave_approve_request.dart';

class SearchLeaveSummary extends PaginationListEvent {
  const SearchLeaveSummary(this.query);

  final String query;
}

class DebouncedSearchLeaveSummary extends PaginationListEvent {
  const DebouncedSearchLeaveSummary();
}

class ApplyLeaveSummaryStatusFilter extends PaginationListEvent {
  const ApplyLeaveSummaryStatusFilter(this.status);

  final String? status;
}

class ClearLeaveSummaryStatusFilter extends PaginationListEvent {
  const ClearLeaveSummaryStatusFilter();
}

class ApprovePayrollLeave extends PaginationListEvent {
  const ApprovePayrollLeave(this.id);

  final String id;
}

class RejectPayrollLeave extends PaginationListEvent {
  const RejectPayrollLeave(this.id, this.reason);

  final String id;
  final String reason;
}

class BulkDecidePayrollLeaves extends PaginationListEvent {
  const BulkDecidePayrollLeaves(this.leaves);

  final List<BulkLeaveStatusItem> leaves;
}
