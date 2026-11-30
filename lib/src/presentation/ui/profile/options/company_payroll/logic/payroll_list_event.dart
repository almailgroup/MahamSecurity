import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchPayrollList extends PaginationListEvent {
  final String query;
  const SearchPayrollList(this.query);
}

class DebouncedSearchPayrollList extends PaginationListEvent {
  const DebouncedSearchPayrollList();
}

class ChangePayrollWorkforceTab extends PaginationListEvent {
  const ChangePayrollWorkforceTab(this.assigneeUserType);

  final int assigneeUserType;
}
