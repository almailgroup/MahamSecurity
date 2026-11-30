import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';

abstract class LeavePolicyEvent extends PaginationListEvent {
  const LeavePolicyEvent();
}

class SearchPoliciesEvent extends LeavePolicyEvent {
  const SearchPoliciesEvent(this.query);
  final String query;
}

class FilterPoliciesEvent extends LeavePolicyEvent {
  const FilterPoliciesEvent(this.leaveYearType);
  final String? leaveYearType;
}
