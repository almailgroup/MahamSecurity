import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

/// Change the active status-filter tab.
class FilterByStatus extends PaginationListEvent {
  const FilterByStatus(this.status);

  /// null = All
  final CompanyProfileUpdateRequestStatus? status;
}

/// Company approves a profile-update request.
class ApproveProfileUpdateRequest extends PaginationListEvent {
  const ApproveProfileUpdateRequest(this.requestId);
  final String requestId;
}

/// Company rejects a profile-update request with a reason.
class RejectProfileUpdateRequest extends PaginationListEvent {
  const RejectProfileUpdateRequest(this.requestId, this.rejectionReason);
  final String requestId;
  final String rejectionReason;
}

/// Search profile update requests.
class SearchRequests extends PaginationListEvent {
  const SearchRequests(this.query);
  final String query;
}

/// Filter profile update requests by site, site status, or company status.
class FilterRequests extends PaginationListEvent {
  const FilterRequests({this.companyStatus, this.siteStatus, this.siteId, this.fromDate, this.toDate});
  final int? companyStatus;
  final int? siteStatus;
  final String? siteId;
  final String? fromDate;
  final String? toDate;
}

/// Fetch sites list for the filter dialog.
class GetFilterSites extends PaginationListEvent {
  const GetFilterSites();
}
