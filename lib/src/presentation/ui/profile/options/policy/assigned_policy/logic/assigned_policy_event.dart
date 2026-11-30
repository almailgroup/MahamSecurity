import 'package:security_saas/src/core/core.dart';

class SearchAssignedPolicyEvent extends PaginationListEvent {
  const SearchAssignedPolicyEvent(this.query);
  final String query;
}

class DebouncedSearchAssignedPolicyEvent extends PaginationListEvent {
  const DebouncedSearchAssignedPolicyEvent();
}
