import 'package:security_saas/src/core/logic/pagination_list.dart';

sealed class ReviewAllEmployeesEvent extends PaginationListEvent {}

final class GetBulkMonthlyPayrollEvent extends ReviewAllEmployeesEvent {
  GetBulkMonthlyPayrollEvent();
}

class GetSalaryUpdate extends ReviewAllEmployeesEvent {
  GetSalaryUpdate();
}
