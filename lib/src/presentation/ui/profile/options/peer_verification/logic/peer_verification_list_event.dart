import 'package:security_saas/src/core/core.dart';

class SearchPeerVerificationList extends PaginationListEvent {
  const SearchPeerVerificationList(this.query);

  final String query;
}

class DebouncedSearchPeerVerificationList extends PaginationListEvent {
  const DebouncedSearchPeerVerificationList();
}

class ApplyPeerVerificationFilter extends PaginationListEvent {
  const ApplyPeerVerificationFilter({this.status, this.siteId, this.fromDate, this.toDate});

  final int? status;
  final String? siteId;
  final String? fromDate;
  final String? toDate;
}

class ClearPeerVerificationFilters extends PaginationListEvent {
  const ClearPeerVerificationFilters();
}
