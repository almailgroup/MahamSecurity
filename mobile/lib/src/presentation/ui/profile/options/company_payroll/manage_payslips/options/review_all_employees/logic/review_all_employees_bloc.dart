import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/logic/review_all_employees_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/logic/review_all_employees_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/widgets/widgets.dart';

base class ReviewAllEmployeesBloc extends PaginationListBloc<MonthlyPayrollSummaryData> {
  ReviewAllEmployeesBloc({required UserRepository userRepository, required LoadingHandler loadingHandler, this.args})
    : _userRepository = userRepository,
      _loadingHandler = loadingHandler,
      super(ReviewAllEmployeesState(args: args)) {
    on<GetSalaryUpdate>(updateSalary);
  }

  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;
  final MonthlySalaryArgs? args;

  @override
  Future<List<MonthlyPayrollSummaryData>> fetchListData(int page) async {
    return await _userRepository.getBulkMonthlyPayroll(
      year: args?.year ?? 0,
      month: args?.month ?? 0,
      page: page,
      assigneeUserType: args?.assigneeUserType,
    );
  }

  Future<void> updateSalary(GetSalaryUpdate event, Emitter<PaginationListState<MonthlyPayrollSummaryData>> emit) async {
    try {
      final result = await processRequest(
        () => _userRepository.updateSalary(
          month: args?.month ?? 0,
          year: args?.year ?? 0,
          assigneeUserType: args?.assigneeUserType,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        final List<MonthlyPayrollSummaryData> list = List.from(state.data);
        list[0] = list[0].copyWith(
          company: list[0].company?.copyWith(
            companyDetails: list[0].company?.companyDetails?.copyWith(salaryUpdateAt: DateTime.now()),
          ),
        );
        emit(state.copyWith(data: list));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
